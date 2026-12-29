import { LoginScreen } from "@/features/auth/LoginScreen";
import { useAuthStore } from "@/store/auth.store";
import { Redirect } from "expo-router";

export default function LoginRoute() {
  const { user, isLoading } = useAuthStore();
  if (isLoading) return null;
  if (user) return <Redirect href="/(tabs)" />;
  return <LoginScreen />;
}
