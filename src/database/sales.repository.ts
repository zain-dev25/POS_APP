import { randomUUID } from "expo-crypto";
import { getDatabase } from "./database";
import { enqueueSync } from "./sync-queue.repository";
import { getOwnerProfile } from "./owner-profile.repository";
import { getReceiptSettings } from "./receipt-settings.repository";
import type {
  PaymentMethod,
  ReceiptContext,
  SaleInput,
  SaleReceipt,
} from "@/types/domain";

type ProductRow = {
  id: string;
  shop_id: string;
  sku: string;
  name: string;
  purchase_price: number;
  selling_price: number;
  quantity: number;
  archived_at: string | null;
};

type SaleRow = {
  id: string;
  invoice_number: string;
  shop_id: string;
  customer_id: string | null;
  receipt_context_json: string | null;
  subtotal: number;
  discount: number;
  total: number;
  amount_paid: number | null;
  balance_due: number | null;
  payment_method: PaymentMethod;
  sold_at: string;
};

type SaleItemRow = {
  product_id: string;
  product_name: string;
  sku: string;
  quantity: number;
  unit_price: number;
  unit_cost: number;
  line_total: number;
};

function money(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function mapReceipt(row: SaleRow, items: SaleItemRow[]): SaleReceipt {
  let receiptContext: ReceiptContext | null = null;
  try {
    receiptContext = row.receipt_context_json
      ? (JSON.parse(row.receipt_context_json) as ReceiptContext)
      : null;
  } catch {
    receiptContext = null;
  }
  return {
    id: row.id,
    invoiceNumber: row.invoice_number,
    shopId: row.shop_id,
    customerId: row.customer_id,
    receiptContext,
    subtotal: row.subtotal,
    discount: row.discount,
    total: row.total,
    amountPaid: row.amount_paid ?? row.total,
    balanceDue: row.balance_due ?? 0,
    changeDue: Math.max(0, (row.amount_paid ?? row.total) - row.total),
    paymentMethod: row.payment_method,
    soldAt: row.sold_at,
    items: items.map((item) => ({
      productId: item.product_id,
      productName: item.product_name,
      sku: item.sku,
      quantity: item.quantity,
      unitPrice: item.unit_price,
      unitCost: item.unit_cost,
      lineTotal: item.line_total,
    })),
  };
}

export async function getSaleReceipt(
  shopId: string,
  saleId: string,
): Promise<SaleReceipt | null> {
  const db = await getDatabase();
  const sale = await db.getFirstAsync<SaleRow>(
    "SELECT id, invoice_number, shop_id, customer_id, receipt_context_json, subtotal, discount, total, amount_paid, balance_due, payment_method, sold_at FROM sales WHERE id = ? AND shop_id = ?",
    saleId,
    shopId,
  );
  if (!sale) return null;
  const items = await db.getAllAsync<SaleItemRow>(
    "SELECT product_id, product_name, sku, quantity, unit_price, unit_cost, line_total FROM sale_items WHERE sale_id = ?",
    saleId,
  );
  return mapReceipt(sale, items);
}

export async function listSales(
  shopId: string,
  limit = 100,
): Promise<SaleReceipt[]> {
  const db = await getDatabase();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  const sales = await db.getAllAsync<SaleRow>(
    `SELECT id, invoice_number, shop_id, customer_id, receipt_context_json, subtotal, discount, total, amount_paid, balance_due, payment_method, sold_at
     FROM sales WHERE shop_id = ? ORDER BY sold_at DESC LIMIT ${safeLimit}`,
    shopId,
  );
  const receipts: SaleReceipt[] = [];
  for (const sale of sales) {
    const items = await db.getAllAsync<SaleItemRow>(
      "SELECT product_id, product_name, sku, quantity, unit_price, unit_cost, line_total FROM sale_items WHERE sale_id = ?",
      sale.id,
    );
    receipts.push(mapReceipt(sale, items));
  }
  return receipts;
}

export async function completeSale(
  shopId: string,
  input: SaleInput,
): Promise<SaleReceipt> {
  if (!shopId) throw new Error("An authenticated shop is required.");
  if (!input.items.length)
    throw new Error("Add at least one product to the sale.");
  if (!Number.isFinite(input.discount) || input.discount < 0) {
    throw new Error("Discount must be zero or more.");
  }
  if (
    input.amountPaid !== undefined &&
    (!Number.isFinite(input.amountPaid) || input.amountPaid < 0)
  ) {
    throw new Error("Amount paid must be zero or more.");
  }
  const quantities = new Map<string, number>();
  for (const item of input.items) {
    if (
      !item.productId ||
      !Number.isInteger(item.quantity) ||
      item.quantity <= 0
    ) {
      throw new Error(
        "Each sale item needs a product and a positive whole quantity.",
      );
    }
    quantities.set(
      item.productId,
      (quantities.get(item.productId) ?? 0) + item.quantity,
    );
  }

  const db = await getDatabase();
  const [profile, settings] = await Promise.all([
    getOwnerProfile(shopId),
    getReceiptSettings(shopId),
  ]);
  if (!profile)
    throw new Error("Owner profile is not available on this device.");
  const receiptContext: ReceiptContext = {
    shopName: settings.header || profile.shopName,
    ownerName: profile.ownerName,
    contactPhone: settings.contactPhone || profile.phone,
    shopAddress: settings.shopAddress || profile.shopAddress,
    logoUri: settings.logoUri || profile.logoUri,
    header: settings.header,
    footer: settings.footer,
    thankYou: settings.thankYou,
    showCustomer: settings.showCustomer,
    showSku: settings.showSku,
    showDiscount: settings.showDiscount,
    showPaymentMethod: settings.showPaymentMethod,
    currency: settings.currency,
  };
  const saleId = input.idempotencyKey?.trim() || randomUUID();
  const existingSale = await getSaleReceipt(shopId, saleId);
  if (existingSale) return existingSale;

  const now = new Date().toISOString();
  let invoiceNumber = "";
  let receipt: SaleReceipt | undefined;

  await db.withTransactionAsync(async () => {
    const receiptSettingsRow = await db.getFirstAsync<{
      invoice_prefix: string;
      next_invoice_number: number;
    }>(
      "SELECT invoice_prefix, next_invoice_number FROM receipt_settings WHERE shop_id = ?",
      shopId,
    );
    if (!receiptSettingsRow)
      throw new Error("Receipt settings are not initialized for this shop.");
    invoiceNumber = `${receiptSettingsRow.invoice_prefix}-${String(receiptSettingsRow.next_invoice_number).padStart(6, "0")}`;
    await db.runAsync(
      "UPDATE receipt_settings SET next_invoice_number = next_invoice_number + 1, updated_at = ? WHERE shop_id = ? AND next_invoice_number = ?",
      now,
      shopId,
      receiptSettingsRow.next_invoice_number,
    );
    const lineProducts: {
      product: ProductRow;
      quantity: number;
      lineTotal: number;
    }[] = [];
    for (const [productId, quantity] of quantities) {
      const product = await db.getFirstAsync<ProductRow>(
        `SELECT id, shop_id, sku, name, purchase_price, selling_price, quantity, archived_at
         FROM products WHERE id = ? AND shop_id = ?`,
        productId,
        shopId,
      );
      if (!product || product.archived_at)
        throw new Error("A product in this sale is no longer available.");
      if (product.quantity < quantity)
        throw new Error(`${product.name} does not have enough stock.`);
      lineProducts.push({
        product,
        quantity,
        lineTotal: money(product.selling_price * quantity),
      });
    }

    const subtotal = money(
      lineProducts.reduce((total, item) => total + item.lineTotal, 0),
    );
    if (input.discount > subtotal)
      throw new Error("Discount cannot exceed the subtotal.");
    const total = money(subtotal - input.discount);
    const amountPaid = money(input.amountPaid ?? total);
    const balanceDue = money(Math.max(0, total - amountPaid));
    const changeDue = money(Math.max(0, amountPaid - total));
    let customerName: string | null = null;
    let customerPhone: string | null = null;
    if (input.customerId) {
      const customer = await db.getFirstAsync<{
        name: string;
        phone: string | null;
      }>(
        "SELECT name, phone FROM customers WHERE id = ? AND shop_id = ? AND archived_at IS NULL",
        input.customerId,
        shopId,
      );
      if (!customer) throw new Error("Customer not found.");
      customerName = customer.name;
      customerPhone = customer.phone;
    }
    const receiptSnapshot: ReceiptContext = {
      ...receiptContext,
      customerName,
      customerPhone,
    };
    const items = lineProducts.map(({ product, quantity, lineTotal }) => ({
      id: randomUUID(),
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      quantity,
      unitPrice: product.selling_price,
      unitCost: product.purchase_price,
      lineTotal,
    }));

    await db.runAsync(
      `INSERT INTO sales
      (id, shop_id, invoice_number, customer_id, receipt_context_json, subtotal,
       discount, total, amount_paid, balance_due, payment_method, status, sold_at,
       sync_status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, 'pending', ?, ?)`,
      saleId,
      shopId,
      invoiceNumber,
      input.customerId ?? null,
      JSON.stringify(receiptSnapshot),
      subtotal,
      input.discount,
      total,
      amountPaid,
      balanceDue,
      input.paymentMethod,
      now,
      now,
      now,
    );

    const movements = [];
    for (const item of items) {
      await db.runAsync(
        `INSERT INTO sale_items
         (id, sale_id, product_id, product_name, sku, quantity, unit_price,
          unit_cost, line_total, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        item.id,
        saleId,
        item.productId,
        item.productName,
        item.sku,
        item.quantity,
        item.unitPrice,
        item.unitCost,
        item.lineTotal,
        now,
        now,
      );
      const update = await db.runAsync(
        `UPDATE products SET quantity = quantity - ?, sync_status = 'pending', updated_at = ?
         WHERE id = ? AND shop_id = ? AND quantity >= ? AND archived_at IS NULL`,
        item.quantity,
        now,
        item.productId,
        shopId,
        item.quantity,
      );
      if (update.changes !== 1)
        throw new Error(
          `${item.productName} stock changed. Review the cart and try again.`,
        );
      const movement = {
        id: randomUUID(),
        shopId,
        productId: item.productId,
        movementType: "sale",
        quantityDelta: -item.quantity,
        referenceType: "sale",
        referenceId: saleId,
        createdAt: now,
      };
      movements.push(movement);
      await db.runAsync(
        `INSERT INTO stock_movements
         (id, shop_id, product_id, movement_type, quantity_delta, reference_type,
          reference_id, sync_status, created_at, updated_at)
         VALUES (?, ?, ?, 'sale', ?, 'sale', ?, 'pending', ?, ?)`,
        movement.id,
        shopId,
        item.productId,
        -item.quantity,
        saleId,
        now,
        now,
      );
    }

    receipt = {
      id: saleId,
      invoiceNumber,
      shopId,
      customerId: input.customerId ?? null,
      receiptContext: receiptSnapshot,
      subtotal,
      discount: input.discount,
      total,
      amountPaid,
      balanceDue,
      changeDue,
      paymentMethod: input.paymentMethod,
      soldAt: now,
      items: items.map(
        ({
          productId,
          productName,
          sku,
          quantity,
          unitPrice,
          unitCost,
          lineTotal,
        }) => ({
          productId,
          productName,
          sku,
          quantity,
          unitPrice,
          unitCost,
          lineTotal,
        }),
      ),
    };
    await enqueueSync(
      db,
      {
        id: randomUUID(),
        shop_id: shopId,
        entity_type: "sales",
        entity_id: saleId,
        operation: "complete",
        payload_json: JSON.stringify({ sale: receipt, movements }),
      },
      now,
    );
  });

  if (!receipt) throw new Error("Sale transaction did not return a receipt.");
  return receipt;
}
