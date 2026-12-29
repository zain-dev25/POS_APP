import type { SQLiteDatabase } from "expo-sqlite";
import { DATABASE_VERSION, initialSchema } from "./schema";

export async function migrateDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  const versionRow = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );
  const currentVersion = versionRow?.user_version ?? 0;
  if (currentVersion > DATABASE_VERSION) {
    throw new Error(
      `Database version ${currentVersion} is newer than supported version ${DATABASE_VERSION}.`,
    );
  }
  if (currentVersion === DATABASE_VERSION) return;

  await db.withTransactionAsync(async () => {
    if (currentVersion < 1) await db.execAsync(initialSchema);
    if (currentVersion < 2) {
      await db.execAsync(
        "ALTER TABLE categories ADD COLUMN sync_status TEXT NOT NULL DEFAULT 'pending'",
      );
    }
    if (currentVersion < 3) {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS owner_profiles (
          id TEXT PRIMARY KEY NOT NULL,
          shop_id TEXT NOT NULL UNIQUE,
          owner_name TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT,
          shop_name TEXT NOT NULL,
          shop_address TEXT,
          shop_description TEXT,
          logo_uri TEXT,
          sync_status TEXT NOT NULL DEFAULT 'pending',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS shop_settings (
          id TEXT PRIMARY KEY NOT NULL,
          shop_id TEXT NOT NULL,
          setting_key TEXT NOT NULL,
          value_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE(shop_id, setting_key)
        );
        CREATE TABLE IF NOT EXISTS receipt_settings (
          id TEXT PRIMARY KEY NOT NULL,
          shop_id TEXT NOT NULL UNIQUE,
          header TEXT NOT NULL DEFAULT '',
          contact_phone TEXT,
          shop_address TEXT,
          logo_uri TEXT,
          footer TEXT NOT NULL DEFAULT '',
          thank_you TEXT NOT NULL DEFAULT 'Thank you for shopping with us!',
          show_customer INTEGER NOT NULL DEFAULT 1 CHECK(show_customer IN (0, 1)),
          show_sku INTEGER NOT NULL DEFAULT 1 CHECK(show_sku IN (0, 1)),
          show_discount INTEGER NOT NULL DEFAULT 1 CHECK(show_discount IN (0, 1)),
          show_payment_method INTEGER NOT NULL DEFAULT 1 CHECK(show_payment_method IN (0, 1)),
          currency TEXT NOT NULL DEFAULT 'PKR',
          invoice_prefix TEXT NOT NULL DEFAULT 'INV',
          next_invoice_number INTEGER NOT NULL DEFAULT 1 CHECK(next_invoice_number > 0),
          sync_status TEXT NOT NULL DEFAULT 'pending',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        ALTER TABLE sales ADD COLUMN receipt_context_json TEXT;
        ALTER TABLE sales ADD COLUMN amount_paid REAL;
        ALTER TABLE sales ADD COLUMN balance_due REAL;
        CREATE INDEX IF NOT EXISTS idx_owner_profiles_shop ON owner_profiles(shop_id);
      `);
    }
    if (currentVersion < 4) {
      await db.execAsync(`
        ALTER TABLE categories ADD COLUMN image_uri TEXT;
        ALTER TABLE categories ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0, 1));
        ALTER TABLE products ADD COLUMN product_type TEXT NOT NULL DEFAULT 'stationery' CHECK(product_type IN ('book', 'stationery'));
        ALTER TABLE products ADD COLUMN brand TEXT;
        ALTER TABLE products ADD COLUMN unit TEXT NOT NULL DEFAULT 'piece';
        ALTER TABLE products ADD COLUMN discount REAL NOT NULL DEFAULT 0 CHECK(discount >= 0);
        ALTER TABLE products ADD COLUMN details_json TEXT;
        CREATE TABLE IF NOT EXISTS books (
          product_id TEXT PRIMARY KEY NOT NULL REFERENCES products(id) ON DELETE CASCADE,
          shop_id TEXT NOT NULL,
          isbn TEXT,
          author_name TEXT,
          publisher TEXT,
          edition TEXT,
          language TEXT,
          class_grade TEXT,
          subject TEXT,
          board TEXT,
          publication_year INTEGER,
          condition TEXT,
          supplier_id TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
          description TEXT,
          UNIQUE(shop_id, isbn)
        );
        CREATE TABLE IF NOT EXISTS stationery (
          product_id TEXT PRIMARY KEY NOT NULL REFERENCES products(id) ON DELETE CASCADE,
          shop_id TEXT NOT NULL,
          brand TEXT,
          product_type TEXT,
          unit TEXT NOT NULL DEFAULT 'piece',
          color TEXT,
          size TEXT,
          supplier_id TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
          description TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_books_isbn ON books(shop_id, isbn);
        CREATE INDEX IF NOT EXISTS idx_books_author ON books(shop_id, author_name COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_stationery_brand ON stationery(shop_id, brand COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_products_shop_type ON products(shop_id, product_type, category_id);
      `);
    }
    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
  });
}
