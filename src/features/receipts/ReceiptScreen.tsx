import {
  AppHeader,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
} from "@/components";
import { getSaleReceipt } from "@/database/sales.repository";
import { ReceiptPaper } from "./ReceiptPaper";
import { receiptToHtml } from "./receipt-html";
import { useAuthStore } from "@/store/auth.store";
import { colors, radius, spacing, typography } from "@/theme";
import * as MediaLibrary from "expo-media-library";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";
import { SymbolView } from "expo-symbols";
import ViewShot from "react-native-view-shot";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SaleReceipt } from "@/types/domain";

const RECEIPT_ALBUM = "Stationery POS Receipts";

function safeInvoicePart(invoiceNumber: string): string {
  return invoiceNumber.replace(/[^A-Z0-9-]/gi, "-").slice(0, 60) || "Receipt";
}

async function inlineLogoForPrint(receipt: SaleReceipt): Promise<SaleReceipt> {
  const context = receipt.receiptContext;
  const uri = context?.logoUri;
  if (!context || !uri?.startsWith("file:")) return receipt;
  const file = new File(uri);
  if (!file.exists) return receipt;
  const encoded = await file.base64();
  const imageType =
    file.extension.toLowerCase() === ".png" ? "image/png" : "image/jpeg";
  return {
    ...receipt,
    receiptContext: {
      ...context,
      logoUri: `data:${imageType};base64,${encoded}`,
    },
  };
}

export function ReceiptScreen({ saleId }: { saleId: string }) {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const receiptView = useRef<ViewShot>(null);
  const [receipt, setReceipt] = useState<SaleReceipt | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isSharing, setIsSharing] = useState(false);
  const [isSavingImage, setIsSavingImage] = useState(false);
  const [permission, requestPermission] = MediaLibrary.usePermissions({
    writeOnly: true,
    granularPermissions: ["photo"],
  });

  useEffect(() => {
    let active = true;
    if (!user)
      return () => {
        active = false;
      };
    void getSaleReceipt(user.uid, saleId)
      .then((result) => {
        if (!active) return;
        if (!result) setError("This receipt was not found on this device.");
        setReceipt(result);
        setIsLoading(false);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load receipt.",
        );
        setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [saleId, user]);

  async function shareReceipt() {
    if (!receipt || isSharing) return;
    setIsSharing(true);
    try {
      const available = await Sharing.isAvailableAsync();
      if (!available)
        throw new Error(
          "The Android share sheet is not available on this device.",
        );
      const printableReceipt = await inlineLogoForPrint(receipt);
      const result = await Print.printToFileAsync({
        html: receiptToHtml(printableReceipt),
      });
      if (!result.uri) throw new Error("Receipt PDF could not be created.");
      await Sharing.shareAsync(result.uri, {
        mimeType: "application/pdf",
        dialogTitle: `Share ${receipt.invoiceNumber}`,
      });
      Alert.alert(
        "Share sheet closed",
        "Choose WhatsApp or another app in the Android share sheet. Delivery is not confirmed by this app.",
      );
    } catch (shareError) {
      Alert.alert(
        "Could not share receipt",
        shareError instanceof Error ? shareError.message : "Try again.",
      );
    } finally {
      setIsSharing(false);
    }
  }

  async function downloadReceiptImage() {
    if (!receipt || isSavingImage) return;
    setIsSavingImage(true);
    let temporaryFile: File | null = null;
    try {
      if (Platform.OS === "web")
        throw new Error(
          "Saving a receipt to the phone gallery is available in the Android app.",
        );
      const currentPermission = permission?.granted
        ? permission
        : await requestPermission();
      if (!currentPermission.granted) {
        throw new Error(
          currentPermission.canAskAgain
            ? "Allow photo access to save this receipt image."
            : "Photo access is denied. Enable it for Stationery POS in Android Settings.",
        );
      }
      const filename = `Receipt-${safeInvoicePart(receipt.invoiceNumber)}.png`;
      let album = await MediaLibrary.Album.get(RECEIPT_ALBUM);
      if (album) {
        const existing = await album.getAssets();
        for (const asset of existing) {
          if ((await asset.getFilename()) === filename) {
            Alert.alert(
              "Receipt already saved",
              `${filename} is already in your receipt album.`,
            );
            return;
          }
        }
      }
      const capturedUri = await receiptView.current?.capture?.();
      if (!capturedUri)
        throw new Error("The receipt image could not be captured.");
      temporaryFile = new File(capturedUri);
      if (!temporaryFile.exists || temporaryFile.size <= 0)
        throw new Error("The captured receipt image is empty.");
      const namedFile = new File(Paths.cache, filename);
      if (namedFile.exists) namedFile.delete();
      await temporaryFile.copy(namedFile, { overwrite: true });
      if (!namedFile.exists || namedFile.size <= 0)
        throw new Error(
          "The receipt image could not be prepared for the gallery.",
        );
      if (!album) album = await MediaLibrary.Album.create(RECEIPT_ALBUM, []);
      await MediaLibrary.Asset.create(namedFile.uri, album);
      Alert.alert(
        "Receipt downloaded",
        `${filename} was saved to ${RECEIPT_ALBUM}.`,
      );
    } catch (saveError) {
      Alert.alert(
        "Could not download receipt",
        saveError instanceof Error ? saveError.message : "Try again.",
      );
    } finally {
      if (temporaryFile?.exists) temporaryFile.delete();
      setIsSavingImage(false);
    }
  }

  if (!user)
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text accessibilityRole="alert" style={styles.error}>
          Sign in to view this receipt.
        </Text>
      </View>
    );
  if (isLoading) return <LoadingState label="Loading receipt" />;
  if (!receipt) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text accessibilityRole="alert" style={styles.error}>
          {error || "Receipt unavailable."}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, spacing.lg) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <AppHeader title="Sale receipt" subtitle={receipt.invoiceNumber} />
        <View style={styles.captureStage}>
          <ViewShot
            ref={receiptView}
            options={{
              format: "png",
              quality: 1,
              result: "tmpfile",
              fileName: `Receipt-${safeInvoicePart(receipt.invoiceNumber)}`,
            }}
            style={styles.captureFrame}
          >
            <ReceiptPaper receipt={receipt} />
          </ViewShot>
        </View>
        {!receipt.receiptContext ? (
          <Text style={styles.legacyNote}>
            This older sale has no saved shop profile snapshot. Its transaction
            details are preserved.
          </Text>
        ) : null}
        <View style={styles.actions}>
          <SecondaryButton
            disabled={isSharing}
            label={isSharing ? "Preparing receipt" : "Send to WhatsApp / share"}
            onPress={() => void shareReceipt()}
            icon={
              <SymbolView
                name={{
                  ios: "square.and.arrow.up",
                  android: "share",
                  web: "share",
                }}
                size={18}
                tintColor={colors.primary}
              />
            }
          />
          <PrimaryButton
            disabled={isSavingImage}
            label={
              isSavingImage ? "Saving receipt image" : "Download receipt image"
            }
            onPress={() => void downloadReceiptImage()}
            icon={
              <SymbolView
                name={{
                  ios: "arrow.down.to.line",
                  android: "download",
                  web: "download",
                }}
                size={18}
                tintColor={colors.surface}
              />
            }
          />
        </View>
        <Text style={styles.shareNote}>
          The share sheet lets you choose WhatsApp. This app cannot verify
          delivery or select a recipient.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  captureStage: {
    alignItems: "center",
    paddingVertical: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: "#E2E8F0",
  },
  captureFrame: {
    width: "100%",
    maxWidth: 360,
    alignSelf: "center",
    backgroundColor: colors.surface,
    elevation: 1,
  },
  actions: { gap: spacing.md },
  shareNote: {
    color: colors.textMuted,
    fontSize: typography.size.xs,
    lineHeight: typography.lineHeight.sm,
    textAlign: "center",
  },
  legacyNote: {
    color: colors.textSecondary,
    fontSize: typography.size.xs,
    lineHeight: typography.lineHeight.sm,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  error: {
    color: colors.danger,
    fontSize: typography.size.sm,
    textAlign: "center",
  },
});
