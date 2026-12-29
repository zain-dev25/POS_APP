import { randomUUID } from "expo-crypto";
import { getDatabase } from "./database";
import { enqueueSync } from "./sync-queue.repository";

export type StockMovement = {
  id: string;
  productId: string;
  productName: string;
  movementType: string;
  quantityDelta: number;
  referenceType: string | null;
  referenceId: string | null;
  note: string | null;
  createdAt: string;
};

export async function adjustStock(
  shopId: string,
  productId: string,
  quantityDelta: number,
  note: string,
): Promise<number> {
  if (!Number.isInteger(quantityDelta) || quantityDelta === 0) {
    throw new Error("Stock adjustment must be a non-zero whole number.");
  }
  const normalizedNote = note.trim();
  if (!normalizedNote)
    throw new Error("Add a reason for the stock adjustment.");
  const db = await getDatabase();
  const now = new Date().toISOString();
  const movementId = randomUUID();
  let newQuantity = -1;
  await db.withTransactionAsync(async () => {
    const product = await db.getFirstAsync<{ id: string; quantity: number }>(
      "SELECT id, quantity FROM products WHERE id = ? AND shop_id = ? AND archived_at IS NULL",
      productId,
      shopId,
    );
    if (!product) throw new Error("Product not found.");
    newQuantity = product.quantity + quantityDelta;
    if (newQuantity < 0)
      throw new Error("Stock cannot be adjusted below zero.");
    const updated = await db.runAsync(
      "UPDATE products SET quantity = ?, sync_status = 'pending', updated_at = ? WHERE id = ? AND shop_id = ? AND quantity = ?",
      newQuantity,
      now,
      productId,
      shopId,
      product.quantity,
    );
    if (updated.changes !== 1)
      throw new Error("Product stock changed. Reload and retry.");
    const movement = {
      id: movementId,
      shopId,
      productId,
      movementType: "adjustment",
      quantityDelta,
      referenceType: "adjustment",
      referenceId: movementId,
      note: normalizedNote,
      createdAt: now,
    };
    await db.runAsync(
      `INSERT INTO stock_movements (id, shop_id, product_id, movement_type, quantity_delta, reference_type, reference_id, note, sync_status, created_at, updated_at)
       VALUES (?, ?, ?, 'adjustment', ?, 'adjustment', ?, ?, 'pending', ?, ?)`,
      movementId,
      shopId,
      productId,
      quantityDelta,
      movementId,
      normalizedNote,
      now,
      now,
    );
    await enqueueSync(
      db,
      {
        id: randomUUID(),
        shop_id: shopId,
        entity_type: "stock_movements",
        entity_id: movementId,
        operation: "adjust",
        payload_json: JSON.stringify(movement),
      },
      now,
    );
  });
  return newQuantity;
}

export async function listStockMovements(
  shopId: string,
  productId?: string,
  limit = 100,
): Promise<StockMovement[]> {
  const db = await getDatabase();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  const rows = await db.getAllAsync<{
    id: string;
    product_id: string;
    product_name: string;
    movement_type: string;
    quantity_delta: number;
    reference_type: string | null;
    reference_id: string | null;
    note: string | null;
    created_at: string;
  }>(
    `SELECT m.id, m.product_id, p.name AS product_name, m.movement_type,
      m.quantity_delta, m.reference_type, m.reference_id, m.note, m.created_at
     FROM stock_movements m JOIN products p ON p.id = m.product_id
     WHERE m.shop_id = ? ${productId ? "AND m.product_id = ?" : ""}
     ORDER BY m.created_at DESC LIMIT ${safeLimit}`,
    ...(productId ? [shopId, productId] : [shopId]),
  );
  return rows.map((row) => ({
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    movementType: row.movement_type,
    quantityDelta: row.quantity_delta,
    referenceType: row.reference_type,
    referenceId: row.reference_id,
    note: row.note,
    createdAt: row.created_at,
  }));
}
