import { randomUUID } from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";
import { getDatabase } from "./database";
import { enqueueSync } from "./sync-queue.repository";
import type { Contact, ContactInput } from "@/types/domain";

export type ContactKind = "customers" | "suppliers";

type ContactRow = {
  id: string;
  shop_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address?: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

function mapContact(row: ContactRow): Contact {
  return {
    id: row.id,
    shopId: row.shop_id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    address: row.address ?? null,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function validate(input: ContactInput): void {
  if (!input.name.trim()) throw new Error("Name is required.");
  if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    throw new Error("Enter a valid email address.");
  }
}

async function enqueueContact(
  db: SQLiteDatabase,
  kind: ContactKind,
  contact: Contact,
  operation: string,
  now: string,
) {
  await enqueueSync(
    db,
    {
      id: randomUUID(),
      shop_id: contact.shopId,
      entity_type: kind,
      entity_id: contact.id,
      operation,
      payload_json: JSON.stringify({
        ...contact,
        archivedAt: operation === "archive" ? now : null,
      }),
    },
    now,
  );
}

export async function listContacts(
  kind: ContactKind,
  shopId: string,
  query = "",
): Promise<Contact[]> {
  const db = await getDatabase();
  const search = query.trim();
  const rows = await db.getAllAsync<ContactRow>(
    `SELECT * FROM ${kind}
     WHERE shop_id = ? AND archived_at IS NULL
       AND (? = '' OR name LIKE ? COLLATE NOCASE OR phone LIKE ? OR email LIKE ? COLLATE NOCASE)
     ORDER BY name COLLATE NOCASE`,
    shopId,
    search,
    `%${search}%`,
    `%${search}%`,
    `%${search}%`,
  );
  return rows.map(mapContact);
}

export async function createContact(
  kind: ContactKind,
  shopId: string,
  input: ContactInput,
): Promise<Contact> {
  validate(input);
  const db = await getDatabase();
  const id = randomUUID();
  const now = new Date().toISOString();
  const contact: Contact = {
    id,
    shopId,
    name: input.name.trim(),
    phone: input.phone?.trim() || null,
    email: input.email?.trim().toLowerCase() || null,
    address: kind === "suppliers" ? input.address?.trim() || null : null,
    notes: input.notes?.trim() || null,
    createdAt: now,
    updatedAt: now,
  };
  const duplicate = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM ${kind} WHERE shop_id = ? AND archived_at IS NULL
     AND ((phone IS NOT NULL AND phone = ?) OR name = ? COLLATE NOCASE) LIMIT 1`,
    shopId,
    contact.phone ?? null,
    contact.name,
  );
  if (duplicate)
    throw new Error("A contact with this name or phone already exists.");
  await db.withTransactionAsync(async () => {
    if (kind === "suppliers") {
      await db.runAsync(
        `INSERT INTO suppliers (id, shop_id, name, phone, email, address, notes, sync_status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
        id,
        shopId,
        contact.name,
        contact.phone ?? null,
        contact.email ?? null,
        contact.address ?? null,
        contact.notes ?? null,
        now,
        now,
      );
    } else {
      await db.runAsync(
        `INSERT INTO customers (id, shop_id, name, phone, email, notes, sync_status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
        id,
        shopId,
        contact.name,
        contact.phone ?? null,
        contact.email ?? null,
        contact.notes ?? null,
        now,
        now,
      );
    }
    await enqueueContact(db, kind, contact, "upsert", now);
  });
  return contact;
}

export async function updateContact(
  kind: ContactKind,
  shopId: string,
  id: string,
  input: ContactInput,
): Promise<Contact> {
  validate(input);
  const db = await getDatabase();
  const existingRow = await db.getFirstAsync<ContactRow>(
    `SELECT * FROM ${kind} WHERE id = ? AND shop_id = ? AND archived_at IS NULL`,
    id,
    shopId,
  );
  if (!existingRow) throw new Error("Contact not found.");
  const duplicate = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM ${kind}
     WHERE shop_id = ? AND id != ? AND archived_at IS NULL
       AND ((phone IS NOT NULL AND phone = ?) OR name = ? COLLATE NOCASE) LIMIT 1`,
    shopId,
    id,
    input.phone?.trim() || null,
    input.name.trim(),
  );
  if (duplicate)
    throw new Error("A contact with this name or phone already exists.");
  const now = new Date().toISOString();
  const contact: Contact = {
    ...mapContact(existingRow),
    name: input.name.trim(),
    phone: input.phone?.trim() || null,
    email: input.email?.trim().toLowerCase() || null,
    address: kind === "suppliers" ? input.address?.trim() || null : null,
    notes: input.notes?.trim() || null,
    updatedAt: now,
  };
  await db.withTransactionAsync(async () => {
    if (kind === "suppliers") {
      await db.runAsync(
        "UPDATE suppliers SET name = ?, phone = ?, email = ?, address = ?, notes = ?, sync_status = 'pending', updated_at = ? WHERE id = ? AND shop_id = ?",
        contact.name,
        contact.phone ?? null,
        contact.email ?? null,
        contact.address ?? null,
        contact.notes ?? null,
        now,
        id,
        shopId,
      );
    } else {
      await db.runAsync(
        "UPDATE customers SET name = ?, phone = ?, email = ?, notes = ?, sync_status = 'pending', updated_at = ? WHERE id = ? AND shop_id = ?",
        contact.name,
        contact.phone ?? null,
        contact.email ?? null,
        contact.notes ?? null,
        now,
        id,
        shopId,
      );
    }
    await enqueueContact(db, kind, contact, "upsert", now);
  });
  return contact;
}

export async function archiveContact(
  kind: ContactKind,
  shopId: string,
  id: string,
): Promise<void> {
  const db = await getDatabase();
  const existing = await db.getFirstAsync<ContactRow>(
    `SELECT * FROM ${kind} WHERE id = ? AND shop_id = ? AND archived_at IS NULL`,
    id,
    shopId,
  );
  if (!existing) throw new Error("Contact not found.");
  const now = new Date().toISOString();
  const contact = mapContact(existing);
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE ${kind} SET archived_at = ?, sync_status = 'pending', updated_at = ? WHERE id = ? AND shop_id = ?`,
      now,
      now,
      id,
      shopId,
    );
    await enqueueContact(
      db,
      kind,
      { ...contact, updatedAt: now },
      "archive",
      now,
    );
  });
}
