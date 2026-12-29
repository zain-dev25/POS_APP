import { AppHeader, AppInput, LoadingState, PrimaryButton } from "@/components";
import { colors, radius, spacing, typography } from "@/theme";
import { useOwnerProfileStore } from "@/store/owner-profile.store";
import { useAuthStore } from "@/store/auth.store";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { OwnerProfile, OwnerProfileInput } from "@/types/domain";

export function OwnerProfileScreen() {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const { profile, isLoading, error, load } = useOwnerProfileStore();

  useEffect(() => {
    if (user) void load(user.uid).catch(() => undefined);
  }, [load, user]);

  if (isLoading && !profile) {
    return <LoadingState label="Loading owner profile" />;
  }
  if (!user || !profile) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.error}>
          {error ?? "Owner profile is unavailable on this device."}
        </Text>
      </View>
    );
  }

  return (
    <OwnerProfileForm
      key={`${profile.id}-${profile.updatedAt}`}
      profile={profile}
      shopId={user.uid}
    />
  );
}

function OwnerProfileForm({
  profile,
  shopId,
}: {
  profile: OwnerProfile;
  shopId: string;
}) {
  const insets = useSafeAreaInsets();
  const save = useOwnerProfileStore((state) => state.save);
  const [ownerName, setOwnerName] = useState(profile.ownerName);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [shopName, setShopName] = useState(profile.shopName);
  const [shopAddress, setShopAddress] = useState(profile.shopAddress ?? "");
  const [shopDescription, setShopDescription] = useState(
    profile.shopDescription ?? "",
  );
  const [logoUri, setLogoUri] = useState(profile.logoUri);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function pickLogo() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (!result.canceled && result.assets[0])
        setLogoUri(result.assets[0].uri);
    } catch (pickerError) {
      Alert.alert(
        "Could not open photos",
        pickerError instanceof Error
          ? pickerError.message
          : "Try again or check photo access in Android Settings.",
      );
    }
  }

  async function saveProfile() {
    setError("");
    setIsSaving(true);
    const input: OwnerProfileInput = {
      ownerName,
      email,
      phone: phone || null,
      shopName,
      shopAddress: shopAddress || null,
      shopDescription: shopDescription || null,
      logoUri,
    };
    try {
      await save(shopId, input);
      Alert.alert(
        "Profile saved",
        "Your changes are saved on this device. Cloud sync will update when connected.",
      );
    } catch (saveError) {
      const message =
        saveError instanceof Error
          ? saveError.message
          : "Unable to save owner profile.";
      setError(message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, spacing.lg) },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <AppHeader
        title="Owner profile"
        subtitle="Your shop details appear on new receipts"
      />
      <View style={styles.logoSection}>
        <View style={styles.logoFrame}>
          {logoUri ? (
            <Image
              contentFit="cover"
              source={{ uri: logoUri }}
              style={styles.logoImage}
            />
          ) : (
            <SymbolView
              name={{
                ios: "storefront",
                android: "storefront",
                web: "storefront",
              }}
              size={28}
              tintColor={colors.primary}
            />
          )}
        </View>
        <View style={styles.logoCopy}>
          <Text style={styles.logoTitle}>Shop logo</Text>
          <Text style={styles.logoHint}>
            Stored locally first; cloud upload is queued when online.
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => void pickLogo()}
          style={styles.logoButton}
        >
          <Text style={styles.logoButtonText}>
            {logoUri ? "Change" : "Add"}
          </Text>
        </Pressable>
      </View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Owner</Text>
        <AppInput
          autoCapitalize="words"
          label="Owner name"
          maxLength={100}
          onChangeText={setOwnerName}
          value={ownerName}
        />
        <AppInput
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          label="Email"
          onChangeText={setEmail}
          value={email}
        />
        <AppInput
          keyboardType="phone-pad"
          label="Phone number"
          onChangeText={setPhone}
          placeholder="Optional"
          value={phone}
        />
        <Text style={styles.helper}>
          Changing email requires an online Firebase session and may ask you to
          sign in again.
        </Text>
      </View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Shop</Text>
        <AppInput
          autoCapitalize="words"
          label="Shop name"
          maxLength={100}
          onChangeText={setShopName}
          value={shopName}
        />
        <AppInput
          label="Shop address"
          maxLength={300}
          multiline
          onChangeText={setShopAddress}
          placeholder="Optional"
          value={shopAddress}
        />
        <AppInput
          label="Shop description"
          maxLength={500}
          multiline
          onChangeText={setShopDescription}
          placeholder="Optional"
          value={shopDescription}
        />
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <PrimaryButton
        disabled={isSaving}
        label={isSaving ? "Saving profile" : "Save profile"}
        onPress={() => void saveProfile()}
      />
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
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  logoSection: {
    minHeight: 88,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  logoFrame: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: radius.md,
    backgroundColor: colors.infoSurface,
  },
  logoImage: { width: "100%", height: "100%" },
  logoCopy: { flex: 1, minWidth: 0, gap: 4 },
  logoTitle: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "700",
  },
  logoHint: {
    color: colors.textMuted,
    fontSize: typography.size.xs,
    lineHeight: typography.lineHeight.sm,
  },
  logoButton: {
    minWidth: 52,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  logoButtonText: {
    color: colors.primary,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  section: {
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: typography.size.md,
    fontWeight: "700",
  },
  helper: {
    color: colors.textMuted,
    fontSize: typography.size.xs,
    lineHeight: typography.lineHeight.sm,
  },
  error: {
    padding: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerSurface,
    color: colors.danger,
    fontSize: typography.size.sm,
  },
});
