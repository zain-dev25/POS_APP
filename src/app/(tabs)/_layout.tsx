import { LoadingState } from "@/components";
import { useAuthStore } from "@/store/auth.store";
import { colors, spacing, typography } from "@/theme";
import { Redirect, Tabs } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Text } from "react-native";
import { useEffect } from "react";
import { startSyncService } from "@/services/sync.service";

const tabIcons = {
  index: { ios: "house.fill", android: "home", web: "home" },
  pos: { ios: "cart.fill", android: "point_of_sale", web: "point_of_sale" },
  products: {
    ios: "shippingbox.fill",
    android: "inventory_2",
    web: "inventory_2",
  },
  history: {
    ios: "clock.arrow.circlepath",
    android: "history",
    web: "history",
  },
  more: {
    ios: "ellipsis.circle.fill",
    android: "more_horiz",
    web: "more_horiz",
  },
} as const;

const tabLabels = {
  index: "Home",
  pos: "POS",
  products: "Products",
  history: "History",
  more: "More",
} as const;

export default function TabLayout() {
  const { user, isLoading } = useAuthStore();
  const shopId = user?.uid;
  useEffect(() => {
    if (!shopId) return;
    return startSyncService(shopId);
  }, [shopId]);
  if (isLoading) return <LoadingState label="Checking your session" />;
  if (!user) return <Redirect href="/login" />;

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarHideOnKeyboard: true,
        tabBarIcon: ({ color }) => (
          <SymbolView
            name={tabIcons[route.name as keyof typeof tabIcons]}
            size={21}
            tintColor={color}
          />
        ),
        tabBarLabel: ({ color }) => (
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={{
              maxWidth: 64,
              color,
              fontSize: typography.size.xs,
              fontWeight: "600",
              marginBottom: spacing.xs,
              textAlign: "center",
            }}
          >
            {tabLabels[route.name as keyof typeof tabLabels]}
          </Text>
        ),
        tabBarStyle: {
          minHeight: 64,
          paddingTop: spacing.sm,
          borderTopColor: colors.border,
          backgroundColor: colors.surface,
          elevation: 0,
        },
      })}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="pos" options={{ title: "POS" }} />
      <Tabs.Screen name="products" options={{ title: "Products" }} />
      <Tabs.Screen name="history" options={{ title: "History" }} />
      <Tabs.Screen name="more" options={{ title: "More" }} />
    </Tabs>
  );
}
