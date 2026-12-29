import { AppHeader, AppInput, PrimaryButton } from "@/components";
import { authErrorMessage, ownerLogin } from "@/services/auth.service";
import { useAuthStore } from "@/store/auth.store";
import { useOwnerProfileStore } from "@/store/owner-profile.store";
import { colors, radius, spacing, typography } from "@/theme";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";

export function LoginScreen() {
  const setUser = useAuthStore((state) => state.setUser);
  const loadOwnerProfile = useOwnerProfileStore((state) => state.load);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit() {
    setError("");
    setIsSubmitting(true);
    try {
      const user = await ownerLogin(email, password);
      await loadOwnerProfile(user.uid);
      setUser(user);
    } catch (loginError) {
      setError(authErrorMessage(loginError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.screen}
    >
      <View style={styles.content}>
        <View style={styles.brand}>
          <Text style={styles.brandMark}>P</Text>
        </View>
        <AppHeader
          title="Owner sign in"
          subtitle="Sign in to manage your shop"
        />
        <View style={styles.form}>
          <AppInput
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            label="Email address"
            onChangeText={setEmail}
            placeholder="you@shop.com"
            value={email}
          />
          <AppInput
            autoCapitalize="none"
            autoComplete="current-password"
            label="Password"
            onChangeText={setPassword}
            placeholder="Enter your password"
            secureTextEntry
            value={password}
          />
          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}
          <PrimaryButton
            disabled={isSubmitting}
            label={isSubmitting ? "Signing in" : "Sign in"}
            onPress={submit}
          />
          {isSubmitting ? <ActivityIndicator color={colors.primary} /> : null}
        </View>
        <Text style={styles.footnote}>
          Offline access is available after a successful sign in on this device.
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  content: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    padding: spacing.xl,
    gap: spacing.xl,
  },
  brand: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  brandMark: {
    color: colors.surface,
    fontSize: typography.size.xl,
    fontWeight: "800",
  },
  form: { gap: spacing.lg },
  error: {
    padding: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerSurface,
    color: colors.danger,
    fontSize: typography.size.sm,
  },
  footnote: {
    color: colors.textMuted,
    fontSize: typography.size.xs,
    lineHeight: typography.lineHeight.sm,
  },
});
