import type { SQLiteDatabase } from "expo-sqlite";
import type { SyncQueueRecord } from "@/types/domain";

export async function enqueueSync(
  db: SQLiteDatabase,
  record: Pick<
    SyncQueueRecord,
    | "id"
    | "shop_id"
    | "entity_type"
    | "entity_id"
    | "operation"
    | "payload_json"
  >,
  now: string,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO sync_queue
      (id, shop_id, entity_type, entity_id, operation, payload_json, status,
       retry_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?)
     ON CONFLICT(entity_type, entity_id, operation) DO UPDATE SET
       payload_json = excluded.payload_json,
       status = 'pending',
       next_attempt_at = NULL,
       last_error = NULL,
       updated_at = excluded.updated_at`,
    record.id,
    record.shop_id,
    record.entity_type,
    record.entity_id,
    record.operation,
    record.payload_json,
    now,
    now,
  );
}

export async function listDueSyncRecords(
  db: SQLiteDatabase,
  shopId: string,
  now: string,
): Promise<SyncQueueRecord[]> {
  return db.getAllAsync<SyncQueueRecord>(
    `SELECT * FROM sync_queue
     WHERE shop_id = ? AND status IN ('pending', 'failed')
       AND (next_attempt_at IS NULL OR next_attempt_at <= ?)
    ORDER BY created_at ASC, rowid ASC LIMIT 50`,
    shopId,
    now,
  );
}

export async function markSyncProcessing(
  db: SQLiteDatabase,
  id: string,
  now: string,
): Promise<void> {
  await db.runAsync(
    "UPDATE sync_queue SET status = 'processing', updated_at = ? WHERE id = ?",
    now,
    id,
  );
}

export async function markSyncSucceeded(
  db: SQLiteDatabase,
  record: SyncQueueRecord,
  now: string,
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM sync_queue WHERE id = ?", record.id);
    const tableByEntity: Record<string, string> = {
      categories: "categories",
      owner_profiles: "owner_profiles",
      receipt_settings: "receipt_settings",
      products: "products",
      sales: "sales",
      purchases: "purchases",
      customers: "customers",
      suppliers: "suppliers",
      expenses: "expenses",
      stock_movements: "stock_movements",
    };
    const table = tableByEntity[record.entity_type];
    if (table) {
      await db.runAsync(
        `UPDATE ${table} SET sync_status = 'synced' WHERE id = ?`,
        record.entity_id,
      );
    }
    if (record.entity_type === "sales") {
      const payload = JSON.parse(record.payload_json) as {
        sale?: { items?: { productId: string }[] };
      };
      for (const item of payload.sale?.items ?? []) {
        await db.runAsync(
          "UPDATE products SET sync_status = 'synced' WHERE id = ? AND shop_id = ?",
          item.productId,
          record.shop_id,
        );
      }
      await db.runAsync(
        "UPDATE stock_movements SET sync_status = 'synced' WHERE reference_type = 'sale' AND reference_id = ? AND shop_id = ?",
        record.entity_id,
        record.shop_id,
      );
    }
  });
}

export async function markSyncFailed(
  db: SQLiteDatabase,
  record: SyncQueueRecord,
  error: string,
  now: string,
): Promise<void> {
  const retryCount = record.retry_count + 1;
  const delayMs = Math.min(
    60 * 60 * 1000,
    1000 * 2 ** Math.min(retryCount, 12),
  );
  const nextAttempt = new Date(Date.parse(now) + delayMs).toISOString();
  await db.runAsync(
    `UPDATE sync_queue
     SET status = 'failed', retry_count = ?, next_attempt_at = ?, last_error = ?, updated_at = ?
     WHERE id = ?`,
    retryCount,
    nextAttempt,
    error.slice(0, 500),
    now,
    record.id,
  );
}

export async function recoverInterruptedSyncs(
  db: SQLiteDatabase,
): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE sync_queue SET status = 'pending', next_attempt_at = NULL, updated_at = ?
     WHERE status = 'processing'`,
    now,
  );
}
