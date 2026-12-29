import { AppHeader } from "@/components";
import { formatRupees } from "@/utils/format";
import { router } from "expo-router";
import { colors, radius, spacing, typography } from "@/theme";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthStore } from "@/store/auth.store";
import { useSalesStore } from "@/store/sales.store";

const filters = ["All", "Cash", "Card", "Bank transfer", "Other"] as const;

export function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const { receipts, isLoading, error, load } = useSalesStore();
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  useEffect(() => {
    if (user) void load(user.uid);
  }, [load, user]);
  const transactions = receipts.filter(
    (transaction) =>
      filter === "All" ||
      transaction.paymentMethod === filter.toLowerCase().replace(" ", "_"),
  );
  const total = transactions.reduce(
    (sum, transaction) => sum + transaction.total,
    0,
  );

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, spacing.lg) },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <AppHeader title="History" subtitle="Review today’s transactions" />
      <View style={styles.summary}>
        <View>
          <Text style={styles.summaryLabel}>
            Showing {transactions.length} sales
          </Text>
          <Text style={styles.summaryValue}>{formatRupees(total)}</Text>
        </View>
        <View style={styles.summaryIcon}>
          <SymbolView
            name={{
              ios: "chart.bar.fill",
              android: "bar_chart",
              web: "bar_chart",
            }}
            size={20}
            tintColor={colors.primary}
          />
        </View>
      </View>
      <View style={styles.filters}>
        {filters.map((item) => {
          const selected = filter === item;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setFilter(item)}
              style={[
                styles.filterChip,
                selected ? styles.filterSelected : null,
              ]}
            >
              <Text
                style={[
                  styles.filterLabel,
                  selected ? styles.filterLabelSelected : null,
                ]}
              >
                {item}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.sectionTitle}>Today</Text>
      <View style={styles.list}>
        {transactions.map((transaction, index) => (
          <Pressable
            key={transaction.id}
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: "/receipt/[saleId]",
                params: { saleId: transaction.id },
              })
            }
            style={[
              styles.row,
              index < transactions.length - 1 ? styles.rowBorder : null,
            ]}
          >
            <View
              style={[
                styles.receiptIcon,
                transaction.paymentMethod === "card"
                  ? styles.cardReceipt
                  : null,
              ]}
            >
              <SymbolView
                name={{
                  ios: "receipt",
                  android: "receipt_long",
                  web: "receipt_long",
                }}
                size={18}
                tintColor={
                  transaction.paymentMethod === "card"
                    ? colors.info
                    : colors.primary
                }
              />
            </View>
            <View style={styles.copy}>
              <Text numberOfLines={1} style={styles.customer}>
                {transaction.items.length} item
                {transaction.items.length === 1 ? "" : "s"}
              </Text>
              <Text numberOfLines={1} style={styles.meta}>
                #{transaction.invoiceNumber} ·{" "}
                {new Date(transaction.soldAt).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </Text>
            </View>
            <View style={styles.amountBlock}>
              <Text style={styles.amount}>
                {formatRupees(transaction.total)}
              </Text>
              <Text style={styles.method}>
                {transaction.paymentMethod.replace("_", " ")}
              </Text>
            </View>
            <SymbolView
              name={{
                ios: "chevron.right",
                android: "chevron_right",
                web: "chevron_right",
              }}
              size={15}
              tintColor={colors.textMuted}
            />
          </Pressable>
        ))}
        {!transactions.length ? (
          <Text style={styles.noSales}>
            {isLoading
              ? "Loading local sales…"
              : (error ??
                (receipts.length
                  ? "No sales match this payment filter."
                  : "No local sales recorded yet."))}
          </Text>
        ) : null}
      </View>
      <Text style={styles.sampleLabel}>LOCAL SALES HISTORY</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  summary: {
    minHeight: 104,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  summaryLabel: { color: colors.textMuted, fontSize: typography.size.xs },
  summaryValue: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: typography.size.xl,
    fontWeight: "700",
  },
  summaryIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: "#EFF6FF",
  },
  filters: { flexDirection: "row", gap: spacing.sm },
  filterChip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  filterSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  filterLabel: {
    color: colors.textSecondary,
    fontSize: typography.size.xs,
    fontWeight: "600",
  },
  filterLabelSelected: { color: colors.surface },
  sectionTitle: {
    color: colors.text,
    fontSize: typography.size.md,
    fontWeight: "700",
  },
  list: {
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  row: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  receiptIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: "#EFF6FF",
  },
  cardReceipt: { backgroundColor: colors.infoSurface },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  customer: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  meta: { color: colors.textMuted, fontSize: typography.size.xs },
  amountBlock: { alignItems: "flex-end", gap: 4 },
  amount: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "700",
  },
  method: { color: colors.textMuted, fontSize: typography.size.xs },
  noSales: {
    padding: spacing.lg,
    color: colors.textSecondary,
    fontSize: typography.size.sm,
    textAlign: "center",
  },
  sampleLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    textAlign: "center",
  },
});
