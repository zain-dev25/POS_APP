import { randomUUID } from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";
import { getDatabase } from "./database";
import { enqueueSync } from "./sync-queue.repository";
import type { PurchaseInput, PurchaseReceipt } from "@/types/domain";

type PurchaseRow = {
  id: string;
  shop_id: string;
  invoice_number: string;
  supplier_id: string | null;
  status: "draft" | "received" | "cancelled";
  subtotal: number;
  purchased_at: string;
  received_at: string | null;
};

type PurchaseItemRow = {
  id: string;
  product_id: string;
  quantity: number;
  unit_cost: number;
  received_quantity: number;
};

async function buildReceipt(
  db: SQLiteDatabase,
  row: PurchaseRow,
): Promise<PurchaseReceipt> {
  const items = await db.getAllAsync<PurchaseItemRow>(
    "SELECT id, product_id, quantity, unit_cost, received_quantity FROM purchase_items WHERE purchase_id = ?",
    row.id,
  );
  return {
    id: row.id,
    shopId: row.shop_id,
    invoiceNumber: row.invoice_number,
    supplierId: row.supplier_id,
    status: row.status,
    subtotal: row.subtotal,
    purchasedAt: row.purchased_at,
    receivedAt: row.received_at,
    items: items.map((item) => ({
      id: item.id,
      productId: item.product_id,
      quantity: item.quantity,
      unitCost: item.unit_cost,
      receivedQuantity: item.received_quantity,
    })),
  };
}

export async function listPurchases(
  shopId: string,
): Promise<PurchaseReceipt[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<PurchaseRow>(
    "SELECT id, shop_id, invoice_number, supplier_id, status, subtotal, purchased_at, received_at FROM purchases WHERE shop_id = ? ORDER BY purchased_at DESC",
    shopId,
  );
  const purchases: PurchaseReceipt[] = [];
  for (const row of rows) purchases.push(await buildReceipt(db, row));
  return purchases;
}

export async function createPurchase(
  shopId: string,
  input: PurchaseInput,
): Promise<PurchaseReceipt> {
  if (!input.items.length)
    throw new Error("Add at least one product to the purchase.");
  if (!shopId) throw new Error("An authenticated shop is required.");
  const quantities = new Map<string, { quantity: number; unitCost: number }>();
  for (const item of input.items) {
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity <= 0 ||
      !Number.isFinite(item.unitCost) ||
      item.unitCost < 0
    ) {
      throw new Error(
        "Purchase quantities and costs must be valid positive values.",
      );
    }
    const current = quantities.get(item.productId);
    if (current && current.unitCost !== item.unitCost)
      throw new Error("Use one unit cost per product in a purchase.");
    quantities.set(item.productId, {
      quantity: (current?.quantity ?? 0) + item.quantity,
      unitCost: item.unitCost,
    });
  }
  const db = await getDatabase();
  const id = randomUUID();
  const now = new Date().toISOString();
  const invoiceNumber = `PO-${now.slice(0, 10).replaceAll("-", "")}-${id.slice(0, 8).toUpperCase()}`;
  let receipt: PurchaseReceipt | undefined;
  await db.withTransactionAsync(async () => {
    if (input.supplierId) {
      const supplier = await db.getFirstAsync<{ id: string }>(
        "SELECT id FROM suppliers WHERE id = ? AND shop_id = ? AND archived_at IS NULL",
        input.supplierId,
        shopId,
      );
      if (!supplier) throw new Error("Supplier not found.");
    }
    const items: PurchaseReceipt["items"] = [];
    let subtotal = 0;
    for (const [productId, item] of quantities) {
      const product = await db.getFirstAsync<{
        id: string;
        sku: string;
        name: string;
      }>(
        "SELECT id, sku, name FROM products WHERE id = ? AND shop_id = ? AND archived_at IS NULL",
        productId,
        shopId,
      );
      if (!product)
        throw new Error(
          "A product in this purchase is not available in this shop.",
        );
      const purchaseItemId = randomUUID();
      subtotal += item.quantity * item.unitCost;
      items.push({
        id: purchaseItemId,
        productId,
        quantity: item.quantity,
        unitCost: item.unitCost,
        receivedQuantity: 0,
      });
    }
    subtotal = Math.round((subtotal + Number.EPSILON) * 100) / 100;
    const purchase: PurchaseReceipt = {
      id,
      shopId,
      invoiceNumber,
      supplierId: input.supplierId ?? null,
      status: "draft",
      subtotal,
      purchasedAt: now,
      receivedAt: null,
      items,
    };
    await db.runAsync(
      `INSERT INTO purchases (id, shop_id, invoice_number, supplier_id, status, subtotal, notes, purchased_at, sync_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'draft', ?, ?, ?, 'pending', ?, ?)`,
      id,
      shopId,
      invoiceNumber,
      input.supplierId ?? null,
      subtotal,
      input.notes?.trim() || null,
      now,
      now,
      now,
    );
    for (const [productId, item] of quantities) {
      const purchaseItem = items.find(
        (value) => value.productId === productId,
      )!;
      await db.runAsync(
        `INSERT INTO purchase_items (id, purchase_id, product_id, quantity, unit_cost, received_quantity, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
        purchaseItem.id,
        id,
        productId,
        item.quantity,
        item.unitCost,
        now,
        now,
      );
    }
    await enqueueSync(
      db,
      {
        id: randomUUID(),
        shop_id: shopId,
        entity_type: "purchases",
        entity_id: id,
        operation: "create",
        payload_json: JSON.stringify({
          purchase,
          notes: input.notes?.trim() || null,
        }),
      },
      now,
    );
    receipt = purchase;
  });
  if (!receipt) throw new Error("Purchase was not created.");
  return receipt;
}

export async function receivePurchase(
  shopId: string,
  purchaseId: string,
): Promise<PurchaseReceipt> {
  const db = await getDatabase();
  const purchaseRow = await db.getFirstAsync<PurchaseRow>(
    "SELECT id, shop_id, invoice_number, supplier_id, status, subtotal, purchased_at, received_at FROM purchases WHERE id = ? AND shop_id = ?",
    purchaseId,
    shopId,
  );
  if (!purchaseRow) throw new Error("Purchase not found.");
  if (purchaseRow.status === "received") return buildReceipt(db, purchaseRow);
  if (purchaseRow.status !== "draft")
    throw new Error("Only draft purchases can be received.");
  const purchaseItems = await db.getAllAsync<PurchaseItemRow>(
    "SELECT id, product_id, quantity, unit_cost, received_quantity FROM purchase_items WHERE purchase_id = ?",
    purchaseId,
  );
  const now = new Date().toISOString();
  const movements: {
    id: string;
    shopId: string;
    productId: string;
    movementType: string;
    quantityDelta: number;
    referenceType: string;
    referenceId: string;
    createdAt: string;
  }[] = [];
  const products: {
    id: string;
    quantity: number;
    purchasePrice: number;
  }[] = [];

  await db.withTransactionAsync(async () => {
    const current = await db.getFirstAsync<{ status: string }>(
      "SELECT status FROM purchases WHERE id = ? AND shop_id = ?",
      purchaseId,
      shopId,
    );
    if (current?.status !== "draft")
      throw new Error("Purchase status changed. Reload before receiving.");
    for (const item of purchaseItems) {
      const product = await db.getFirstAsync<{
        id: string;
        quantity: number;
        purchase_price: number;
      }>(
        "SELECT id, quantity, purchase_price FROM products WHERE id = ? AND shop_id = ? AND archived_at IS NULL",
        item.product_id,
        shopId,
      );
      if (!product)
        throw new Error("A purchase product is no longer available.");
      const receivedQuantity = item.quantity - item.received_quantity;
      if (receivedQuantity <= 0) continue;
      const nextQuantity = product.quantity + receivedQuantity;
      const weightedCost =
        nextQuantity > 0
          ? (product.quantity * product.purchase_price +
              receivedQuantity * item.unit_cost) /
            nextQuantity
          : item.unit_cost;
      const nextCost = Math.round((weightedCost + Number.EPSILON) * 100) / 100;
      const update = await db.runAsync(
        "UPDATE products SET quantity = ?, purchase_price = ?, sync_status = 'pending', updated_at = ? WHERE id = ? AND shop_id = ?",
        nextQuantity,
        nextCost,
        now,
        item.product_id,
        shopId,
      );
      if (update.changes !== 1)
        throw new Error("Product stock changed during receipt.");
      await db.runAsync(
        "UPDATE purchase_items SET received_quantity = quantity, updated_at = ? WHERE id = ?",
        now,
        item.id,
      );
      const movement = {
        id: randomUUID(),
        shopId,
        productId: item.product_id,
        movementType: "purchase_received",
        quantityDelta: receivedQuantity,
        referenceType: "purchase",
        referenceId: purchaseId,
        createdAt: now,
      };
      movements.push(movement);
      products.push({
        id: product.id,
        quantity: nextQuantity,
        purchasePrice: nextCost,
      });
      await db.runAsync(
        `INSERT INTO stock_movements (id, shop_id, product_id, movement_type, quantity_delta, reference_type, reference_id, sync_status, created_at, updated_at)
         VALUES (?, ?, ?, 'purchase_received', ?, 'purchase', ?, 'pending', ?, ?)`,
        movement.id,
        shopId,
        item.product_id,
        receivedQuantity,
        purchaseId,
        now,
        now,
      );
    }
    await db.runAsync(
      "UPDATE purchases SET status = 'received', received_at = ?, sync_status = 'pending', updated_at = ? WHERE id = ? AND shop_id = ?",
      now,
      now,
      purchaseId,
      shopId,
    );
    const receipt: PurchaseReceipt = {
      id: purchaseRow.id,
      shopId,
      invoiceNumber: purchaseRow.invoice_number,
      supplierId: purchaseRow.supplier_id,
      status: "received",
      subtotal: purchaseRow.subtotal,
      purchasedAt: purchaseRow.purchased_at,
      receivedAt: now,
      items: purchaseItems.map((item) => ({
        id: item.id,
        productId: item.product_id,
        quantity: item.quantity,
        unitCost: item.unit_cost,
        receivedQuantity: item.quantity,
      })),
    };
    await enqueueSync(
      db,
      {
        id: randomUUID(),
        shop_id: shopId,
        entity_type: "purchases",
        entity_id: purchaseId,
        operation: "receive",
        payload_json: JSON.stringify({
          purchase: receipt,
          movements,
          products,
        }),
      },
      now,
    );
  });

  const received = await db.getFirstAsync<PurchaseRow>(
    "SELECT id, shop_id, invoice_number, supplier_id, status, subtotal, purchased_at, received_at FROM purchases WHERE id = ? AND shop_id = ?",
    purchaseId,
    shopId,
  );
  if (!received) throw new Error("Received purchase could not be loaded.");
  return buildReceipt(db, received);
}
