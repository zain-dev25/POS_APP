import { colors, radius, spacing, typography } from "@/theme";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

type StatCardProps = {
  label: string;
  value: string;
  caption?: string;
  icon?: ReactNode;
};

export function StatCard({ label, value, caption, icon }: StatCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Text style={styles.label}>{label}</Text>
        {icon ? <View style={styles.icon}>{icon}</View> : null}
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={styles.value}>
        {value}
      </Text>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 112,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  heading: {
    minHeight: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  label: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: typography.size.sm,
    fontWeight: "500",
  },
  icon: {
    alignItems: "center",
    justifyContent: "center",
  },
  value: {
    marginTop: spacing.md,
    color: colors.text,
    fontSize: typography.size.xl,
    fontWeight: "700",
  },
  caption: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.size.xs,
  },
});
