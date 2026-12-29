import type { SaleReceipt } from "@/types/domain";

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const money = (amount: number, currency: string) => {
  try {
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
};

export function receiptToHtml(receipt: SaleReceipt): string {
  const context = receipt.receiptContext;
  const currency = context?.currency ?? "PKR";
  const logo = context?.logoUri
    ? `<img class="logo" src="${escapeHtml(context.logoUri)}" />`
    : "";
  const items = receipt.items
    .map(
      (item) => `
    <tr><td><strong>${escapeHtml(item.productName)}</strong>${context?.showSku ? `<small>${escapeHtml(item.sku)}</small>` : ""}<small>${money(item.unitPrice, currency)} each</small></td><td class="center">${item.quantity}</td><td class="right">${money(item.lineTotal, currency)}</td></tr>
  `,
    )
    .join("");
  const customer =
    context?.showCustomer && context.customerName
      ? `<div class="row"><span>Customer</span><strong>${escapeHtml(context.customerName)}</strong></div>${context.customerPhone ? `<div class="row"><span>Phone</span><strong>${escapeHtml(context.customerPhone)}</strong></div>` : ""}`
      : "";
  return `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><style>
    @page{size:80mm auto;margin:3mm}*{box-sizing:border-box}body{width:74mm;margin:0 auto;color:#0f172a;font:12px Arial,sans-serif}.logo{display:block;width:18mm;height:18mm;object-fit:contain;margin:0 auto 3mm}.center{text-align:center}.right{text-align:right}.brand{text-align:center;font-size:18px;font-weight:700;margin:0 0 2mm}.muted{text-align:center;color:#475569;font-size:10px;margin:1mm 0}.line{border-top:1px dashed #64748b;margin:3mm 0}.row{display:flex;justify-content:space-between;gap:4mm;margin:1.2mm 0}.row span{color:#475569}.row strong{text-align:right}.items{width:100%;border-collapse:collapse}.items th{text-align:left;font-size:9px;padding:1mm 0;border-bottom:1px solid #94a3b8}.items th:nth-child(2){text-align:center}.items th:last-child{text-align:right}.items td{vertical-align:top;padding:1.5mm 0}.items td small{display:block;color:#475569;font-size:9px;margin-top:.5mm}.totals .strong{font-size:14px;font-weight:bold;margin-top:2mm}.thanks{text-align:center;font-weight:bold;margin-top:4mm}.footer{text-align:center;color:#475569;font-size:9px;white-space:pre-wrap}
    </style></head><body>${logo}${context?.header ? `<div class="muted">${escapeHtml(context.header)}</div>` : ""}<h1 class="brand">${escapeHtml(context?.shopName || "Shop details unavailable")}</h1>${context?.ownerName ? `<div class="muted">${escapeHtml(context.ownerName)}</div>` : ""}${context?.contactPhone ? `<div class="muted">${escapeHtml(context.contactPhone)}</div>` : ""}${context?.shopAddress ? `<div class="muted">${escapeHtml(context.shopAddress)}</div>` : ""}<div class="line"></div><div class="row"><span>Invoice</span><strong>${escapeHtml(receipt.invoiceNumber)}</strong></div><div class="row"><span>Date</span><strong>${escapeHtml(new Date(receipt.soldAt).toLocaleString())}</strong></div>${customer}<div class="line"></div><table class="items"><thead><tr><th>Item</th><th>Qty</th><th class="right">Total</th></tr></thead><tbody>${items}</tbody></table><div class="line"></div><div class="totals"><div class="row"><span>Subtotal</span><strong>${money(receipt.subtotal, currency)}</strong></div>${context?.showDiscount && receipt.discount > 0 ? `<div class="row"><span>Discount</span><strong>-${money(receipt.discount, currency)}</strong></div>` : ""}<div class="row strong"><span>Total</span><strong>${money(receipt.total, currency)}</strong></div>${context?.showPaymentMethod ? `<div class="row"><span>Payment</span><strong>${escapeHtml(receipt.paymentMethod.replaceAll("_", " ").toUpperCase())}</strong></div>` : ""}<div class="row"><span>Amount paid</span><strong>${money(receipt.amountPaid, currency)}</strong></div>${receipt.balanceDue > 0 ? `<div class="row"><span>Balance due</span><strong>${money(receipt.balanceDue, currency)}</strong></div>` : ""}${receipt.changeDue > 0 ? `<div class="row"><span>Change</span><strong>${money(receipt.changeDue, currency)}</strong></div>` : ""}</div><div class="line"></div><div class="thanks">${escapeHtml(context?.thankYou || "Thank you for shopping with us!")}</div>${context?.footer ? `<div class="footer">${escapeHtml(context.footer)}</div>` : ""}</body></html>`;
}
