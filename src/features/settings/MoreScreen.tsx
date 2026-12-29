import { AppHeader } from "@/components";
import { colors, radius, spacing, typography } from "@/theme";
import { SymbolView } from "expo-symbols";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthStore } from "@/store/auth.store";
import { useSyncStore } from "@/store/sync.store";
import { ownerLogout } from "@/services/auth.service";
import { useSettingsStore } from "@/store/settings.store";
import { router } from "expo-router";

const actions = [
  {
    title: "Owner profile",
    detail: "Owner, shop details and logo",
    icon: "storefront",
    action: "profile",
  },
  {
    title: "Receipt settings",
    detail: "Receipt header, fields and numbering",
    icon: "receipt",
    action: "receipts",
  },
  {
    title: "Backup & sync",
    detail: "Pending records and connection status",
    icon: "cloud_off",
    action: "sync",
  },
  {
    title: "About this app",
    detail: "Stationery POS · UI prototype",
    icon: "info",
    action: "about",
  },
] as const;

export function MoreScreen() {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const shopName = useSettingsStore((state) => state.shopName);
  const { isOnline, pendingCount, isSyncing, lastError } = useSyncStore();

  function openAction(action: (typeof actions)[number]["action"]) {
    if (action === "profile") {
      router.push("/owner-profile");
    } else if (action === "receipts") {
      router.push("/receipt-settings");
    } else if (action === "sync") {
      Alert.alert(
        "Backup & sync",
        `${pendingCount} pending records. ${lastError ?? (isSyncing ? "Sync is in progress." : isOnline ? "Sync runs while online." : "Records remain saved locally until you reconnect.")}`,
      );
    } else {
      Alert.alert(
        "About this app",
        "Stationery POS\nLocal-first owner workspace",
      );
    }
  }

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, spacing.lg) },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <AppHeader title="More" subtitle="Shop and app details" />
      <View style={styles.profile}>
        <View style={styles.profileIcon}>
          <SymbolView
            name={{
              ios: "pencil.tip.crop.circle.fill",
              android: "edit",
              web: "edit",
            }}
            size={24}
            tintColor={colors.surface}
          />
        </View>
        <View style={styles.profileCopy}>
          <Text numberOfLines={1} style={styles.shopName}>
            {shopName || user?.displayName || "Stationery shop"}
          </Text>
          <Text numberOfLines={1} style={styles.shopLocation}>
            {user?.email ?? "Owner account"}
          </Text>
        </View>
        <View style={styles.online}>
          <View
            style={[styles.onlineDot, !isOnline ? styles.offlineDot : null]}
          />
          <Text style={styles.onlineText}>
            {isOnline ? "Online" : "Offline"}
          </Text>
        </View>
      </View>
      <Text style={styles.sectionTitle}>Shop management</Text>
      <View style={styles.actions}>
        {actions.map((item, index) => (
          <Pressable
            key={item.action}
            accessibilityRole="button"
            onPress={() => openAction(item.action)}
            style={[
              styles.actionRow,
              index < actions.length - 1 ? styles.actionBorder : null,
            ]}
          >
            <View style={styles.actionIcon}>
              <SymbolView
                name={{
                  ios:
                    item.icon === "storefront"
                      ? "storefront.fill"
                      : item.icon === "cloud_off"
                        ? "icloud.slash"
                        : item.icon === "receipt"
                          ? "receipt.fill"
                          : "info.circle",
                  android: item.icon === "cloud_off" ? "cloud_off" : item.icon,
                  web: item.icon === "cloud_off" ? "cloud_off" : item.icon,
                }}
                size={19}
                tintColor={
                  item.action === "sync" ? colors.warning : colors.textSecondary
                }
              />
            </View>
            <View style={styles.actionCopy}>
              <Text style={styles.actionTitle}>{item.title}</Text>
              <Text style={styles.actionDetail}>{item.detail}</Text>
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
      </View>
      <View style={styles.statusCard}>
        <View style={styles.statusHeading}>
          <SymbolView
            name={{ ios: "wifi", android: "wifi", web: "wifi" }}
            size={19}
            tintColor={colors.success}
          />
          <Text style={styles.statusTitle}>Connection status</Text>
        </View>
        <Text style={styles.statusBody}>
          {pendingCount} queued records ·{" "}
          {isSyncing
            ? "Syncing"
            : lastError
              ? "Retry scheduled"
              : isOnline
                ? "Connected"
                : "Saved locally; waiting for connection"}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          void ownerLogout().catch((error: unknown) =>
            Alert.alert(
              "Could not sign out",
              error instanceof Error ? error.message : "Try again.",
            ),
          )
        }
        style={styles.logoutButton}
      >
        <Text style={styles.logoutLabel}>Sign out</Text>
      </Pressable>
      <Text style={styles.version}>STATIONERY POS · VERSION 1.0</Text>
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
  profile: {
    minHeight: 84,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  profileIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  profileCopy: { flex: 1, minWidth: 0, gap: 4 },
  shopName: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "700",
  },
  shopLocation: { color: colors.textMuted, fontSize: typography.size.xs },
  online: { flexDirection: "row", alignItems: "center", gap: 5 },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.success,
  },
  offlineDot: { backgroundColor: colors.warning },
  onlineText: {
    color: colors.textSecondary,
    fontSize: typography.size.xs,
    fontWeight: "600",
  },
  sectionTitle: {
    color: colors.text,
    fontSize: typography.size.md,
    fontWeight: "700",
  },
  actions: {
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  actionRow: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  actionBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  actionIcon: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: colors.background,
  },
  actionCopy: { flex: 1, minWidth: 0, gap: 4 },
  actionTitle: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  actionDetail: { color: colors.textMuted, fontSize: typography.size.xs },
  statusCard: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  statusHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  statusTitle: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "700",
  },
  statusBody: {
    color: colors.textSecondary,
    fontSize: typography.size.sm,
    lineHeight: typography.lineHeight.md,
  },
  version: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    textAlign: "center",
  },
  logoutButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  logoutLabel: {
    color: colors.danger,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
});
