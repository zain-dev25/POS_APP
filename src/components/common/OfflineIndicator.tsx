import { colors, radius, spacing, typography } from "@/theme";
import { StyleSheet, Text, View } from "react-native";

type OfflineIndicatorProps = {
  visible?: boolean;
  label?: string;
};

export function OfflineIndicator({
  visible = true,
  label = "Offline mode",
}: OfflineIndicatorProps) {
  if (!visible) return null;

  return (
    <View accessibilityRole="text" style={styles.container}>
      <View style={styles.dot} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 32,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.warningSurface,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.warning,
  },
  label: {
    color: colors.warning,
    fontSize: typography.size.xs,
    fontWeight: "600",
  },
});
