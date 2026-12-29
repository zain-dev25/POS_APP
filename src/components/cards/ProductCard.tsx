import { colors, radius, spacing, typography } from "@/theme";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

type ProductCardProps = {
  name: string;
  sku: string;
  price: string;
  stockLabel: string;
  icon?: ReactNode;
  onPress?: () => void;
};

export function ProductCard({
  name,
  sku,
  price,
  stockLabel,
  icon,
  onPress,
}: ProductCardProps) {
  const content = (
    <>
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <View style={styles.details}>
        <Text numberOfLines={1} style={styles.name}>
          {name}
        </Text>
        <Text style={styles.sku}>{sku}</Text>
        <Text style={styles.stock}>{stockLabel}</Text>
      </View>
      <Text style={styles.price}>{price}</Text>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={styles.card}>{content}</View>;
}

const styles = StyleSheet.create({
  card: {
    minHeight: 88,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.78,
  },
  icon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: colors.infoSurface,
  },
  details: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    color: colors.text,
    fontSize: typography.size.md,
    fontWeight: "600",
  },
  sku: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.size.xs,
  },
  stock: {
    marginTop: spacing.xs,
    color: colors.textSecondary,
    fontSize: typography.size.sm,
  },
  price: {
    color: colors.text,
    fontSize: typography.size.md,
    fontWeight: "700",
  },
});
