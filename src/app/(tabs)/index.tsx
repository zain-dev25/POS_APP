import { DashboardScreen } from "@/features/dashboard/DashboardScreen";
import { router } from "expo-router";
import { useAuthStore } from "@/store/auth.store";
import { useSettingsStore } from "@/store/settings.store";

export default function HomeRoute() {
  const user = useAuthStore((state) => state.user);
  const shopName = useSettingsStore((state) => state.shopName);
  return (
    <DashboardScreen
      shopId={user?.uid ?? ""}
      shopName={shopName || user?.displayName || "Stationery shop"}
      onNewSale={() => router.push("/pos")}
      onOpenHistory={() => router.push("/history")}
      onOpenProducts={() => router.push("/products")}
    />
  );
}
