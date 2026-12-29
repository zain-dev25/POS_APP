import { colors, spacing, typography } from "@/theme";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

export type BottomNavigationItem = {
  key: string;
  label: string;
  icon: ReactNode;
  accessibilityLabel?: string;
};

type BottomNavigationProps = {
  items: BottomNavigationItem[];
  activeKey: string;
  onSelect: (key: string) => void;
};

export function BottomNavigation({
  items,
  activeKey,
  onSelect,
}: BottomNavigationProps) {
  return (
    <View accessibilityRole="tablist" style={styles.container}>
      {items.map((item) => {
        const isSelected = item.key === activeKey;

        return (
          <Pressable
            key={item.key}
            accessibilityLabel={item.accessibilityLabel ?? item.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(item.key)}
            style={styles.item}
          >
            <View style={[styles.icon, isSelected ? styles.activeIcon : null]}>
              {item.icon}
            </View>
            <Text
              numberOfLines={1}
              style={[styles.label, isSelected ? styles.activeLabel : null]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "stretch",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  item: {
    flex: 1,
    minWidth: 48,
    minHeight: 64,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  icon: {
    minWidth: 24,
    minHeight: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  activeIcon: {
    opacity: 1,
  },
  label: {
    maxWidth: "100%",
    color: colors.textMuted,
    fontSize: typography.size.xs,
  },
  activeLabel: {
    color: colors.primary,
    fontWeight: "700",
  },
});
