export const colors = {
  primary: "#2563EB",
  primaryPressed: "#1D4ED8",
  background: "#F8FAFC",
  surface: "#FFFFFF",
  text: "#0F172A",
  textSecondary: "#64748B",
  textMuted: "#64748B",
  border: "#E2E8F0",
  success: "#10B981",
  successSurface: "#F0FDF4",
  warning: "#F59E0B",
  warningSurface: "#FFFBEB",
  danger: "#EF4444",
  dangerSurface: "#FEF2F2",
  info: "#0369A1",
  infoSurface: "#F0F9FF",
  disabled: "#CBD5E1",
} as const;

export type AppColor = keyof typeof colors;
