import { randomUUID } from "expo-crypto";
import { getDatabase } from "./database";

export async function getSetting<T>(
  shopId: string,
  key: string,
  fallback: T,
): Promise<T> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value_json: string }>(
    "SELECT value_json FROM settings WHERE shop_id = ? AND setting_key = ?",
    shopId,
    key,
  );
  if (!row) return fallback;
  try {
    return JSON.parse(row.value_json) as T;
  } catch {
    return fallback;
  }
}

export async function setSetting<T>(
  shopId: string,
  key: string,
  value: T,
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO settings (id, shop_id, setting_key, value_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(shop_id, setting_key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
    randomUUID(),
    shopId,
    key,
    JSON.stringify(value),
    now,
    now,
  );
}

export async function getShopName(shopId: string): Promise<string> {
  return getSetting(shopId, "shop_name", "Stationery shop");
}

export async function saveShopName(
  shopId: string,
  name: string,
): Promise<void> {
  const normalized = name.trim();
  if (!normalized) throw new Error("Shop name is required.");
  if (normalized.length > 80)
    throw new Error("Shop name must be 80 characters or fewer.");
  await setSetting(shopId, "shop_name", normalized);
}
