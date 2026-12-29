import { getDatabase } from "./database";
import type { Product } from "@/types/domain";

export type SalesReport = {
  revenue: number;
  transactionCount: number;
  averageSale: number;
  costOfGoods: number;
  discounts: number;
  bestSellingProducts: {
    productId: string;
    name: string;
    quantity: number;
    revenue: number;
  }[];
};

export type ProfitAndLossReport = {
  grossSales: number;
  discounts: number;
  netSales: number;
  costOfGoods: number;
  grossProfit: number;
  expenses: number;
  netProfit: number;
};

function dateRangeForDay(date: Date): { from: string; to: string } {
  const start = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

export async function getDailySalesReport(
  shopId: string,
  date = new Date(),
): Promise<SalesReport> {
  const range = dateRangeForDay(date);
  return getSalesReport(shopId, range.from, range.to);
}

export async function getWeeklySalesReport(
  shopId: string,
  date = new Date(),
): Promise<SalesReport> {
  const range = dateRangeForDay(date);
  const end = new Date(range.to);
  const start = new Date(range.from);
  start.setUTCDate(start.getUTCDate() - 6);
  return getSalesReport(shopId, start.toISOString(), end.toISOString());
}

export async function getMonthlySalesReport(
  shopId: string,
  date = new Date(),
): Promise<SalesReport> {
  const start = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1),
  );
  const end = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1),
  );
  return getSalesReport(shopId, start.toISOString(), end.toISOString());
}

export async function getSalesReport(
  shopId: string,
  fromInclusive: string,
  toExclusive: string,
): Promise<SalesReport> {
  const db = await getDatabase();
  const summary = await db.getFirstAsync<{
    revenue: number;
    transaction_count: number;
    discounts: number;
  }>(
    `SELECT COALESCE(SUM(s.total), 0) AS revenue,
      COUNT(*) AS transaction_count,
      COALESCE(SUM(s.discount), 0) AS discounts
     FROM sales s WHERE s.shop_id = ? AND s.sold_at >= ? AND s.sold_at < ?`,
    shopId,
    fromInclusive,
    toExclusive,
  );
  const costRow = await db.getFirstAsync<{ cost_of_goods: number }>(
    `SELECT COALESCE(SUM(si.unit_cost * si.quantity), 0) AS cost_of_goods
     FROM sale_items si JOIN sales s ON s.id = si.sale_id
     WHERE s.shop_id = ? AND s.sold_at >= ? AND s.sold_at < ?`,
    shopId,
    fromInclusive,
    toExclusive,
  );
  const bestSellingProducts = await db.getAllAsync<{
    product_id: string;
    product_name: string;
    quantity: number;
    revenue: number;
  }>(
    `SELECT si.product_id, si.product_name,
      SUM(si.quantity) AS quantity, SUM(si.line_total) AS revenue
     FROM sale_items si JOIN sales s ON s.id = si.sale_id
     WHERE s.shop_id = ? AND s.sold_at >= ? AND s.sold_at < ?
     GROUP BY si.product_id, si.product_name
     ORDER BY quantity DESC, revenue DESC LIMIT 10`,
    shopId,
    fromInclusive,
    toExclusive,
  );
  const revenue = summary?.revenue ?? 0;
  const transactionCount = summary?.transaction_count ?? 0;
  return {
    revenue,
    transactionCount,
    averageSale: transactionCount ? revenue / transactionCount : 0,
    costOfGoods: costRow?.cost_of_goods ?? 0,
    discounts: summary?.discounts ?? 0,
    bestSellingProducts: bestSellingProducts.map((item) => ({
      productId: item.product_id,
      name: item.product_name,
      quantity: item.quantity,
      revenue: item.revenue,
    })),
  };
}

export async function getProfitAndLoss(
  shopId: string,
  fromInclusive: string,
  toExclusive: string,
): Promise<ProfitAndLossReport> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{
    gross_sales: number;
    discounts: number;
    cost_of_goods: number;
    expenses: number;
  }>(
    `SELECT
       COALESCE((SELECT SUM(total + discount) FROM sales
         WHERE shop_id = ? AND sold_at >= ? AND sold_at < ?), 0) AS gross_sales,
       COALESCE((SELECT SUM(discount) FROM sales
         WHERE shop_id = ? AND sold_at >= ? AND sold_at < ?), 0) AS discounts,
       COALESCE((SELECT SUM(si.unit_cost * si.quantity)
         FROM sale_items si JOIN sales s ON s.id = si.sale_id
         WHERE s.shop_id = ? AND s.sold_at >= ? AND s.sold_at < ?), 0) AS cost_of_goods,
       COALESCE((SELECT SUM(amount) FROM expenses
         WHERE shop_id = ? AND expense_date >= ? AND expense_date < ?), 0) AS expenses`,
    shopId,
    fromInclusive,
    toExclusive,
    shopId,
    fromInclusive,
    toExclusive,
    shopId,
    fromInclusive,
    toExclusive,
    shopId,
    fromInclusive,
    toExclusive,
  );
  const grossSales = row?.gross_sales ?? 0;
  const discounts = row?.discounts ?? 0;
  const netSales = grossSales - discounts;
  const costOfGoods = row?.cost_of_goods ?? 0;
  const expenses = row?.expenses ?? 0;
  const grossProfit = netSales - costOfGoods;
  return {
    grossSales,
    discounts,
    netSales,
    costOfGoods,
    grossProfit,
    expenses,
    netProfit: grossProfit - expenses,
  };
}

export async function listLowStockProducts(shopId: string): Promise<Product[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    shop_id: string;
    sku: string;
    barcode: string | null;
    name: string;
    category_id: string | null;
    category_name: string | null;
    product_type: "book" | "stationery";
    brand: string | null;
    unit: string;
    discount: number;
    details_json: string | null;
    purchase_price: number;
    selling_price: number;
    quantity: number;
    low_stock_threshold: number;
    image_uri: string | null;
    archived_at: string | null;
    sync_status: "pending" | "synced";
    created_at: string;
    updated_at: string;
  }>(
    `SELECT products.*, categories.name AS category_name FROM products
     LEFT JOIN categories ON categories.id = products.category_id
     WHERE products.shop_id = ? AND products.archived_at IS NULL
       AND products.quantity <= products.low_stock_threshold
     ORDER BY products.quantity ASC, products.name COLLATE NOCASE`,
    shopId,
  );
  return rows.map((row) => ({
    id: row.id,
    shopId: row.shop_id,
    sku: row.sku,
    barcode: row.barcode,
    name: row.name,
    categoryId: row.category_id,
    categoryName: row.category_name,
    productType: row.product_type,
    brand: row.brand,
    unit: row.unit,
    discount: row.discount,
    details: row.details_json ? JSON.parse(row.details_json) : null,
    purchasePrice: row.purchase_price,
    sellingPrice: row.selling_price,
    quantity: row.quantity,
    lowStockThreshold: row.low_stock_threshold,
    imageUri: row.image_uri,
    archivedAt: row.archived_at,
    syncStatus: row.sync_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}
