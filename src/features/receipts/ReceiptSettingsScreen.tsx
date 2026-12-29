import { AppHeader, AppInput, LoadingState, PrimaryButton } from "@/components";
import { ReceiptPaper } from "./ReceiptPaper";
import { colors, radius, spacing, typography } from "@/theme";
import { useAuthStore } from "@/store/auth.store";
import { useOwnerProfileStore } from "@/store/owner-profile.store";
import { useReceiptSettingsStore } from "@/store/receipt-settings.store";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type {
  ReceiptContext,
  ReceiptSettings,
  ReceiptSettingsInput,
  SaleReceipt,
} from "@/types/domain";

export function ReceiptSettingsScreen() {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const profile = useOwnerProfileStore((state) => state.profile);
  const { settings, isLoading, error, load } = useReceiptSettingsStore();
  useEffect(() => {
    if (user) void load(user.uid).catch(() => undefined);
  }, [load, user]);

  if (!user)
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Sign in to edit receipt settings.</Text>
      </View>
    );
  if (isLoading && !settings)
    return <LoadingState label="Loading receipt settings" />;
  if (!settings)
    return (
      <View style={styles.center}>
        <Text style={styles.error}>
          {error ?? "Receipt settings are unavailable."}
        </Text>
      </View>
    );

  return (
    <ReceiptSettingsForm
      key={`${settings.id}-${settings.updatedAt}`}
      insetsTop={insets.top}
      profileName={profile?.shopName ?? "Shop name not set"}
      profilePhone={profile?.phone ?? null}
      profileAddress={profile?.shopAddress ?? null}
      profileLogo={profile?.logoUri ?? null}
      settings={settings}
      shopId={user.uid}
    />
  );
}

function ReceiptSettingsForm({
  insetsTop,
  profileName,
  profilePhone,
  profileAddress,
  profileLogo,
  settings,
  shopId,
}: {
  insetsTop: number;
  profileName: string;
  profilePhone: string | null;
  profileAddress: string | null;
  profileLogo: string | null;
  settings: ReceiptSettings;
  shopId: string;
}) {
  const save = useReceiptSettingsStore((state) => state.save);
  const [header, setHeader] = useState(settings.header);
  const [contactPhone, setContactPhone] = useState(
    settings.contactPhone ?? profilePhone ?? "",
  );
  const [shopAddress, setShopAddress] = useState(
    settings.shopAddress ?? profileAddress ?? "",
  );
  const [logoUri, setLogoUri] = useState(settings.logoUri ?? profileLogo);
  const [footer, setFooter] = useState(settings.footer);
  const [thankYou, setThankYou] = useState(settings.thankYou);
  const [showCustomer, setShowCustomer] = useState(settings.showCustomer);
  const [showSku, setShowSku] = useState(settings.showSku);
  const [showDiscount, setShowDiscount] = useState(settings.showDiscount);
  const [showPaymentMethod, setShowPaymentMethod] = useState(
    settings.showPaymentMethod,
  );
  const [currency, setCurrency] = useState(settings.currency);
  const [invoicePrefix, setInvoicePrefix] = useState(settings.invoicePrefix);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const context: ReceiptContext = {
    shopName: header.trim() || profileName,
    ownerName: "",
    contactPhone: contactPhone || null,
    shopAddress: shopAddress || null,
    logoUri,
    header: "",
    footer,
    thankYou,
    showCustomer,
    showSku,
    showDiscount,
    showPaymentMethod,
    currency: currency.trim().toUpperCase() || "PKR",
  };
  const preview: SaleReceipt = {
    id: "preview",
    invoiceNumber: `${invoicePrefix || "INV"}-000001`,
    shopId,
    customerId: null,
    receiptContext: {
      ...context,
      customerName: showCustomer ? "Preview customer" : null,
      customerPhone: null,
    },
    subtotal: 0,
    discount: 0,
    total: 0,
    amountPaid: 0,
    balanceDue: 0,
    changeDue: 0,
    paymentMethod: "cash",
    soldAt: new Date().toISOString(),
    items: [],
  };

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

  async function saveSettings() {
    setError("");
    setIsSaving(true);
    const input: ReceiptSettingsInput = {
      header,
      contactPhone: contactPhone || null,
      shopAddress: shopAddress || null,
      logoUri,
      footer,
      thankYou,
      showCustomer,
      showSku,
      showDiscount,
      showPaymentMethod,
      currency,
      invoicePrefix,
    };
    try {
      await save(shopId, input);
      Alert.alert(
        "Receipt settings saved",
        "New receipts will use these settings. Existing receipts keep their original snapshot.",
      );
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save receipt settings.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insetsTop, spacing.lg) },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <AppHeader
        title="Receipt settings"
        subtitle="Changes apply to new sales"
      />
      <View style={styles.previewBlock}>
        <Text style={styles.sectionTitle}>Live preview</Text>
        <ReceiptPaper receipt={preview} />
      </View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Receipt content</Text>
        <AppInput
          label="Shop name displayed"
          maxLength={120}
          onChangeText={setHeader}
          placeholder={profileName}
          value={header}
        />
        <AppInput
          keyboardType="phone-pad"
          label="Contact number"
          onChangeText={setContactPhone}
          value={contactPhone}
        />
        <AppInput
          label="Shop address"
          maxLength={300}
          multiline
          onChangeText={setShopAddress}
          value={shopAddress}
        />
        <View style={styles.logoRow}>
          <Text style={styles.logoState}>
            {logoUri ? "Receipt logo selected" : "Using owner profile logo"}
          </Text>
          <PrimaryButton
            label={logoUri ? "Change logo" : "Choose logo"}
            onPress={() => void pickLogo()}
          />
        </View>
        <AppInput
          label="Receipt footer"
          maxLength={300}
          multiline
          onChangeText={setFooter}
          value={footer}
        />
        <AppInput
          label="Thank-you message"
          maxLength={160}
          onChangeText={setThankYou}
          value={thankYou}
        />
      </View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Display options</Text>
        <SettingToggle
          label="Customer details"
          value={showCustomer}
          onValueChange={setShowCustomer}
        />
        <SettingToggle
          label="SKU / barcode"
          value={showSku}
          onValueChange={setShowSku}
        />
        <SettingToggle
          label="Discount"
          value={showDiscount}
          onValueChange={setShowDiscount}
        />
        <SettingToggle
          label="Payment method"
          value={showPaymentMethod}
          onValueChange={setShowPaymentMethod}
        />
      </View>
      <View style={styles.twoColumns}>
        <View style={styles.column}>
          <AppInput
            autoCapitalize="characters"
            label="Currency code"
            maxLength={3}
            onChangeText={setCurrency}
            value={currency}
          />
        </View>
        <View style={styles.column}>
          <AppInput
            autoCapitalize="characters"
            label="Invoice prefix"
            maxLength={12}
            onChangeText={setInvoicePrefix}
            value={invoicePrefix}
          />
        </View>
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <PrimaryButton
        disabled={isSaving}
        label={isSaving ? "Saving settings" : "Save settings"}
        onPress={() => void saveSettings()}
      />
    </ScrollView>
  );
}

function SettingToggle({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: colors.primary }}
        value={value}
      />
    </View>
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
  previewBlock: {
    gap: spacing.md,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: "#E2E8F0",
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
  logoRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  logoState: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: typography.size.sm,
  },
  toggleRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  toggleLabel: { color: colors.text, fontSize: typography.size.sm },
  twoColumns: { flexDirection: "row", gap: spacing.md },
  column: { flex: 1, minWidth: 0 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  error: {
    padding: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerSurface,
    color: colors.danger,
    fontSize: typography.size.sm,
  },
});
