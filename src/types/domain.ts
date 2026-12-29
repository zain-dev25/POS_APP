export type PaymentMethod = "cash" | "card" | "bank_transfer" | "other";
export type StockProductType = "book" | "stationery";
export type ProductDetails = Record<string, string | number | null>;

export type Product = {
  id: string;
  shopId: string;
  sku: string;
  barcode: string | null;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  productType: StockProductType;
  brand: string | null;
  unit: string;
  discount: number;
  details: ProductDetails | null;
  purchasePrice: number;
  sellingPrice: number;
  quantity: number;
  lowStockThreshold: number;
  imageUri: string | null;
  archivedAt: string | null;
  syncStatus: "pending" | "synced";
  createdAt: string;
  updatedAt: string;
};

export type ProductInput = {
  sku: string;
  barcode?: string | null;
  name: string;
  categoryId?: string | null;
  productType?: StockProductType;
  brand?: string | null;
  unit?: string;
  discount?: number;
  details?: ProductDetails | null;
  purchasePrice: number;
  sellingPrice: number;
  quantity: number;
  lowStockThreshold: number;
  imageUri?: string | null;
};

export type ProductUpdateInput = Omit<ProductInput, "quantity">;

export type SaleInput = {
  idempotencyKey?: string;
  customerId?: string | null;
  amountPaid?: number;
  discount: number;
  paymentMethod: PaymentMethod;
  items: { productId: string; quantity: number }[];
};

export type SaleReceipt = {
  id: string;
  invoiceNumber: string;
  shopId: string;
  customerId: string | null;
  receiptContext: ReceiptContext | null;
  subtotal: number;
  discount: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
  changeDue: number;
  paymentMethod: PaymentMethod;
  soldAt: string;
  items: {
    productId: string;
    productName: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    unitCost: number;
    lineTotal: number;
  }[];
};

export type OwnerProfile = {
  id: string;
  shopId: string;
  ownerName: string;
  email: string;
  phone: string | null;
  shopName: string;
  shopAddress: string | null;
  shopDescription: string | null;
  logoUri: string | null;
  syncStatus: "pending" | "synced";
  createdAt: string;
  updatedAt: string;
};

export type OwnerProfileInput = Pick<
  OwnerProfile,
  | "ownerName"
  | "email"
  | "phone"
  | "shopName"
  | "shopAddress"
  | "shopDescription"
  | "logoUri"
>;

export type ReceiptSettings = {
  id: string;
  shopId: string;
  header: string;
  contactPhone: string | null;
  shopAddress: string | null;
  logoUri: string | null;
  footer: string;
  thankYou: string;
  showCustomer: boolean;
  showSku: boolean;
  showDiscount: boolean;
  showPaymentMethod: boolean;
  currency: string;
  invoicePrefix: string;
  nextInvoiceNumber: number;
  createdAt: string;
  updatedAt: string;
};

export type ReceiptSettingsInput = Omit<
  ReceiptSettings,
  "id" | "shopId" | "nextInvoiceNumber" | "createdAt" | "updatedAt"
>;

export type ReceiptContext = {
  shopName: string;
  ownerName: string;
  contactPhone: string | null;
  shopAddress: string | null;
  logoUri: string | null;
  header: string;
  footer: string;
  thankYou: string;
  showCustomer: boolean;
  showSku: boolean;
  showDiscount: boolean;
  showPaymentMethod: boolean;
  currency: string;
  customerName?: string | null;
  customerPhone?: string | null;
};

export type PurchaseInput = {
  supplierId?: string | null;
  notes?: string | null;
  items: { productId: string; quantity: number; unitCost: number }[];
};

export type PurchaseReceipt = {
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

export type ContactInput = {
  name: string;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  address?: string | null;
};

export type Contact = ContactInput & {
  id: string;
  shopId: string;
  createdAt: string;
  updatedAt: string;
};

export type ExpenseInput = {
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
};

export type Expense = ExpenseInput & {
  id: string;
  shopId: string;
  syncStatus: "pending" | "synced";
  createdAt: string;
  updatedAt: string;
};

export type SyncQueueRecord = {
  id: string;
  shop_id: string;
  entity_type: string;
  entity_id: string;
  operation: string;
  payload_json: string;
  status: "pending" | "processing" | "failed";
  retry_count: number;
  next_attempt_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};
