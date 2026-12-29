import { AppHeader } from "@/components";
import { ProductEditorModal } from "@/features/products/ProductEditorModal";
import { formatRupees } from "@/utils/format";
import { colors, radius, spacing, typography } from "@/theme";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthStore } from "@/store/auth.store";
import { useProductsStore } from "@/store/products.store";
import type { Product, ProductInput, ProductUpdateInput } from "@/types/domain";

export function ProductsScreen() {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const {
    products: localProducts,
    isLoading,
    error,
    load,
    add,
    edit,
    archive,
  } = useProductsStore();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editorVisible, setEditorVisible] = useState(false);

  useEffect(() => {
    if (user) void load(user.uid);
  }, [load, user]);

  const categoryOptions = [
    { id: "All", label: "All" },
    ...Array.from(
      new Map(
        localProducts
          .filter((product) => product.categoryId && product.categoryName)
          .map((product) => [
            product.categoryId!,
            { id: product.categoryId!, label: product.categoryName! },
          ]),
      ).values(),
    ),
    ...(localProducts.some((product) => !product.categoryId)
      ? [{ id: "Uncategorized", label: "Uncategorized" }]
      : []),
  ];
  const products = localProducts.filter((product) => {
    const matchesCategory =
      category === "All" ||
      (product.categoryId ?? "Uncategorized") === category;
    const matchesQuery =
      `${product.name} ${product.sku} ${product.barcode ?? ""}`
        .toLowerCase()
        .includes(query.trim().toLowerCase());
    return (
      matchesCategory &&
      matchesQuery &&
      (!lowStockOnly || product.quantity <= product.lowStockThreshold)
    );
  });
  const lowStockCount = localProducts.filter(
    (product) => product.quantity <= product.lowStockThreshold,
  ).length;

  function openCreate() {
    setEditingProduct(null);
    setEditorVisible(true);
  }

  async function saveProduct(input: ProductInput | ProductUpdateInput) {
    if (!user) throw new Error("Sign in to manage products.");
    if (editingProduct) {
      await edit(user.uid, editingProduct.id, input as ProductUpdateInput);
    } else {
      await add(user.uid, input as ProductInput);
    }
  }

  function confirmArchive() {
    if (!editingProduct || !user) return;
    Alert.alert(
      "Archive product?",
      `${editingProduct.name} will be hidden from the catalogue. Existing sale history will remain.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: () => {
            void archive(user.uid, editingProduct.id)
              .then(() => setEditorVisible(false))
              .catch((archiveError: unknown) =>
                Alert.alert(
                  "Could not archive",
                  archiveError instanceof Error
                    ? archiveError.message
                    : "Try again.",
                ),
              );
          },
        },
      ],
    );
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
        title="Products"
        subtitle="Browse the shop catalogue"
        trailing={
          <Pressable
            accessibilityLabel="Add product"
            accessibilityRole="button"
            onPress={openCreate}
            style={styles.addProductButton}
          >
            <SymbolView
              name={{ ios: "plus", android: "add", web: "add" }}
              size={20}
              tintColor={colors.surface}
            />
          </Pressable>
        }
      />
      <View style={styles.statsRow}>
        <View style={styles.statBlock}>
          <Text style={styles.statValue}>
            {localProducts.length.toLocaleString()}
          </Text>
          <Text style={styles.statLabel}>Total products</Text>
        </View>
        <View style={styles.statDivider} />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: lowStockOnly }}
          onPress={() => setLowStockOnly((value) => !value)}
          style={styles.statBlock}
        >
          <Text style={[styles.statValue, styles.warningText]}>
            {String(lowStockCount).padStart(2, "0")}
          </Text>
          <Text style={styles.statLabel}>Low stock</Text>
        </Pressable>
      </View>
      <View style={styles.searchField}>
        <SymbolView
          name={{ ios: "magnifyingglass", android: "search", web: "search" }}
          size={18}
          tintColor={colors.textMuted}
        />
        <TextInput
          accessibilityLabel="Search products"
          onChangeText={setQuery}
          placeholder="Search name or SKU"
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          value={query}
        />
      </View>
      <ScrollView
        horizontal
        contentContainerStyle={styles.categories}
        showsHorizontalScrollIndicator={false}
      >
        {categoryOptions.map((item) => {
          const selected = category === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setCategory(item.id)}
              style={[styles.chip, selected ? styles.selectedChip : null]}
            >
              <Text
                style={[styles.chipText, selected ? styles.selectedText : null]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>
          {lowStockOnly ? "Restock needed" : "All products"}
        </Text>
        <Text style={styles.listCount}>{products.length} shown</Text>
      </View>
      <View style={styles.list}>
        {products.map((product) => (
          <Pressable
            key={product.id}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${product.name}`}
            onPress={() => {
              setEditingProduct(product);
              setEditorVisible(true);
            }}
            style={styles.row}
          >
            <View style={styles.productIcon}>
              <SymbolView
                name={{
                  ios: "shippingbox",
                  android: "inventory_2",
                  web: "inventory_2",
                }}
                size={20}
                tintColor={colors.primary}
              />
            </View>
            <View style={styles.productCopy}>
              <Text numberOfLines={1} style={styles.productName}>
                {product.name}
              </Text>
              <Text style={styles.meta}>
                {product.sku} · {product.categoryName ?? "Uncategorized"}
              </Text>
            </View>
            <View style={styles.stockColumn}>
              <Text style={styles.productPrice}>
                {formatRupees(product.sellingPrice)}
              </Text>
              <Text
                style={[
                  styles.stockLabel,
                  product.quantity <= product.lowStockThreshold
                    ? styles.warningText
                    : null,
                ]}
              >
                {product.quantity} in stock
              </Text>
            </View>
          </Pressable>
        ))}
        {isLoading ? (
          <View style={styles.empty}>
            <Text style={styles.meta}>Loading local catalogue…</Text>
          </View>
        ) : null}
        {!isLoading && !products.length ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {error
                ? "Catalogue unavailable"
                : localProducts.length
                  ? "No products match"
                  : "No products yet"}
            </Text>
            <Text style={styles.meta}>
              {error ??
                (localProducts.length
                  ? "Adjust the search or category filter."
                  : "Add your first product to start building the local catalogue.")}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.sampleLabel}>SAVED ON THIS DEVICE</Text>
      {editorVisible ? (
        <ProductEditorModal
          onArchive={editingProduct ? confirmArchive : undefined}
          onClose={() => setEditorVisible(false)}
          onSave={saveProduct}
          product={editingProduct}
          visible={editorVisible}
        />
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
    gap: spacing.md,
  },
  statsRow: {
    minHeight: 78,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  statBlock: { flex: 1, gap: spacing.xs },
  statValue: {
    color: colors.text,
    fontSize: typography.size.xl,
    fontWeight: "700",
  },
  statLabel: { color: colors.textMuted, fontSize: typography.size.xs },
  statDivider: { width: 1, height: 38, backgroundColor: colors.border },
  warningText: { color: colors.warning },
  addProductButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  searchField: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    minHeight: 46,
    color: colors.text,
    fontSize: typography.size.sm,
  },
  categories: { gap: spacing.sm, paddingVertical: spacing.xs },
  chip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  selectedChip: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: typography.size.xs,
    fontWeight: "600",
  },
  selectedText: { color: colors.surface },
  listHeader: {
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  listTitle: {
    color: colors.text,
    fontSize: typography.size.md,
    fontWeight: "700",
  },
  listCount: { color: colors.textMuted, fontSize: typography.size.xs },
  list: {
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  row: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  productIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: "#EFF6FF",
  },
  productCopy: { flex: 1, minWidth: 0, gap: 4 },
  productName: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  meta: { color: colors.textMuted, fontSize: typography.size.xs },
  stockColumn: { alignItems: "flex-end", gap: 4 },
  productPrice: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "700",
  },
  stockLabel: { color: colors.textMuted, fontSize: typography.size.xs },
  empty: { alignItems: "center", padding: spacing.xl, gap: spacing.xs },
  emptyTitle: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "700",
  },
  sampleLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    textAlign: "center",
  },
});
