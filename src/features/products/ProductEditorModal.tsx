import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AppInput, PrimaryButton, SecondaryButton } from "@/components";
import { colors, radius, spacing, typography } from "@/theme";
import type { Product, ProductInput, ProductUpdateInput } from "@/types/domain";

type ProductEditorModalProps = {
  visible: boolean;
  product: Product | null;
  onClose: () => void;
  onSave: (input: ProductInput | ProductUpdateInput) => Promise<void>;
  onArchive?: () => void;
};

export function ProductEditorModal({
  visible,
  product,
  onClose,
  onSave,
  onArchive,
}: ProductEditorModalProps) {
  const [name, setName] = useState(product?.name ?? "");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [barcode, setBarcode] = useState(product?.barcode ?? "");
  const [categoryId, setCategoryId] = useState(product?.categoryName ?? "");
  const [purchasePrice, setPurchasePrice] = useState(
    product ? String(product.purchasePrice) : "",
  );
  const [sellingPrice, setSellingPrice] = useState(
    product ? String(product.sellingPrice) : "",
  );
  const [quantity, setQuantity] = useState(
    product ? String(product.quantity) : "0",
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    product ? String(product.lowStockThreshold) : "5",
  );
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function save() {
    setError("");
    setIsSaving(true);
    try {
      const base = {
        name,
        sku,
        barcode: barcode || null,
        categoryId: categoryId || null,
        purchasePrice: Number(purchasePrice),
        sellingPrice: Number(sellingPrice),
        lowStockThreshold: Number(lowStockThreshold),
      };
      if (product) {
        await onSave(base);
      } else {
        await onSave({ ...base, quantity: Number(quantity) });
      }
      onClose();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save product.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.title}>
              {product ? "Edit product" : "Add product"}
            </Text>
            <Pressable
              accessibilityLabel="Close product editor"
              onPress={onClose}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.form}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <AppInput
              label="Product name"
              onChangeText={setName}
              placeholder="e.g. A4 copy paper"
              value={name}
            />
            <View style={styles.twoColumns}>
              <View style={styles.column}>
                <AppInput
                  autoCapitalize="characters"
                  label="SKU"
                  onChangeText={setSku}
                  placeholder="PPR-A4-080"
                  value={sku}
                />
              </View>
              <View style={styles.column}>
                <AppInput
                  label="Barcode"
                  onChangeText={setBarcode}
                  placeholder="Optional"
                  value={barcode}
                />
              </View>
            </View>
            <AppInput
              label="Category"
              onChangeText={setCategoryId}
              placeholder="e.g. Paper, Writing, Art"
              value={categoryId}
            />
            <View style={styles.twoColumns}>
              <View style={styles.column}>
                <AppInput
                  keyboardType="decimal-pad"
                  label="Purchase price"
                  onChangeText={setPurchasePrice}
                  placeholder="0.00"
                  value={purchasePrice}
                />
              </View>
              <View style={styles.column}>
                <AppInput
                  keyboardType="decimal-pad"
                  label="Selling price"
                  onChangeText={setSellingPrice}
                  placeholder="0.00"
                  value={sellingPrice}
                />
              </View>
            </View>
            {!product ? (
              <AppInput
                keyboardType="number-pad"
                label="Opening quantity"
                onChangeText={setQuantity}
                placeholder="0"
                value={quantity}
              />
            ) : null}
            <AppInput
              keyboardType="number-pad"
              label="Low-stock threshold"
              onChangeText={setLowStockThreshold}
              placeholder="5"
              value={lowStockThreshold}
            />
            {error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            ) : null}
            <PrimaryButton
              disabled={isSaving}
              label={
                isSaving ? "Saving" : product ? "Save changes" : "Add product"
              }
              onPress={save}
            />
            {product && onArchive ? (
              <SecondaryButton label="Archive product" onPress={onArchive} />
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15, 23, 42, 0.35)",
  },
  sheet: {
    width: "100%",
    maxWidth: 720,
    maxHeight: "92%",
    alignSelf: "center",
    padding: spacing.lg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.background,
  },
  heading: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    color: colors.text,
    fontSize: typography.size.lg,
    fontWeight: "700",
  },
  closeButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  closeText: {
    color: colors.primary,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  form: { gap: spacing.md, paddingBottom: spacing.xl },
  twoColumns: { flexDirection: "row", gap: spacing.md },
  column: { flex: 1, minWidth: 0 },
  error: {
    padding: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerSurface,
    color: colors.danger,
    fontSize: typography.size.sm,
  },
});
