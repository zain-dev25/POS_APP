import { randomUUID } from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";
import { getDatabase } from "./database";
import { enqueueSync } from "./sync-queue.repository";
import type {
  Product,
  ProductDetails,
  ProductInput,
  ProductUpdateInput,
  StockProductType,
} from "@/types/domain";

type ProductRow = {
  id: string;
  shop_id: string;
  sku: string;
  barcode: string | null;
  name: string;
  category_id: string | null;
  category_name: string | null;
  product_type: StockProductType;
  brand: string | null;
  unit: string;
  discount: number;
  details_json: string | null;
  purchase_price: number;
  selling_price: number;
  quantity: number;
  low_stock_threshold: number;
  image_uri: string | null;
  archived_at: string | null;
  sync_status: "pending" | "synced";
  created_at: string;
  updated_at: string;
};

const mapProduct = (row: ProductRow): Product => ({
  id: row.id,
  shopId: row.shop_id,
  sku: row.sku,
  barcode: row.barcode,
  name: row.name,
  categoryId: row.category_id,
  categoryName: row.category_name,
  productType: row.product_type,
  brand: row.brand,
  unit: row.unit,
  discount: row.discount,
  details: parseDetails(row.details_json),
  purchasePrice: row.purchase_price,
  sellingPrice: row.selling_price,
  quantity: row.quantity,
  lowStockThreshold: row.low_stock_threshold,
  imageUri: row.image_uri,
  archivedAt: row.archived_at,
  syncStatus: row.sync_status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

function parseDetails(value: string | null): ProductDetails | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as ProductDetails;
  } catch {
    return null;
  }
}

function validateProduct(input: ProductInput | ProductUpdateInput): void {
  if (!input.name.trim()) throw new Error("Product name is required.");
  if (!input.sku.trim()) throw new Error("SKU is required.");
  if (!Number.isFinite(input.purchasePrice) || input.purchasePrice < 0) {
    throw new Error("Purchase price must be zero or more.");
  }
  if (!Number.isFinite(input.sellingPrice) || input.sellingPrice < 0) {
    throw new Error("Selling price must be zero or more.");
  }
  if (
    !Number.isInteger(input.lowStockThreshold) ||
    input.lowStockThreshold < 0
  ) {
    throw new Error("Low-stock threshold must be a whole number zero or more.");
  }
  if (
    input.discount !== undefined &&
    (!Number.isFinite(input.discount) ||
      input.discount < 0 ||
      input.discount > input.sellingPrice)
  ) {
    throw new Error(
      "Product discount must be between zero and the selling price.",
    );
  }
  if (
    "quantity" in input &&
    (!Number.isInteger(input.quantity) || input.quantity < 0)
  ) {
    throw new Error("Quantity must be a whole number zero or more.");
  }
}

function productValues(input: ProductInput | ProductUpdateInput) {
  return [
    input.sku.trim(),
    input.barcode?.trim() || null,
    input.name.trim(),
    input.categoryId ?? null,
    input.purchasePrice,
    input.sellingPrice,
    input.lowStockThreshold,
    input.imageUri ?? null,
    input.productType ?? "stationery",
    input.brand?.trim() || null,
    input.unit?.trim() || "piece",
    input.discount ?? 0,
    input.details ? JSON.stringify(input.details) : null,
  ] as const;
}

function validIsbn(value: string): boolean {
  const isbn = value.replace(/[\s-]/g, "").toUpperCase();
  if (/^\d{9}[\dX]$/.test(isbn)) {
    return (
      Array.from(isbn).reduce(
        (sum, digit, index) =>
          sum + (digit === "X" ? 10 : Number(digit)) * (10 - index),
        0,
      ) %
        11 ===
      0
    );
  }
  if (/^\d{13}$/.test(isbn)) {
    return (
      Array.from(isbn).reduce(
        (sum, digit, index) => sum + Number(digit) * (index % 2 === 0 ? 1 : 3),
        0,
      ) %
        10 ===
      0
    );
  }
  return false;
}

async function saveTypedDetails(
  db: SQLiteDatabase,
  shopId: string,
  productId: string,
  productType: StockProductType,
  brand: string | null,
  unit: string,
  details: ProductDetails | null,
): Promise<void> {
  await db.runAsync("DELETE FROM books WHERE product_id = ?", productId);
  await db.runAsync("DELETE FROM stationery WHERE product_id = ?", productId);
  const get = (key: string) => details?.[key] ?? null;
  if (productType === "book") {
    const isbn = get("isbn");
    if (typeof isbn === "string" && isbn.trim() && !validIsbn(isbn)) {
      throw new Error("ISBN must be a valid ISBN-10 or ISBN-13.");
    }
    await db.runAsync(
      `INSERT INTO books (product_id, shop_id, isbn, author_name, publisher, edition,
       language, class_grade, subject, board, publication_year, condition, supplier_id, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      productId,
      shopId,
      typeof isbn === "string"
        ? isbn.trim().replace(/[\s-]/g, "").toUpperCase() || null
        : null,
      get("authorName"),
      get("publisher"),
      get("edition"),
      get("language"),
      get("classGrade"),
      get("subject"),
      get("board"),
      get("publicationYear"),
      get("condition"),
      get("supplierId"),
      get("description"),
    );
  } else {
    await db.runAsync(
      `INSERT INTO stationery (product_id, shop_id, brand, product_type, unit, color, size, supplier_id, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      productId,
      shopId,
      brand,
      get("productType"),
      unit,
      get("color"),
      get("size"),
      get("supplierId"),
      get("description"),
    );
  }
}

async function resolveCategory(
  db: SQLiteDatabase,
  shopId: string,
  value: string | null,
  now: string,
): Promise<{ id: string; name: string } | null> {
  const name = value?.trim();
  if (!name) return null;
  const existing = await db.getFirstAsync<{ id: string; name: string }>(
    `SELECT id, name FROM categories
     WHERE shop_id = ? AND (id = ? OR name = ? COLLATE NOCASE) LIMIT 1`,
    shopId,
    name,
    name,
  );
  if (existing) return existing;
  const category = { id: randomUUID(), name };
  await db.runAsync(
    `INSERT INTO categories (id, shop_id, name, created_at, updated_at, sync_status)
     VALUES (?, ?, ?, ?, ?, 'pending')`,
    category.id,
    shopId,
    category.name,
    now,
    now,
  );
  await enqueueSync(
    db,
    {
      id: randomUUID(),
      shop_id: shopId,
      entity_type: "categories",
      entity_id: category.id,
      operation: "upsert",
      payload_json: JSON.stringify({
        ...category,
        shopId,
        description: null,
        archivedAt: null,
        createdAt: now,
        updatedAt: now,
      }),
    },
    now,
  );
  return category;
}

export async function listProducts(
  shopId: string,
  options: { query?: string; categoryId?: string; lowStockOnly?: boolean } = {},
): Promise<Product[]> {
  const db = await getDatabase();
  const conditions = ["products.shop_id = ?", "products.archived_at IS NULL"];
  const params: (string | number)[] = [shopId];
  if (options.query?.trim()) {
    const query = `%${options.query.trim()}%`;
    conditions.push(
      "(products.name LIKE ? COLLATE NOCASE OR products.sku LIKE ? COLLATE NOCASE OR products.barcode LIKE ? COLLATE NOCASE OR products.details_json LIKE ? COLLATE NOCASE)",
    );
    params.push(query, query, query, query);
  }
  if (options.categoryId) {
    conditions.push("products.category_id = ?");
    params.push(options.categoryId);
  }
  if (options.lowStockOnly)
    conditions.push("products.quantity <= products.low_stock_threshold");
  const rows = await db.getAllAsync<ProductRow>(
    `SELECT products.*, categories.name AS category_name FROM products
     LEFT JOIN categories ON categories.id = products.category_id
     WHERE ${conditions.join(" AND ")} ORDER BY products.name COLLATE NOCASE`,
    params,
  );
  return rows.map(mapProduct);
}

export async function getProduct(
  shopId: string,
  productId: string,
): Promise<Product | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ProductRow>(
    `SELECT products.*, categories.name AS category_name FROM products
     LEFT JOIN categories ON categories.id = products.category_id
     WHERE products.id = ? AND products.shop_id = ? AND products.archived_at IS NULL`,
    productId,
    shopId,
  );
  return row ? mapProduct(row) : null;
}

async function enqueueProduct(
  db: SQLiteDatabase,
  product: Product,
  operation: string,
  now: string,
) {
  await enqueueSync(
    db,
    {
      id: randomUUID(),
      shop_id: product.shopId,
      entity_type: "products",
      entity_id: product.id,
      operation,
      payload_json: JSON.stringify(product),
    },
    now,
  );
}

export async function createProduct(
  shopId: string,
  input: ProductInput,
): Promise<Product> {
  validateProduct(input);
  const db = await getDatabase();
  const id = randomUUID();
  const now = new Date().toISOString();
  const values = productValues(input);
  let product: Product | undefined;
  await db.withTransactionAsync(async () => {
    const category = await resolveCategory(db, shopId, values[3], now);
    const storedValues = [
      values[0],
      values[1],
      values[2],
      category?.id ?? null,
      ...values.slice(4),
    ];
    product = {
      id,
      shopId,
      sku: values[0],
      barcode: values[1],
      name: values[2],
      categoryId: category?.id ?? null,
      categoryName: category?.name ?? null,
      productType: values[8],
      brand: values[9],
      unit: values[10],
      discount: values[11],
      details: input.details ?? null,
      purchasePrice: values[4],
      sellingPrice: values[5],
      quantity: input.quantity,
      lowStockThreshold: values[6],
      imageUri: values[7],
      archivedAt: null,
      syncStatus: "pending",
      createdAt: now,
      updatedAt: now,
    };
    await db.runAsync(
      `INSERT INTO products
       (id, shop_id, sku, barcode, name, category_id, purchase_price, selling_price,
        quantity, low_stock_threshold, image_uri, product_type, brand, unit, discount,
        details_json, sync_status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      id,
      shopId,
      ...storedValues.slice(0, 6),
      input.quantity,
      ...storedValues.slice(6),
      now,
      now,
    );
    await saveTypedDetails(
      db,
      shopId,
      id,
      values[8],
      values[9],
      values[10],
      input.details ?? null,
    );
    if (input.quantity > 0) {
      const movement = {
        id: randomUUID(),
        shopId,
        productId: id,
        movementType: "opening_stock",
        quantityDelta: input.quantity,
        note: "Initial product quantity",
        createdAt: now,
      };
      await db.runAsync(
        `INSERT INTO stock_movements
         (id, shop_id, product_id, movement_type, quantity_delta, note, created_at, updated_at)
         VALUES (?, ?, ?, 'opening_stock', ?, 'Initial product quantity', ?, ?)`,
        movement.id,
        shopId,
        id,
        input.quantity,
        now,
        now,
      );
      await enqueueSync(
        db,
        {
          id: randomUUID(),
          shop_id: shopId,
          entity_type: "stock_movements",
          entity_id: movement.id,
          operation: "create",
          payload_json: JSON.stringify(movement),
        },
        now,
      );
    }
    await enqueueProduct(db, product, "create", now);
  });
  if (!product) throw new Error("Product creation did not return a product.");
  return product;
}

export async function updateProduct(
  shopId: string,
  productId: string,
  input: ProductUpdateInput,
): Promise<Product> {
  validateProduct(input);
  const db = await getDatabase();
  const existing = await getProduct(shopId, productId);
  if (!existing) throw new Error("Product not found.");
  const now = new Date().toISOString();
  const values = productValues(input);
  let product: Product | undefined;
  await db.withTransactionAsync(async () => {
    const category = await resolveCategory(db, shopId, values[3], now);
    const storedValues = [
      values[0],
      values[1],
      values[2],
      category?.id ?? null,
      ...values.slice(4),
    ];
    product = {
      ...existing,
      sku: values[0],
      barcode: values[1],
      name: values[2],
      categoryId: category?.id ?? null,
      categoryName: category?.name ?? null,
      productType: values[8],
      brand: values[9],
      unit: values[10],
      discount: values[11],
      details: input.details ?? null,
      purchasePrice: values[4],
      sellingPrice: values[5],
      lowStockThreshold: values[6],
      imageUri: values[7],
      syncStatus: "pending",
      updatedAt: now,
    };
    await db.runAsync(
      `UPDATE products SET sku = ?, barcode = ?, name = ?, category_id = ?,
       purchase_price = ?, selling_price = ?, low_stock_threshold = ?, image_uri = ?,
        product_type = ?, brand = ?, unit = ?, discount = ?, details_json = ?,
       sync_status = 'pending', updated_at = ? WHERE id = ? AND shop_id = ?`,
      ...storedValues,
      now,
      productId,
      shopId,
    );
    await saveTypedDetails(
      db,
      shopId,
      productId,
      values[8],
      values[9],
      values[10],
      input.details ?? null,
    );
    await enqueueProduct(db, product, "upsert", now);
  });
  if (!product) throw new Error("Product update did not return a product.");
  return product;
}

export async function archiveProduct(
  shopId: string,
  productId: string,
): Promise<void> {
  const db = await getDatabase();
  const existing = await getProduct(shopId, productId);
  if (!existing) throw new Error("Product not found.");
  const now = new Date().toISOString();
  const product = {
    ...existing,
    archivedAt: now,
    syncStatus: "pending" as const,
    updatedAt: now,
  };
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "UPDATE products SET archived_at = ?, sync_status = 'pending', updated_at = ? WHERE id = ? AND shop_id = ?",
      now,
      now,
      productId,
      shopId,
    );
    await enqueueProduct(db, product, "archive", now);
  });
}
