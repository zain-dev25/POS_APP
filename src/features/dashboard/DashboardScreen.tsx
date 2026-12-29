import { colors, radius, spacing, typography } from "@/theme";
import { loadDashboardData, type DashboardData } from "./dashboard-data";
import { SymbolView } from "expo-symbols";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from "react-native";
import { useEffect, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSyncStore } from "@/store/sync.store";

type DashboardScreenProps = {
  shopId: string;
  shopName: string;
  onNewSale: () => void;
  onOpenProducts: () => void;
  onOpenHistory: () => void;
};

function greetingForTime(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function SectionHeading({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeading}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {action && onAction ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={onAction}
          style={styles.textAction}
        >
          <Text style={styles.textActionLabel}>{action}</Text>
          <SymbolView
            name={{
              ios: "arrow.right",
              android: "arrow_forward",
              web: "arrow_forward",
            }}
            size={16}
            tintColor={colors.primary}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

function MetricCard({
  label,
  value,
  icon,
  detail,
  tone = "blue",
}: {
  label: string;
  value: string;
  icon: "payments" | "receipt" | "products";
  detail: string;
  tone?: "blue" | "green" | "amber";
}) {
  const iconNames = {
    payments: { ios: "banknote.fill", android: "payments", web: "payments" },
    receipt: {
      ios: "receipt.fill",
      android: "receipt_long",
      web: "receipt_long",
    },
    products: {
      ios: "shippingbox.fill",
      android: "inventory_2",
      web: "inventory_2",
    },
  } as const;
  const toneStyles =
    tone === "green"
      ? styles.green
      : tone === "amber"
        ? styles.amber
        : styles.blue;
  const iconTint =
    tone === "green"
      ? colors.success
      : tone === "amber"
        ? colors.warning
        : colors.primary;

  return (
    <View style={styles.metricCard}>
      <View style={styles.metricTop}>
        <View style={[styles.metricIcon, toneStyles]}>
          <SymbolView name={iconNames[icon]} size={18} tintColor={iconTint} />
        </View>
        <Text style={styles.metricLabel}>{label}</Text>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={styles.metricValue}>
        {value}
      </Text>
      <Text style={styles.metricDetail}>{detail}</Text>
    </View>
  );
}

export function DashboardScreen({
  shopId,
  shopName,
  onNewSale,
  onOpenProducts,
  onOpenHistory,
}: DashboardScreenProps) {
  const insets = useSafeAreaInsets();
  const isOnline = useSyncStore((state) => state.isOnline);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const greeting = greetingForTime(new Date().getHours());
  const dateLabel = new Intl.DateTimeFormat("en", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  useEffect(() => {
    let active = true;
    void loadDashboardData(shopId)
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch((error: unknown) => {
        if (active)
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load dashboard data.",
          );
      });
    return () => {
      active = false;
    };
  }, [shopId]);

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, spacing.md) },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topBar}>
        <View style={styles.brandMark}>
          <SymbolView
            name={{
              ios: "pencil.tip.crop.circle.fill",
              android: "edit",
              web: "edit",
            }}
            size={22}
            tintColor={colors.surface}
          />
        </View>
        <View style={styles.shopCopy}>
          <Text numberOfLines={1} style={styles.shopName}>
            {shopName}
          </Text>
          <Text numberOfLines={1} style={styles.shopLocation}>
            {isOnline ? "Cloud connected" : "Local data available"}
          </Text>
        </View>
        <View style={styles.status}>
          <View
            style={[styles.statusDot, !isOnline ? styles.statusOffline : null]}
          />
          <Text style={styles.statusLabel}>
            {isOnline ? "Online" : "Offline"}
          </Text>
        </View>
        <Pressable
          accessibilityLabel="Notifications"
          accessibilityRole="button"
          hitSlop={8}
          onPress={() =>
            Alert.alert(
              "Notifications",
              "There are no new shop alerts in this preview.",
            )
          }
          style={styles.notificationButton}
        >
          <SymbolView
            name={{
              ios: "bell",
              android: "notifications",
              web: "notifications",
            }}
            size={20}
            tintColor={colors.text}
          />
          <View style={styles.notificationDot} />
        </Pressable>
      </View>

      <View style={styles.greetingBlock}>
        <Text style={styles.dateLabel}>{dateLabel}</Text>
        <Text accessibilityRole="header" style={styles.greeting}>
          {greeting}, Zain
        </Text>
        <Text style={styles.greetingHint}>
          Here’s how your shop is doing today.
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={onNewSale}
        style={({ pressed }) => [
          styles.primaryAction,
          pressed ? styles.pressed : null,
        ]}
      >
        <View style={styles.primaryActionIcon}>
          <SymbolView
            name={{ ios: "plus", android: "add", web: "add" }}
            size={22}
            tintColor={colors.primary}
          />
        </View>
        <View style={styles.primaryActionCopy}>
          <Text style={styles.primaryActionTitle}>New sale</Text>
          <Text style={styles.primaryActionHint}>Add products to cart</Text>
        </View>
        <SymbolView
          name={{
            ios: "arrow.right",
            android: "arrow_forward",
            web: "arrow_forward",
          }}
          size={20}
          tintColor={colors.surface}
        />
      </Pressable>

      <View style={styles.metricsGrid}>
        <MetricCard
          detail={`${dashboard?.revenueChange ?? "0%"} vs last week`}
          icon="payments"
          label="Today's revenue"
          tone="green"
          value={dashboard?.revenue ?? "Rs 0"}
        />
        <MetricCard
          detail="Since opening"
          icon="receipt"
          label="Total orders"
          value={dashboard?.orderCount ?? "0"}
        />
        <MetricCard
          detail="Across all categories"
          icon="products"
          label="Total products"
          value={dashboard?.productCount ?? "0"}
        />
        <Pressable
          accessibilityRole="button"
          onPress={onOpenProducts}
          style={({ pressed }) => [
            styles.metricCard,
            pressed ? styles.pressed : null,
          ]}
        >
          <View style={styles.metricTop}>
            <View style={[styles.metricIcon, styles.amber]}>
              <SymbolView
                name={{
                  ios: "exclamationmark.triangle.fill",
                  android: "warning",
                  web: "warning",
                }}
                size={18}
                tintColor={colors.warning}
              />
            </View>
            <Text style={styles.metricLabel}>Low stock</Text>
            <SymbolView
              name={{
                ios: "arrow.up.right",
                android: "arrow_outward",
                web: "arrow_outward",
              }}
              size={14}
              tintColor={colors.textMuted}
            />
          </View>
          <Text style={styles.metricValue}>
            {String(dashboard?.lowStockCount ?? 0).padStart(2, "0")}
          </Text>
          <Text style={styles.metricDetail}>Items need restocking</Text>
        </Pressable>
      </View>

      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <View>
            <Text style={styles.cardEyebrow}>THIS WEEK</Text>
            <Text style={styles.chartTitle}>Sales overview</Text>
          </View>
          <View style={styles.chartChange}>
            <SymbolView
              name={{
                ios: "arrow.up.right",
                android: "trending_up",
                web: "trending_up",
              }}
              size={15}
              tintColor={colors.success}
            />
            <Text style={styles.chartChangeText}>
              {dashboard?.revenueChange ?? "0%"}
            </Text>
          </View>
        </View>
        <View accessibilityLabel="Weekly sales bar chart" style={styles.chart}>
          <View style={styles.axisLabels}>
            <Text style={styles.axisLabel}>Rs 50k</Text>
            <Text style={styles.axisLabel}>Rs 25k</Text>
            <Text style={styles.axisLabel}>Rs 0</Text>
          </View>
          <View style={styles.plot}>
            <View style={[styles.gridLine, styles.gridTop]} />
            <View style={[styles.gridLine, styles.gridMiddle]} />
            <View style={[styles.gridLine, styles.gridBottom]} />
            {(dashboard?.weeklySales ?? []).map((item) => (
              <View key={item.day} style={styles.barGroup}>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.bar,
                      item.current ? styles.barCurrent : null,
                      {
                        height: `${Math.max(3, (item.amount / Math.max(...(dashboard?.weeklySales.map((day) => day.amount) ?? [1]), 1)) * 100)}%`,
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.dayLabel,
                    item.current ? styles.dayCurrent : null,
                  ]}
                >
                  {item.day}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      <View style={styles.sectionGroup}>
        <SectionHeading
          title="Needs attention"
          action="All products"
          onAction={onOpenProducts}
        />
        <View style={styles.stockList}>
          {(dashboard?.lowStock ?? []).map((item, index) => (
            <Pressable
              key={item.sku}
              accessibilityRole="button"
              onPress={onOpenProducts}
              style={[
                styles.stockRow,
                index < (dashboard?.lowStock.length ?? 0) - 1
                  ? styles.stockRowBorder
                  : null,
              ]}
            >
              <View style={styles.stockIcon}>
                <SymbolView
                  name={{
                    ios: "shippingbox.fill",
                    android: "inventory_2",
                    web: "inventory_2",
                  }}
                  size={18}
                  tintColor={colors.textSecondary}
                />
              </View>
              <View style={styles.stockCopy}>
                <Text numberOfLines={1} style={styles.stockName}>
                  {item.name}
                </Text>
                <Text style={styles.stockDetail}>{item.detail}</Text>
              </View>
              <SymbolView
                name={{
                  ios: "chevron.right",
                  android: "chevron_right",
                  web: "chevron_right",
                }}
                size={16}
                tintColor={colors.textMuted}
              />
            </Pressable>
          ))}
          {!dashboard?.lowStock.length ? (
            <Text style={styles.emptyRow}>
              {loadError ?? "No low-stock products."}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.sectionGroup}>
        <SectionHeading
          title="Recent transactions"
          action="View history"
          onAction={onOpenHistory}
        />
        <View style={styles.transactionList}>
          {(dashboard?.transactions ?? []).map((transaction, index) => (
            <Pressable
              key={transaction.id}
              accessibilityRole="button"
              onPress={onOpenHistory}
              style={[
                styles.transactionRow,
                index < (dashboard?.transactions.length ?? 0) - 1
                  ? styles.transactionBorder
                  : null,
              ]}
            >
              <View style={styles.receiptIcon}>
                <SymbolView
                  name={{
                    ios: "receipt",
                    android: "receipt_long",
                    web: "receipt_long",
                  }}
                  size={18}
                  tintColor={colors.primary}
                />
              </View>
              <View style={styles.transactionCopy}>
                <Text numberOfLines={1} style={styles.transactionCustomer}>
                  {transaction.customer}
                </Text>
                <Text numberOfLines={1} style={styles.transactionMeta}>
                  {transaction.id} · {transaction.time}
                </Text>
              </View>
              <View style={styles.transactionAmountBlock}>
                <Text style={styles.transactionAmount}>
                  {transaction.amount}
                </Text>
                <Text style={styles.paymentMethod}>{transaction.method}</Text>
              </View>
            </Pressable>
          ))}
          {!dashboard?.transactions.length ? (
            <Text style={styles.emptyRow}>
              {loadError ?? "No sales recorded on this device yet."}
            </Text>
          ) : null}
        </View>
      </View>
      {dashboard === null && !loadError ? (
        <ActivityIndicator color={colors.primary} />
      ) : null}
      {loadError ? (
        <Text accessibilityRole="alert" style={styles.loadError}>
          {loadError}
        </Text>
      ) : null}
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
  topBar: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  brandMark: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  shopCopy: {
    flex: 1,
    minWidth: 0,
  },
  shopName: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "700",
  },
  shopLocation: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: typography.size.xs,
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.success,
  },
  statusOffline: { backgroundColor: colors.warning },
  statusLabel: {
    color: colors.textSecondary,
    fontSize: typography.size.xs,
    fontWeight: "600",
  },
  notificationButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  notificationDot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 6,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.danger,
  },
  greetingBlock: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  dateLabel: {
    color: colors.textMuted,
    fontSize: typography.size.sm,
  },
  greeting: {
    color: colors.text,
    fontSize: typography.size.xxl,
    lineHeight: typography.lineHeight.xxl,
    fontWeight: "700",
  },
  greetingHint: {
    color: colors.textSecondary,
    fontSize: typography.size.sm,
  },
  primaryAction: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
  },
  pressed: {
    opacity: 0.82,
  },
  primaryActionIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  primaryActionCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  primaryActionTitle: {
    color: colors.surface,
    fontSize: typography.size.md,
    fontWeight: "700",
  },
  primaryActionHint: {
    color: "#DBEAFE",
    fontSize: typography.size.xs,
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  metricCard: {
    width: "48%",
    flexGrow: 1,
    minWidth: 140,
    minHeight: 124,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  metricTop: {
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  metricIcon: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
  },
  blue: { backgroundColor: "#EFF6FF" },
  green: { backgroundColor: "#ECFDF5" },
  amber: { backgroundColor: "#FFFBEB" },
  metricLabel: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: typography.size.xs,
    fontWeight: "600",
  },
  metricValue: {
    marginTop: spacing.md,
    color: colors.text,
    fontSize: typography.size.xl,
    fontWeight: "700",
  },
  metricDetail: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.size.xs,
  },
  chartCard: {
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  chartHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  cardEyebrow: {
    color: colors.textMuted,
    fontSize: typography.size.xs,
    fontWeight: "700",
  },
  chartTitle: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: typography.size.md,
    fontWeight: "700",
  },
  chartChange: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  chartChangeText: {
    color: colors.success,
    fontSize: typography.size.xs,
    fontWeight: "700",
  },
  chart: {
    height: 148,
    flexDirection: "row",
    marginTop: spacing.lg,
  },
  axisLabels: {
    width: 42,
    justifyContent: "space-between",
    paddingBottom: 21,
  },
  axisLabel: {
    color: colors.textMuted,
    fontSize: 10,
  },
  plot: {
    flex: 1,
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-around",
    gap: spacing.sm,
  },
  gridLine: {
    position: "absolute",
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
  },
  gridTop: { top: 0 },
  gridMiddle: { top: "40%" },
  gridBottom: { bottom: 21 },
  barGroup: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing.sm,
  },
  barTrack: {
    width: "100%",
    height: 112,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  bar: {
    width: 16,
    maxHeight: "100%",
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
    backgroundColor: "#BFDBFE",
  },
  barCurrent: {
    backgroundColor: colors.primary,
  },
  dayLabel: {
    color: colors.textMuted,
    fontSize: 10,
  },
  dayCurrent: {
    color: colors.primary,
    fontWeight: "700",
  },
  sectionGroup: {
    gap: spacing.sm,
  },
  sectionHeading: {
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: typography.size.md,
    fontWeight: "700",
  },
  textAction: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  textActionLabel: {
    color: colors.primary,
    fontSize: typography.size.xs,
    fontWeight: "700",
  },
  stockList: {
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  stockRow: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  stockRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  stockIcon: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: colors.background,
  },
  stockCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  stockName: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  stockDetail: {
    color: colors.warning,
    fontSize: typography.size.xs,
    fontWeight: "500",
  },
  transactionList: {
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  transactionRow: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  transactionBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  receiptIcon: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: "#EFF6FF",
  },
  transactionCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  transactionCustomer: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  transactionMeta: {
    color: colors.textMuted,
    fontSize: typography.size.xs,
  },
  transactionAmountBlock: {
    alignItems: "flex-end",
    gap: 3,
  },
  transactionAmount: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "700",
  },
  paymentMethod: {
    color: colors.textMuted,
    fontSize: typography.size.xs,
  },
  emptyRow: {
    paddingVertical: spacing.lg,
    color: colors.textMuted,
    fontSize: typography.size.sm,
    textAlign: "center",
  },
  loadError: {
    color: colors.danger,
    fontSize: typography.size.xs,
    textAlign: "center",
  },
  previewLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    textAlign: "center",
  },
});
