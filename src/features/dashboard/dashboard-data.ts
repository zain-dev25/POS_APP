import { getDatabase } from "@/database/database";
import { listLowStockProducts } from "@/database/reports.repository";
import { listSales } from "@/database/sales.repository";
import { formatRupees } from "@/utils/format";

export type DashboardData = {
  revenue: string;
  revenueChange: string;
  orderCount: string;
  productCount: string;
  lowStockCount: number;
  weeklySales: { day: string; amount: number; current: boolean }[];
  lowStock: { name: string; detail: string; sku: string }[];
  transactions: {
    id: string;
    customer: string;
    time: string;
    amount: string;
    method: string;
  }[];
};

export async function loadDashboardData(
  shopId: string,
): Promise<DashboardData> {
  const db = await getDatabase();
  const today = new Date();
  const todayStart = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );
  const weekStart = new Date(todayStart);
  weekStart.setUTCDate(weekStart.getUTCDate() - 6);
  const previousStart = new Date(weekStart);
  previousStart.setUTCDate(previousStart.getUTCDate() - 7);
  const todayIso = todayStart.toISOString();
  const weekStartIso = weekStart.toISOString();
  const previousStartIso = previousStart.toISOString();

  const totals = await db.getFirstAsync<{
    today_revenue: number;
    today_orders: number;
    week_revenue: number;
    previous_revenue: number;
    product_count: number;
  }>(
    `SELECT
       COALESCE((SELECT SUM(total) FROM sales WHERE shop_id = ? AND sold_at >= ?), 0) AS today_revenue,
       (SELECT COUNT(*) FROM sales WHERE shop_id = ? AND sold_at >= ?) AS today_orders,
       COALESCE((SELECT SUM(total) FROM sales WHERE shop_id = ? AND sold_at >= ?), 0) AS week_revenue,
       COALESCE((SELECT SUM(total) FROM sales WHERE shop_id = ? AND sold_at >= ? AND sold_at < ?), 0) AS previous_revenue,
       (SELECT COUNT(*) FROM products WHERE shop_id = ? AND archived_at IS NULL) AS product_count`,
    shopId,
    todayIso,
    shopId,
    todayIso,
    shopId,
    weekStartIso,
    shopId,
    previousStartIso,
    weekStartIso,
    shopId,
  );
  const dailyRows = await db.getAllAsync<{ day: string; amount: number }>(
    `SELECT date(sold_at) AS day, COALESCE(SUM(total), 0) AS amount
     FROM sales WHERE shop_id = ? AND sold_at >= ?
     GROUP BY date(sold_at)`,
    shopId,
    weekStartIso,
  );
  const dailySales = new Map(dailyRows.map((row) => [row.day, row.amount]));
  const weeklySales = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setUTCDate(date.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    return {
      day: new Intl.DateTimeFormat("en", {
        weekday: "short",
        timeZone: "UTC",
      }).format(date),
      amount: dailySales.get(key) ?? 0,
      current: index === 6,
    };
  });
  const weekRevenue = totals?.week_revenue ?? 0;
  const previousRevenue = totals?.previous_revenue ?? 0;
  const change =
    previousRevenue > 0
      ? `${weekRevenue >= previousRevenue ? "+" : ""}${(((weekRevenue - previousRevenue) / previousRevenue) * 100).toFixed(1)}%`
      : weekRevenue > 0
        ? "New"
        : "0%";
  const [lowStock, sales] = await Promise.all([
    listLowStockProducts(shopId),
    listSales(shopId, 3),
  ]);
  return {
    revenue: formatRupees(totals?.today_revenue ?? 0),
    revenueChange: change,
    orderCount: String(totals?.today_orders ?? 0),
    productCount: (totals?.product_count ?? 0).toLocaleString(),
    lowStockCount: lowStock.length,
    weeklySales,
    lowStock: lowStock.slice(0, 3).map((product) => ({
      name: product.name,
      detail: `${product.quantity} left · threshold ${product.lowStockThreshold}`,
      sku: product.sku,
    })),
    transactions: sales.map((sale) => ({
      id: `#${sale.invoiceNumber}`,
      customer: "Walk-in customer",
      time: new Date(sale.soldAt).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      }),
      amount: formatRupees(sale.total),
      method: sale.paymentMethod.replace("_", " "),
    })),
  };
}
