import { randomUUID } from "expo-crypto";
import { getDatabase } from "./database";
import { enqueueSync } from "./sync-queue.repository";
import type { OwnerProfile, OwnerProfileInput } from "@/types/domain";

type OwnerProfileRow = {
  id: string;
  shop_id: string;
  owner_name: string;
  email: string;
  phone: string | null;
  shop_name: string;
  shop_address: string | null;
  shop_description: string | null;
  logo_uri: string | null;
  sync_status: "pending" | "synced";
  created_at: string;
  updated_at: string;
};

const mapOwnerProfile = (row: OwnerProfileRow): OwnerProfile => ({
  id: row.id,
  shopId: row.shop_id,
  ownerName: row.owner_name,
  email: row.email,
  phone: row.phone,
  shopName: row.shop_name,
  shopAddress: row.shop_address,
  shopDescription: row.shop_description,
  logoUri: row.logo_uri,
  syncStatus: row.sync_status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

function validateProfile(input: OwnerProfileInput): void {
  if (!input.ownerName.trim()) throw new Error("Owner name is required.");
  if (!input.shopName.trim()) throw new Error("Shop name is required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    throw new Error("Enter a valid email address.");
  }
  if (input.phone && !/^[+\d\s().-]{7,24}$/.test(input.phone.trim())) {
    throw new Error("Enter a valid phone number.");
  }
  if (input.shopAddress && input.shopAddress.length > 300) {
    throw new Error("Shop address must be 300 characters or fewer.");
  }
  if (input.shopDescription && input.shopDescription.length > 500) {
    throw new Error("Shop description must be 500 characters or fewer.");
  }
}

async function enqueueProfile(
  profile: OwnerProfile,
  now: string,
): Promise<void> {
  const db = await getDatabase();
  await enqueueSync(
    db,
    {
      id: randomUUID(),
      shop_id: profile.shopId,
      entity_type: "owner_profiles",
      entity_id: profile.id,
      operation: "upsert",
      payload_json: JSON.stringify(profile),
    },
    now,
  );
}

export async function getOwnerProfile(
  shopId: string,
): Promise<OwnerProfile | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<OwnerProfileRow>(
    "SELECT * FROM owner_profiles WHERE shop_id = ?",
    shopId,
  );
  return row ? mapOwnerProfile(row) : null;
}

export async function provisionOwnerProfile(input: {
  ownerUid: string;
  email: string;
  displayName?: string | null;
}): Promise<OwnerProfile> {
  const existing = await getOwnerProfile(input.ownerUid);
  if (existing) return existing;
  const ownerName =
    input.displayName?.trim() || input.email.split("@")[0] || "Owner";
  const now = new Date().toISOString();
  const profile: OwnerProfile = {
    id: input.ownerUid,
    shopId: input.ownerUid,
    ownerName,
    email: input.email.trim().toLowerCase(),
    phone: null,
    shopName: "Stationery Shop",
    shopAddress: null,
    shopDescription: null,
    logoUri: null,
    syncStatus: "pending",
    createdAt: now,
    updatedAt: now,
  };
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT OR IGNORE INTO owner_profiles
       (id, shop_id, owner_name, email, phone, shop_name, shop_address,
        shop_description, logo_uri, sync_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, NULL, ?, NULL, NULL, NULL, 'pending', ?, ?)`,
      profile.id,
      profile.shopId,
      profile.ownerName,
      profile.email,
      profile.shopName,
      now,
      now,
    );
    const receiptSettings = await db.getFirstAsync<{ id: string }>(
      "SELECT id FROM receipt_settings WHERE shop_id = ?",
      input.ownerUid,
    );
    if (!receiptSettings) {
      await db.runAsync(
        `INSERT INTO receipt_settings (id, shop_id, created_at, updated_at)
         VALUES (?, ?, ?, ?)`,
        randomUUID(),
        input.ownerUid,
        now,
        now,
      );
    }
    await db.runAsync(
      `INSERT INTO settings (id, shop_id, setting_key, value_json, created_at, updated_at)
       VALUES (?, ?, 'shop_name', ?, ?, ?)
       ON CONFLICT(shop_id, setting_key) DO NOTHING`,
      randomUUID(),
      input.ownerUid,
      JSON.stringify(profile.shopName),
      now,
      now,
    );
  });
  const persisted = await getOwnerProfile(input.ownerUid);
  if (!persisted)
    throw new Error("Owner profile could not be provisioned locally.");
  await enqueueProfile(persisted, now);
  return persisted;
}

export async function updateOwnerProfile(
  shopId: string,
  input: OwnerProfileInput,
): Promise<OwnerProfile> {
  validateProfile(input);
  const existing = await getOwnerProfile(shopId);
  if (!existing)
    throw new Error("Owner profile is not available on this device.");
  const now = new Date().toISOString();
  const profile: OwnerProfile = {
    ...existing,
    ownerName: input.ownerName.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone?.trim() || null,
    shopName: input.shopName.trim(),
    shopAddress: input.shopAddress?.trim() || null,
    shopDescription: input.shopDescription?.trim() || null,
    logoUri: input.logoUri?.trim() || null,
    syncStatus: "pending",
    updatedAt: now,
  };
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE owner_profiles SET owner_name = ?, email = ?, phone = ?,
       shop_name = ?, shop_address = ?, shop_description = ?, logo_uri = ?,
       sync_status = 'pending', updated_at = ? WHERE shop_id = ?`,
      profile.ownerName,
      profile.email,
      profile.phone,
      profile.shopName,
      profile.shopAddress,
      profile.shopDescription,
      profile.logoUri,
      now,
      shopId,
    );
    await db.runAsync(
      `INSERT INTO settings (id, shop_id, setting_key, value_json, created_at, updated_at)
       VALUES (?, ?, 'shop_name', ?, ?, ?)
       ON CONFLICT(shop_id, setting_key) DO UPDATE SET
         value_json = excluded.value_json, updated_at = excluded.updated_at`,
      randomUUID(),
      shopId,
      JSON.stringify(profile.shopName),
      now,
      now,
    );
    await enqueueSync(
      db,
      {
        id: randomUUID(),
        shop_id: shopId,
        entity_type: "owner_profiles",
        entity_id: profile.id,
        operation: "upsert",
        payload_json: JSON.stringify(profile),
      },
      now,
    );
  });
  return profile;
}
