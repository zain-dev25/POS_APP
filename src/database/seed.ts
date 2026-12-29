import { randomUUID } from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";

const defaultSettings = [
  ["currency", "PKR"],
  ["default_low_stock_threshold", 5],
  ["shop_timezone", "Asia/Karachi"],
] as const;

export async function seedDefaultSettings(
  db: SQLiteDatabase,
  shopId: string,
): Promise<void> {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (const [settingKey, value] of defaultSettings) {
      await db.runAsync(
        `INSERT OR IGNORE INTO settings
          (id, shop_id, setting_key, value_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        randomUUID(),
        shopId,
        settingKey,
        JSON.stringify(value),
        now,
        now,
      );
    }
  });
}
