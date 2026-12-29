import {
  doc,
  type DocumentData,
  type DocumentSnapshot,
  increment,
  runTransaction,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import * as Network from "expo-network";
import { firestore, storage } from "@/config/firebase";
import { getDatabase } from "@/database/database";
import {
  listDueSyncRecords,
  markSyncFailed,
  markSyncProcessing,
  markSyncSucceeded,
  recoverInterruptedSyncs,
} from "@/database/sync-queue.repository";
import type { Product, SaleReceipt, SyncQueueRecord } from "@/types/domain";
import { useSyncStore } from "@/store/sync.store";

type SaleSyncPayload = {
  sale: SaleReceipt;
  movements: {
    id: string;
    shopId: string;
    productId: string;
    movementType: string;
    quantityDelta: number;
    referenceType: string;
    referenceId: string;
    createdAt: string;
  }[];
};

type PurchaseSyncPayload = {
  purchase: {
    id: string;
    shopId: string;
    invoiceNumber: string;
    supplierId: string | null;
    status: "draft" | "received" | "cancelled";
    subtotal: number;
    purchasedAt: string;
    receivedAt: string | null;
    items: {
      id: string;
      productId: string;
      quantity: number;
      unitCost: number;
      receivedQuantity: number;
    }[];
  };
  notes?: string | null;
  movements?: {
    id: string;
    productId: string;
    movementType: string;
    quantityDelta: number;
    referenceId: string;
    createdAt: string;
  }[];
  products?: { id: string; quantity: number; purchasePrice: number }[];
};

let activeSync: Promise<void> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | undefined;

function parseProduct(record: SyncQueueRecord): Product {
  return JSON.parse(record.payload_json) as Product;
}

async function syncProduct(record: SyncQueueRecord): Promise<void> {
  const product = parseProduct(record);
  const cloudProduct: Record<string, unknown> = {
    id: product.id,
    shopId: record.shop_id,
    sku: product.sku,
    barcode: product.barcode,
    name: product.name,
    categoryId: product.categoryId,
    productType: product.productType,
    brand: product.brand,
    unit: product.unit,
    discount: product.discount,
    details: product.details,
    purchasePrice: product.purchasePrice,
    sellingPrice: product.sellingPrice,
    lowStockThreshold: product.lowStockThreshold,
    imageUri: product.imageUri,
    archivedAt: product.archivedAt,
    createdAt: product.createdAt,
    updatedAt: serverTimestamp(),
    syncMetadata: { source: "sqlite", syncedAt: serverTimestamp() },
  };
  if (record.operation === "create") cloudProduct.quantity = product.quantity;
  await setDoc(doc(firestore, "products", product.id), cloudProduct, {
    merge: true,
  });
}

async function syncCategory(record: SyncQueueRecord): Promise<void> {
  const category = JSON.parse(record.payload_json) as {
    id: string;
    shopId: string;
    name: string;
    description: string | null;
    archivedAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  await setDoc(
    doc(firestore, "categories", category.id),
    {
      ...category,
      shopId: record.shop_id,
      updatedAt: serverTimestamp(),
      syncMetadata: { source: "sqlite", syncedAt: serverTimestamp() },
    },
    { merge: true },
  );
}

async function syncSimpleEntity(record: SyncQueueRecord): Promise<void> {
  const entity = JSON.parse(record.payload_json) as Record<string, unknown>;
  if (entity.id !== record.entity_id)
    throw new Error("Sync document ID does not match its queue record.");
  if (
    ["owner_profiles", "receipt_settings"].includes(record.entity_type) &&
    typeof entity.logoUri === "string" &&
    entity.logoUri.startsWith("file:")
  ) {
    const response = await fetch(entity.logoUri);
    if (!response.ok)
      throw new Error("Local shop logo could not be opened for upload.");
    const blob = await response.blob();
    const extension = entity.logoUri.toLowerCase().includes(".png")
      ? "png"
      : "jpg";
    const folder =
      record.entity_type === "owner_profiles" ? "owner" : "receipts";
    const logoRef = ref(
      storage,
      `shops/${record.shop_id}/${folder}/logo.${extension}`,
    );
    await uploadBytes(logoRef, blob, {
      contentType: extension === "png" ? "image/png" : "image/jpeg",
    });
    entity.logoUri = await getDownloadURL(logoRef);
  }
  await setDoc(
    doc(firestore, record.entity_type, record.entity_id),
    {
      ...entity,
      id: record.entity_id,
      shopId: record.shop_id,
      updatedAt: serverTimestamp(),
      syncMetadata: { source: "sqlite", syncedAt: serverTimestamp() },
    },
    { merge: true },
  );
}

async function syncStockMovement(record: SyncQueueRecord): Promise<void> {
  const movement = JSON.parse(record.payload_json) as {
    id: string;
    productId: string;
    movementType: string;
    quantityDelta: number;
    referenceType?: string | null;
    referenceId?: string | null;
    note?: string | null;
    createdAt: string;
  };
  const movementRef = doc(firestore, "stock_movements", record.entity_id);
  await runTransaction(firestore, async (transaction) => {
    const existing = await transaction.get(movementRef);
    if (existing.exists()) return;
    if (movement.movementType === "adjustment") {
      const productRef = doc(firestore, "products", movement.productId);
      const product = await transaction.get(productRef);
      if (!product.exists() || product.data().shopId !== record.shop_id) {
        throw new Error("Cloud product is not available for stock adjustment.");
      }
      const nextQuantity =
        Number(product.data().quantity ?? 0) + movement.quantityDelta;
      if (nextQuantity < 0)
        throw new Error("Cloud stock would fall below zero.");
      transaction.update(productRef, {
        quantity: increment(movement.quantityDelta),
        updatedAt: serverTimestamp(),
        syncMetadata: { source: "sqlite", syncedAt: serverTimestamp() },
      });
    }
    transaction.set(movementRef, {
      ...movement,
      id: record.entity_id,
      shopId: record.shop_id,
      updatedAt: serverTimestamp(),
      syncMetadata: { source: "sqlite", syncedAt: serverTimestamp() },
    });
  });
}

async function syncPurchaseCreate(record: SyncQueueRecord): Promise<void> {
  const payload = JSON.parse(record.payload_json) as PurchaseSyncPayload;
  const purchase = payload.purchase;
  await setDoc(
    doc(firestore, "purchases", purchase.id),
    {
      id: purchase.id,
      shopId: record.shop_id,
      invoiceNumber: purchase.invoiceNumber,
      supplierId: purchase.supplierId,
      status: purchase.status,
      subtotal: purchase.subtotal,
      notes: payload.notes ?? null,
      purchasedAt: purchase.purchasedAt,
      receivedAt: purchase.receivedAt,
      items: purchase.items,
      createdAt: purchase.purchasedAt,
      updatedAt: serverTimestamp(),
      syncMetadata: { source: "sqlite", syncedAt: serverTimestamp() },
    },
    { merge: true },
  );
}

async function syncPurchaseReceipt(record: SyncQueueRecord): Promise<void> {
  const payload = JSON.parse(record.payload_json) as PurchaseSyncPayload;
  const purchase = payload.purchase;
  const receivedProducts = payload.products ?? [];
  const movements = payload.movements ?? [];
  await runTransaction(firestore, async (transaction) => {
    const purchaseRef = doc(firestore, "purchases", purchase.id);
    const purchaseSnapshot = await transaction.get(purchaseRef);
    if (!purchaseSnapshot.exists())
      throw new Error("Cloud purchase draft is not synced yet.");
    if (purchaseSnapshot.data().status === "received") return;
    const productRefs = receivedProducts.map((item) =>
      doc(firestore, "products", item.id),
    );
    const snapshots: DocumentSnapshot<DocumentData>[] = [];
    for (const productRef of productRefs)
      snapshots.push(await transaction.get(productRef));
    snapshots.forEach((snapshot, index) => {
      if (!snapshot.exists() || snapshot.data().shopId !== record.shop_id) {
        throw new Error(
          `Cloud product ${receivedProducts[index].id} is not available for receipt.`,
        );
      }
    });
    receivedProducts.forEach((product, index) => {
      const quantityDelta = movements
        .filter((movement) => movement.productId === product.id)
        .reduce((sum, movement) => sum + movement.quantityDelta, 0);
      transaction.update(productRefs[index], {
        quantity: increment(quantityDelta),
        purchasePrice: product.purchasePrice,
        updatedAt: serverTimestamp(),
        syncMetadata: { source: "sqlite", syncedAt: serverTimestamp() },
      });
    });
    for (const movement of movements) {
      transaction.set(doc(firestore, "stock_movements", movement.id), {
        id: movement.id,
        shopId: record.shop_id,
        productId: movement.productId,
        movementType: movement.movementType,
        quantityDelta: movement.quantityDelta,
        referenceType: "purchase",
        referenceId: purchase.id,
        createdAt: movement.createdAt,
        updatedAt: serverTimestamp(),
        syncMetadata: { source: "sqlite", syncedAt: serverTimestamp() },
      });
    }
    transaction.set(
      purchaseRef,
      {
        id: purchase.id,
        shopId: record.shop_id,
        invoiceNumber: purchase.invoiceNumber,
        supplierId: purchase.supplierId,
        status: "received",
        subtotal: purchase.subtotal,
        purchasedAt: purchase.purchasedAt,
        receivedAt: purchase.receivedAt,
        items: purchase.items,
        updatedAt: serverTimestamp(),
        syncMetadata: { source: "sqlite", syncedAt: serverTimestamp() },
      },
      { merge: true },
    );
  });
}

async function syncSale(record: SyncQueueRecord): Promise<void> {
  const payload = JSON.parse(record.payload_json) as SaleSyncPayload;
  const sale = payload.sale;
  await runTransaction(firestore, async (transaction) => {
    const saleRef = doc(firestore, "sales", sale.id);
    const existing = await transaction.get(saleRef);
    if (existing.exists()) return;

    const productRefs = sale.items.map((item) =>
      doc(firestore, "products", item.productId),
    );
    const productSnapshots: DocumentSnapshot<DocumentData>[] = [];
    for (const productRef of productRefs) {
      productSnapshots.push(await transaction.get(productRef));
    }
    sale.items.forEach((item, index) => {
      const productSnapshot = productSnapshots[index];
      if (!productSnapshot.exists()) {
        throw new Error(`Cloud product ${item.sku} is not synced yet.`);
      }
      const data = productSnapshot.data();
      if (
        data.shopId !== record.shop_id ||
        Number(data.quantity ?? 0) < item.quantity
      ) {
        throw new Error(`Cloud stock check failed for ${item.sku}.`);
      }
    });

    transaction.set(saleRef, {
      id: sale.id,
      shopId: record.shop_id,
      invoiceNumber: sale.invoiceNumber,
      customerId: sale.customerId,
      subtotal: sale.subtotal,
      discount: sale.discount,
      total: sale.total,
      paymentMethod: sale.paymentMethod,
      soldAt: sale.soldAt,
      items: sale.items,
      createdAt: sale.soldAt,
      updatedAt: serverTimestamp(),
      syncMetadata: { source: "sqlite", syncedAt: serverTimestamp() },
    });

    sale.items.forEach((item, index) => {
      transaction.update(productRefs[index], {
        quantity: increment(-item.quantity),
        updatedAt: serverTimestamp(),
        syncMetadata: { source: "sqlite", syncedAt: serverTimestamp() },
      });
    });
    for (const movement of payload.movements) {
      transaction.set(doc(firestore, "stock_movements", movement.id), {
        id: movement.id,
        shopId: record.shop_id,
        productId: movement.productId,
        movementType: movement.movementType,
        quantityDelta: movement.quantityDelta,
        referenceType: movement.referenceType,
        referenceId: movement.referenceId,
        createdAt: movement.createdAt,
        updatedAt: serverTimestamp(),
        syncMetadata: { source: "sqlite", syncedAt: serverTimestamp() },
      });
    }
  });
}

async function syncRecord(record: SyncQueueRecord): Promise<void> {
  if (record.entity_type === "categories" && record.operation === "upsert") {
    await syncCategory(record);
    return;
  }
  if (
    record.entity_type === "products" &&
    ["create", "upsert", "archive"].includes(record.operation)
  ) {
    await syncProduct(record);
    return;
  }
  if (record.entity_type === "sales" && record.operation === "complete") {
    await syncSale(record);
    return;
  }
  if (record.entity_type === "purchases" && record.operation === "create") {
    await syncPurchaseCreate(record);
    return;
  }
  if (record.entity_type === "purchases" && record.operation === "receive") {
    await syncPurchaseReceipt(record);
    return;
  }
  if (
    [
      "customers",
      "suppliers",
      "expenses",
      "owner_profiles",
      "receipt_settings",
    ].includes(record.entity_type) &&
    ["upsert", "archive"].includes(record.operation)
  ) {
    await syncSimpleEntity(record);
    return;
  }
  if (
    record.entity_type === "stock_movements" &&
    ["create", "adjust"].includes(record.operation)
  ) {
    await syncStockMovement(record);
    return;
  }
  throw new Error(
    `Unsupported sync operation: ${record.entity_type}/${record.operation}`,
  );
}

async function refreshPendingCount(shopId: string): Promise<void> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM sync_queue WHERE shop_id = ?",
    shopId,
  );
  useSyncStore.getState().setStatus({ pendingCount: row?.count ?? 0 });
}

async function scheduleNextRetry(shopId: string): Promise<void> {
  try {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ next_attempt_at: string | null }>(
      `SELECT MIN(next_attempt_at) AS next_attempt_at FROM sync_queue
       WHERE shop_id = ? AND status = 'failed' AND next_attempt_at IS NOT NULL`,
      shopId,
    );
    if (!row?.next_attempt_at) return;
    if (retryTimer) clearTimeout(retryTimer);
    const delay = Math.max(1000, Date.parse(row.next_attempt_at) - Date.now());
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      void syncPendingRecords(shopId).catch((error: unknown) => {
        useSyncStore.getState().setStatus({
          lastError:
            error instanceof Error ? error.message : "Unable to retry sync.",
        });
      });
    }, delay);
  } catch {
    useSyncStore
      .getState()
      .setStatus({ lastError: "Unable to schedule sync retry." });
  }
}

async function performSync(shopId: string): Promise<void> {
  const network = await Network.getNetworkStateAsync();
  const isOnline =
    network.isConnected === true && network.isInternetReachable !== false;
  useSyncStore.getState().setStatus({ isOnline });
  if (!isOnline) {
    await refreshPendingCount(shopId);
    return;
  }

  const db = await getDatabase();
  useSyncStore.getState().setStatus({ isSyncing: true, lastError: null });
  try {
    await recoverInterruptedSyncs(db);
    while (true) {
      const records = await listDueSyncRecords(
        db,
        shopId,
        new Date().toISOString(),
      );
      if (!records.length) break;
      for (const record of records) {
        await markSyncProcessing(db, record.id, new Date().toISOString());
        try {
          await syncRecord(record);
          await markSyncSucceeded(db, record, new Date().toISOString());
          useSyncStore
            .getState()
            .setStatus({ lastSyncedAt: new Date().toISOString() });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Cloud sync failed.";
          await markSyncFailed(db, record, message, new Date().toISOString());
          useSyncStore.getState().setStatus({ lastError: message });
        }
      }
      await refreshPendingCount(shopId);
    }
  } finally {
    useSyncStore.getState().setStatus({ isSyncing: false });
    await refreshPendingCount(shopId);
    await scheduleNextRetry(shopId);
  }
}

export function syncPendingRecords(shopId: string): Promise<void> {
  if (activeSync) return activeSync;
  const task = performSync(shopId).finally(() => {
    if (activeSync === task) activeSync = null;
  });
  activeSync = task;
  return task;
}

export function startSyncService(shopId: string): () => void {
  let disposed = false;
  const updateOnlineState = async () => {
    try {
      const network = await Network.getNetworkStateAsync();
      const isOnline =
        network.isConnected === true && network.isInternetReachable !== false;
      useSyncStore.getState().setStatus({ isOnline });
      await refreshPendingCount(shopId);
      if (isOnline && !disposed) void syncPendingRecords(shopId);
    } catch (error) {
      useSyncStore.getState().setStatus({
        isOnline: false,
        lastError:
          error instanceof Error
            ? error.message
            : "Unable to check network status.",
      });
    }
  };

  void updateOnlineState();
  const subscription = Network.addNetworkStateListener((state) => {
    const isOnline =
      state.isConnected === true && state.isInternetReachable !== false;
    useSyncStore.getState().setStatus({ isOnline });
    void refreshPendingCount(shopId).catch(() => undefined);
    if (isOnline && !disposed) {
      void syncPendingRecords(shopId).catch(() => undefined);
    }
  });
  return () => {
    disposed = true;
    subscription.remove();
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = undefined;
    }
  };
}
