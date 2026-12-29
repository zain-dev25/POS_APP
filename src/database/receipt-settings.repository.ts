import { randomUUID } from "expo-crypto";
import { getDatabase } from "./database";
import { enqueueSync } from "./sync-queue.repository";
import type { ReceiptSettings, ReceiptSettingsInput } from "@/types/domain";

type ReceiptSettingsRow = {
  id: string;
  shop_id: string;
  header: string;
  contact_phone: string | null;
  shop_address: string | null;
  logo_uri: string | null;
  footer: string;
  thank_you: string;
  show_customer: number;
  show_sku: number;
  show_discount: number;
  show_payment_method: number;
  currency: string;
  invoice_prefix: string;
  next_invoice_number: number;
  created_at: string;
  updated_at: string;
};

export function mapReceiptSettings(row: ReceiptSettingsRow): ReceiptSettings {
  return {
    id: row.id,
    shopId: row.shop_id,
    header: row.header,
    contactPhone: row.contact_phone,
    shopAddress: row.shop_address,
    logoUri: row.logo_uri,
    footer: row.footer,
    thankYou: row.thank_you,
    showCustomer: row.show_customer === 1,
    showSku: row.show_sku === 1,
    showDiscount: row.show_discount === 1,
    showPaymentMethod: row.show_payment_method === 1,
    currency: row.currency,
    invoicePrefix: row.invoice_prefix,
    nextInvoiceNumber: row.next_invoice_number,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getReceiptSettings(
  shopId: string,
): Promise<ReceiptSettings> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ReceiptSettingsRow>(
    "SELECT * FROM receipt_settings WHERE shop_id = ?",
    shopId,
  );
  if (!row)
    throw new Error("Receipt settings are not initialized for this shop.");
  return mapReceiptSettings(row);
}

export async function updateReceiptSettings(
  shopId: string,
  input: ReceiptSettingsInput,
): Promise<ReceiptSettings> {
  const header = input.header.trim();
  const footer = input.footer.trim();
  const thankYou = input.thankYou.trim();
  const currency = input.currency.trim().toUpperCase();
  const invoicePrefix = input.invoicePrefix.trim().replace(/[^A-Z0-9-]/gi, "");
  if (header.length > 120 || footer.length > 300 || thankYou.length > 160) {
    throw new Error("Receipt text is longer than the allowed limit.");
  }
  if (!/^[A-Z]{3}$/.test(currency))
    throw new Error("Currency must be a three-letter code, such as PKR.");
  if (!invoicePrefix || invoicePrefix.length > 12)
    throw new Error(
      "Invoice prefix must be 1–12 letters, numbers, or hyphens.",
    );
  if (
    input.contactPhone &&
    !/^[+\d\s().-]{7,24}$/.test(input.contactPhone.trim())
  ) {
    throw new Error("Enter a valid receipt contact number.");
  }
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE receipt_settings SET header = ?, contact_phone = ?, shop_address = ?,
       logo_uri = ?, footer = ?, thank_you = ?, show_customer = ?, show_sku = ?,
       show_discount = ?, show_payment_method = ?, currency = ?, invoice_prefix = ?,
       sync_status = 'pending', updated_at = ? WHERE shop_id = ?`,
      header,
      input.contactPhone?.trim() || null,
      input.shopAddress?.trim() || null,
      input.logoUri?.trim() || null,
      footer,
      thankYou,
      input.showCustomer ? 1 : 0,
      input.showSku ? 1 : 0,
      input.showDiscount ? 1 : 0,
      input.showPaymentMethod ? 1 : 0,
      currency,
      invoicePrefix,
      now,
      shopId,
    );
    const updated = await db.getFirstAsync<ReceiptSettingsRow>(
      "SELECT * FROM receipt_settings WHERE shop_id = ?",
      shopId,
    );
    if (!updated)
      throw new Error("Receipt settings are not initialized for this shop.");
    const settings = mapReceiptSettings(updated);
    await enqueueSync(
      db,
      {
        id: randomUUID(),
        shop_id: shopId,
        entity_type: "receipt_settings",
        entity_id: settings.id,
        operation: "upsert",
        payload_json: JSON.stringify(settings),
      },
      now,
    );
  });
  return getReceiptSettings(shopId);
}
