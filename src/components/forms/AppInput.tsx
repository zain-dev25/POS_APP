import { colors, radius, spacing, typography } from "@/theme";
import type { ReactNode } from "react";
import { useState } from "react";
import {
    StyleSheet,
    Text,
    TextInput,
    View,
    type TextInputProps,
} from "react-native";

type AppInputProps = Omit<TextInputProps, "style"> & {
  label: string;
  hint?: string;
  error?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
};

export function AppInput({
  label,
  hint,
  error,
  leading,
  trailing,
  onBlur,
  onFocus,
  ...inputProps
}: AppInputProps) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.inputShell,
          isFocused ? styles.focused : null,
          error ? styles.invalid : null,
        ]}
      >
        {leading}
        <TextInput
          accessibilityLabel={label}
          {...inputProps}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          placeholderTextColor={colors.textMuted}
          style={styles.input}
        />
        {trailing}
      </View>
      {error || hint ? (
        <Text style={[styles.helper, error ? styles.error : null]}>
          {error ?? hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.xs,
  },
  label: {
    color: colors.text,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  inputShell: {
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
  focused: {
    borderColor: colors.primary,
  },
  invalid: {
    borderColor: colors.danger,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: typography.size.md,
  },
  helper: {
    color: colors.textMuted,
    fontSize: typography.size.xs,
  },
  error: {
    color: colors.danger,
  },
});
