import { AppHeader, AppInput } from "@/components";
import { formatRupees } from "@/utils/format";
import { colors, radius, spacing, typography } from "@/theme";
import { SymbolView } from "expo-symbols";
import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import { useEffect, useRef, useState, type ElementRef } from "react";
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
import { usePosStore } from "@/store/pos.store";
import { useProductsStore } from "@/store/products.store";
import { useSalesStore } from "@/store/sales.store";
import type { PaymentMethod } from "@/types/domain";

const paymentMethods: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "bank_transfer", label: "Bank transfer" },
];

export function SalesScreen() {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const { products, isLoading, load } = useProductsStore();
  const { complete } = useSalesStore();
  const {
    lines,
    discount,
    paymentMethod,
    addProduct,
    changeQuantity,
    setDiscount,
    setPaymentMethod,
    clear,
  } = usePosStore();
  const searchRef = useRef<ElementRef<typeof TextInput>>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [amountPaidInput, setAmountPaidInput] = useState("");
  const [isCompleting, setIsCompleting] = useState(false);

  useEffect(() => {
    if (user) void load(user.uid);
  }, [load, user]);

  const categories = [
    { id: "All", label: "All" },
    ...Array.from(
      new Map(
        products
          .filter((product) => product.categoryId && product.categoryName)
          .map((product) => [
            product.categoryId!,
            { id: product.categoryId!, label: product.categoryName! },
          ]),
      ).values(),
    ),
    ...(products.some((product) => !product.categoryId)
      ? [{ id: "Uncategorized", label: "Uncategorized" }]
      : []),
  ];

  const visibleProducts = products.filter((product) => {
    const matchesCategory =
      category === "All" ||
      (product.categoryId ?? "Uncategorized") === category;
    const search = query.trim().toLowerCase();
    const matchesQuery =
      !search ||
      `${product.name} ${product.sku} ${product.barcode ?? ""}`
        .toLowerCase()
        .includes(search);
    return matchesCategory && matchesQuery;
  });
  const cartProducts = lines
    .map((line) => ({
      line,
      product: products.find((item) => item.id === line.productId),
    }))
    .filter(
      (
        item,
      ): item is {
        line: (typeof lines)[number];
        product: NonNullable<typeof item.product>;
      } => Boolean(item.product),
    );
  const itemCount = lines.reduce((total, line) => total + line.quantity, 0);
  const subtotal = cartProducts.reduce(
    (total, item) => total + item.product.sellingPrice * item.line.quantity,
    0,
  );
  const total = Math.max(0, subtotal - Math.min(discount, subtotal));
  const amountPaid = amountPaidInput.trim()
    ? Number(amountPaidInput) || 0
    : total;
  const balanceDue = Math.max(0, total - amountPaid);
  const changeDue = Math.max(0, amountPaid - total);

  async function completeSale() {
    if (!user || !itemCount || isCompleting) return;
    setIsCompleting(true);
    try {
      const receipt = await complete(user.uid, {
        idempotencyKey: randomUUID(),
        discount: Math.min(discount, subtotal),
        amountPaid,
        paymentMethod,
        items: lines.map((line) => ({
          productId: line.productId,
          quantity: line.quantity,
        })),
      });
      clear();
      setAmountPaidInput("");
      void load(user.uid).catch(() => undefined);
      router.push({
        pathname: "/receipt/[saleId]",
        params: { saleId: receipt.id },
      });
    } catch (saleError) {
      Alert.alert(
        "Sale not completed",
        saleError instanceof Error
          ? saleError.message
          : "Review the cart and try again.",
      );
    } finally {
      setIsCompleting(false);
    }
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, spacing.lg) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AppHeader title="New sale" subtitle="Find products and build a cart" />
        <View style={styles.searchRow}>
          <View style={styles.searchField}>
            <SymbolView
              name={{
                ios: "magnifyingglass",
                android: "search",
                web: "search",
              }}
              size={19}
              tintColor={colors.textMuted}
            />
            <TextInput
              ref={searchRef}
              accessibilityLabel="Search products or enter barcode"
              onChangeText={setQuery}
              placeholder="Search name, SKU or barcode"
              placeholderTextColor={colors.textMuted}
              returnKeyType="search"
              style={styles.searchInput}
              value={query}
            />
            {query ? (
              <Pressable
                accessibilityLabel="Clear search"
                onPress={() => setQuery("")}
                style={styles.clearButton}
              >
                <SymbolView
                  name={{
                    ios: "xmark.circle.fill",
                    android: "cancel",
                    web: "cancel",
                  }}
                  size={18}
                  tintColor={colors.textMuted}
                />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            accessibilityLabel="Enter barcode manually"
            accessibilityRole="button"
            onPress={() => searchRef.current?.focus()}
            style={styles.scanButton}
          >
            <SymbolView
              name={{
                ios: "barcode.viewfinder",
                android: "barcode_scanner",
                web: "barcode_scanner",
              }}
              size={21}
              tintColor={colors.primary}
            />
          </Pressable>
        </View>
        <Text style={styles.scanHint}>
          Barcode entry uses the search field. Camera scanning is not
          configured.
        </Text>

        <ScrollView
          horizontal
          contentContainerStyle={styles.categories}
          showsHorizontalScrollIndicator={false}
        >
          {categories.map((item) => {
            const selected = category === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setCategory(item.id)}
                style={[
                  styles.categoryChip,
                  selected ? styles.categorySelected : null,
                ]}
              >
                <Text
                  style={[
                    styles.categoryLabel,
                    selected ? styles.categoryLabelSelected : null,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.listHeading}>
          <Text style={styles.listTitle}>Products</Text>
          <Text style={styles.listCount}>{visibleProducts.length} items</Text>
        </View>
        <View style={styles.productList}>
          {visibleProducts.map((product) => {
            const quantityInCart =
              lines.find((line) => line.productId === product.id)?.quantity ??
              0;
            return (
              <View key={product.id} style={styles.productRow}>
                <View style={styles.productIcon}>
                  <SymbolView
                    name={{
                      ios: "pencil.tip.crop.circle",
                      android: "edit_note",
                      web: "edit_note",
                    }}
                    size={21}
                    tintColor={colors.primary}
                  />
                </View>
                <View style={styles.productCopy}>
                  <Text numberOfLines={1} style={styles.productName}>
                    {product.name}
                  </Text>
                  <Text style={styles.productMeta}>
                    {product.sku} · {product.quantity} in stock
                  </Text>
                </View>
                <View style={styles.productAction}>
                  <Text style={styles.productPrice}>
                    {formatRupees(product.sellingPrice)}
                  </Text>
                  <Pressable
                    accessibilityLabel={`Add ${product.name} to cart`}
                    accessibilityRole="button"
                    accessibilityState={{
                      disabled: quantityInCart >= product.quantity,
                    }}
                    disabled={quantityInCart >= product.quantity}
                    onPress={() => addProduct(product)}
                    style={[
                      styles.addButton,
                      quantityInCart >= product.quantity
                        ? styles.addButtonDisabled
                        : null,
                    ]}
                  >
                    <SymbolView
                      name={{ ios: "plus", android: "add", web: "add" }}
                      size={19}
                      tintColor={colors.surface}
                    />
                  </Pressable>
                </View>
              </View>
            );
          })}
          {isLoading ? (
            <View style={styles.noResults}>
              <Text style={styles.noResultsBody}>Loading local products…</Text>
            </View>
          ) : null}
          {!isLoading && visibleProducts.length === 0 ? (
            <View style={styles.noResults}>
              <Text style={styles.noResultsTitle}>
                {products.length
                  ? "No matching products"
                  : "No local products yet"}
              </Text>
              <Text style={styles.noResultsBody}>
                {products.length
                  ? "Try a different name, SKU or category."
                  : "Add products in the Products tab before starting a sale."}
              </Text>
            </View>
          ) : null}
        </View>

        {cartProducts.length ? (
          <View style={styles.cartSection}>
            <View style={styles.listHeading}>
              <Text style={styles.listTitle}>Cart</Text>
              <Text style={styles.listCount}>{itemCount} items</Text>
            </View>
            {cartProducts.map(({ product, line }) => (
              <View key={product.id} style={styles.cartRow}>
                <View style={styles.cartCopy}>
                  <Text numberOfLines={1} style={styles.productName}>
                    {product.name}
                  </Text>
                  <Text style={styles.productMeta}>
                    {formatRupees(product.sellingPrice)} each
                  </Text>
                </View>
                <View style={styles.quantityControl}>
                  <Pressable
                    accessibilityLabel={`Decrease ${product.name} quantity`}
                    onPress={() =>
                      changeQuantity(product.id, -1, product.quantity)
                    }
                    style={styles.quantityButton}
                  >
                    <SymbolView
                      name={{ ios: "minus", android: "remove", web: "remove" }}
                      size={16}
                      tintColor={colors.text}
                    />
                  </Pressable>
                  <Text style={styles.quantity}>{line.quantity}</Text>
                  <Pressable
                    accessibilityLabel={`Increase ${product.name} quantity`}
                    accessibilityState={{
                      disabled: line.quantity >= product.quantity,
                    }}
                    disabled={line.quantity >= product.quantity}
                    onPress={() =>
                      changeQuantity(product.id, 1, product.quantity)
                    }
                    style={[
                      styles.quantityButton,
                      line.quantity >= product.quantity
                        ? styles.quantityButtonDisabled
                        : null,
                    ]}
                  >
                    <SymbolView
                      name={{ ios: "plus", android: "add", web: "add" }}
                      size={16}
                      tintColor={colors.text}
                    />
                  </Pressable>
                </View>
              </View>
            ))}
            <View style={styles.cartTotals}>
              <View style={styles.cartTotalRow}>
                <Text style={styles.cartTotalLabel}>Subtotal</Text>
                <Text style={styles.cartTotalValue}>
                  {formatRupees(subtotal)}
                </Text>
              </View>
              <AppInput
                keyboardType="decimal-pad"
                label="Discount"
                onChangeText={(value) => setDiscount(Number(value) || 0)}
                placeholder="0"
                value={discount ? String(discount) : ""}
              />
              <Text style={styles.paymentLabel}>Payment method</Text>
              <View style={styles.paymentMethods}>
                {paymentMethods.map((method) => (
                  <Pressable
                    key={method.value}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: paymentMethod === method.value,
                    }}
                    onPress={() => setPaymentMethod(method.value)}
                    style={[
                      styles.paymentChip,
                      paymentMethod === method.value
                        ? styles.paymentChipSelected
                        : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.paymentChipLabel,
                        paymentMethod === method.value
                          ? styles.paymentChipLabelSelected
                          : null,
                      ]}
                    >
                      {method.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <AppInput
                keyboardType="decimal-pad"
                label="Amount paid"
                onChangeText={setAmountPaidInput}
                placeholder={String(total)}
                value={amountPaidInput}
              />
              {balanceDue > 0 ? (
                <View style={styles.cartTotalRow}>
                  <Text style={styles.balanceDueLabel}>Balance due</Text>
                  <Text style={styles.balanceDueValue}>
                    {formatRupees(balanceDue)}
                  </Text>
                </View>
              ) : changeDue > 0 ? (
                <View style={styles.cartTotalRow}>
                  <Text style={styles.cartTotalLabel}>Change</Text>
                  <Text style={styles.cartTotalValue}>
                    {formatRupees(changeDue)}
                  </Text>
                </View>
              ) : null}
              <View style={styles.cartTotalRow}>
                <Text style={styles.cartGrandLabel}>Total</Text>
                <Text style={styles.cartGrandValue}>{formatRupees(total)}</Text>
              </View>
            </View>
          </View>
        ) : null}
      </ScrollView>

      {itemCount ? (
        <View style={styles.checkoutDock}>
          <View style={styles.totalCopy}>
            <Text style={styles.totalLabel}>Total · {itemCount} items</Text>
            <Text style={styles.totalValue}>{formatRupees(total)}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={isCompleting}
            onPress={() => void completeSale()}
            style={[
              styles.checkoutButton,
              isCompleting ? styles.addButtonDisabled : null,
            ]}
          >
            <Text style={styles.checkoutLabel}>
              {isCompleting ? "Saving sale" : "Complete sale"}
            </Text>
            <SymbolView
              name={{
                ios: "arrow.right",
                android: "arrow_forward",
                web: "arrow_forward",
              }}
              size={17}
              tintColor={colors.surface}
            />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  searchRow: { flexDirection: "row", gap: spacing.sm },
  searchField: {
    minHeight: 48,
    flex: 1,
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
    minWidth: 0,
    flex: 1,
    minHeight: 46,
    color: colors.text,
    fontSize: typography.size.sm,
  },
  clearButton: {
    width: 32,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  scanButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  scanHint: {
    marginTop: -spacing.xs,
    color: colors.textMuted,
    fontSize: typography.size.xs,
  },
  categories: { gap: spacing.sm, paddingVertical: spacing.xs },
  categoryChip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  categorySelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  categoryLabel: {
    color: colors.textSecondary,
    fontSize: typography.size.xs,
    fontWeight: "600",
  },
  categoryLabelSelected: { color: colors.surface },
  listHeading: {
    minHeight: 32,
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
  productList: {
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  productRow: {
    minHeight: 76,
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
  productMeta: { color: colors.textMuted, fontSize: typography.size.xs },
  productAction: { alignItems: "flex-end", gap: spacing.xs },
  productPrice: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "700",
  },
  addButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
  },
  addButtonDisabled: { opacity: 0.4 },
  noResults: { alignItems: "center", padding: spacing.xl, gap: spacing.xs },
  noResultsTitle: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "700",
  },
  noResultsBody: {
    color: colors.textSecondary,
    fontSize: typography.size.xs,
    textAlign: "center",
  },
  cartSection: { gap: spacing.sm, paddingTop: spacing.sm },
  cartRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cartCopy: { flex: 1, minWidth: 0, gap: 3 },
  quantityControl: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  quantityButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  quantityButtonDisabled: { opacity: 0.4 },
  quantity: {
    minWidth: 18,
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "700",
    textAlign: "center",
  },
  cartTotals: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  cartTotalRow: {
    minHeight: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cartTotalLabel: { color: colors.textSecondary, fontSize: typography.size.sm },
  cartTotalValue: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  cartGrandLabel: {
    color: colors.text,
    fontSize: typography.size.md,
    fontWeight: "700",
  },
  cartGrandValue: {
    color: colors.text,
    fontSize: typography.size.md,
    fontWeight: "700",
  },
  paymentLabel: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  paymentMethods: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  paymentChip: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  paymentChipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  paymentChipLabel: {
    color: colors.textSecondary,
    fontSize: typography.size.xs,
    fontWeight: "600",
  },
  paymentChipLabelSelected: { color: colors.surface },
  balanceDueLabel: {
    color: colors.danger,
    fontSize: typography.size.sm,
    fontWeight: "700",
  },
  balanceDueValue: {
    color: colors.danger,
    fontSize: typography.size.sm,
    fontWeight: "700",
  },
  checkoutDock: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  totalCopy: { flex: 1, gap: 3 },
  totalLabel: { color: colors.textMuted, fontSize: typography.size.xs },
  totalValue: {
    color: colors.text,
    fontSize: typography.size.lg,
    fontWeight: "700",
  },
  checkoutButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  checkoutLabel: {
    color: colors.surface,
    fontSize: typography.size.sm,
    fontWeight: "700",
  },
});
