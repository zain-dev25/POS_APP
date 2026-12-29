import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "@/theme";
import type { SaleReceipt } from "@/types/domain";

export function formatReceiptAmount(amount: number, currency: string): string {
  try {
    const formatted = new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
    return currency === "PKR" ? formatted.replace("PKR", "PKR") : formatted;
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function ReceiptPaper({ receipt }: { receipt: SaleReceipt }) {
  const context = receipt.receiptContext;
  const currency = context?.currency ?? "PKR";
  return (
    <View collapsable={false} style={styles.paper}>
      {context?.logoUri ? (
        <Image
          contentFit="contain"
          source={{ uri: context.logoUri }}
          style={styles.logo}
        />
      ) : null}
      {context?.header ? (
        <Text style={styles.header}>{context.header}</Text>
      ) : null}
      <Text style={styles.shopName}>
        {context?.shopName || "Shop details unavailable"}
      </Text>
      {context?.ownerName ? (
        <Text style={styles.muted}>{context.ownerName}</Text>
      ) : null}
      {context?.contactPhone ? (
        <Text style={styles.muted}>{context.contactPhone}</Text>
      ) : null}
      {context?.shopAddress ? (
        <Text style={styles.address}>{context.shopAddress}</Text>
      ) : null}
      <View style={styles.separator} />
      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>Invoice</Text>
        <Text style={styles.metaValue}>{receipt.invoiceNumber}</Text>
      </View>
      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>Date</Text>
        <Text style={styles.metaValue}>
          {new Date(receipt.soldAt).toLocaleString()}
        </Text>
      </View>
      {context?.showCustomer && context.customerName ? (
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Customer</Text>
          <Text style={styles.metaValue}>{context.customerName}</Text>
        </View>
      ) : null}
      {context?.showCustomer && context.customerPhone ? (
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Phone</Text>
          <Text style={styles.metaValue}>{context.customerPhone}</Text>
        </View>
      ) : null}
      <View style={styles.separator} />
      <View style={styles.tableHeader}>
        <Text style={[styles.itemName, styles.tableLabel]}>ITEM</Text>
        <Text style={styles.qtyLabel}>QTY</Text>
        <Text style={styles.lineTotal}>TOTAL</Text>
      </View>
      {receipt.items.map((item, index) => (
        <View key={`${item.productId}-${index}`} style={styles.itemRow}>
          <View style={styles.itemInfo}>
            <Text style={styles.itemName}>{item.productName}</Text>
            {context?.showSku ? (
              <Text style={styles.sku}>{item.sku}</Text>
            ) : null}
            <Text style={styles.unitPrice}>
              {formatReceiptAmount(item.unitPrice, currency)} each
            </Text>
          </View>
          <Text style={styles.qtyLabel}>{item.quantity}</Text>
          <Text style={styles.lineTotal}>
            {formatReceiptAmount(item.lineTotal, currency)}
          </Text>
        </View>
      ))}
      <View style={styles.separator} />
      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Subtotal</Text>
        <Text style={styles.totalValue}>
          {formatReceiptAmount(receipt.subtotal, currency)}
        </Text>
      </View>
      {context?.showDiscount && receipt.discount > 0 ? (
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Discount</Text>
          <Text style={styles.totalValue}>
            -{formatReceiptAmount(receipt.discount, currency)}
          </Text>
        </View>
      ) : null}
      <View style={styles.grandRow}>
        <Text style={styles.grandLabel}>TOTAL</Text>
        <Text style={styles.grandValue}>
          {formatReceiptAmount(receipt.total, currency)}
        </Text>
      </View>
      {context?.showPaymentMethod ? (
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Payment</Text>
          <Text style={styles.totalValue}>
            {receipt.paymentMethod.replaceAll("_", " ").toUpperCase()}
          </Text>
        </View>
      ) : null}
      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Amount paid</Text>
        <Text style={styles.totalValue}>
          {formatReceiptAmount(receipt.amountPaid, currency)}
        </Text>
      </View>
      {receipt.balanceDue > 0 ? (
        <View style={styles.totalRow}>
          <Text style={styles.balanceLabel}>Balance due</Text>
          <Text style={styles.balanceValue}>
            {formatReceiptAmount(receipt.balanceDue, currency)}
          </Text>
        </View>
      ) : null}
      {receipt.changeDue > 0 ? (
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Change</Text>
          <Text style={styles.totalValue}>
            {formatReceiptAmount(receipt.changeDue, currency)}
          </Text>
        </View>
      ) : null}
      <View style={styles.separator} />
      <Text style={styles.thankYou}>
        {context?.thankYou || "Thank you for shopping with us!"}
      </Text>
      {context?.footer ? (
        <Text style={styles.footer}>{context.footer}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: {
    width: "100%",
    maxWidth: 340,
    alignSelf: "center",
    padding: 20,
    backgroundColor: "#FFFFFF",
    gap: 7,
  },
  logo: { width: 74, height: 74, alignSelf: "center", marginBottom: 4 },
  header: {
    color: colors.textSecondary,
    fontSize: typography.size.xs,
    fontWeight: "600",
    textAlign: "center",
  },
  shopName: {
    color: colors.text,
    fontSize: typography.size.lg,
    fontWeight: "800",
    textAlign: "center",
  },
  muted: {
    color: colors.textSecondary,
    fontSize: typography.size.xs,
    textAlign: "center",
  },
  address: {
    color: colors.textSecondary,
    fontSize: typography.size.xs,
    lineHeight: 16,
    textAlign: "center",
  },
  separator: {
    height: 1,
    marginVertical: spacing.sm,
    backgroundColor: "#CBD5E1",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  metaLabel: { color: colors.textMuted, fontSize: typography.size.xs },
  metaValue: {
    flexShrink: 1,
    color: colors.text,
    fontSize: typography.size.xs,
    fontWeight: "600",
    textAlign: "right",
  },
  tableHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  tableLabel: { fontWeight: "700" },
  itemRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  itemInfo: { flex: 1, minWidth: 0, gap: 2 },
  itemName: {
    flex: 1,
    color: colors.text,
    fontSize: typography.size.xs,
    fontWeight: "600",
  },
  sku: { color: colors.textMuted, fontSize: 10 },
  unitPrice: { color: colors.textSecondary, fontSize: 10 },
  qtyLabel: {
    width: 32,
    color: colors.text,
    fontSize: typography.size.xs,
    textAlign: "center",
  },
  lineTotal: {
    width: 84,
    color: colors.text,
    fontSize: typography.size.xs,
    fontWeight: "600",
    textAlign: "right",
  },
  totalRow: {
    minHeight: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  totalLabel: { color: colors.textSecondary, fontSize: typography.size.xs },
  totalValue: {
    color: colors.text,
    fontSize: typography.size.xs,
    fontWeight: "600",
  },
  grandRow: {
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  grandLabel: {
    color: colors.text,
    fontSize: typography.size.md,
    fontWeight: "800",
  },
  grandValue: {
    color: colors.text,
    fontSize: typography.size.md,
    fontWeight: "800",
  },
  balanceLabel: {
    color: colors.danger,
    fontSize: typography.size.xs,
    fontWeight: "700",
  },
  balanceValue: {
    color: colors.danger,
    fontSize: typography.size.xs,
    fontWeight: "700",
  },
  thankYou: {
    marginTop: spacing.sm,
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "700",
    textAlign: "center",
  },
  footer: {
    color: colors.textSecondary,
    fontSize: 10,
    lineHeight: 14,
    textAlign: "center",
  },
});
