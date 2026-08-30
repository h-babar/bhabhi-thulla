import type { TextStyle, ViewStyle } from "react-native";

export const colors = {
  ink: "#020806",
  inkRaised: "#07130f",
  panel: "rgba(4, 18, 14, 0.9)",
  panelSoft: "rgba(8, 29, 22, 0.74)",
  feltDeep: "#073b2b",
  felt: "#08734f",
  feltLight: "#18a66f",
  emerald: "#38e29f",
  emeraldSoft: "#91f2ca",
  gold: "#e8c45a",
  goldBright: "#ffe38a",
  ivory: "#fffaf0",
  ivoryMuted: "#d9e2dc",
  red: "#c73538",
  blackSuit: "#121a23",
  danger: "#ef6c84",
  cyan: "#44d9de",
  line: "rgba(232, 196, 90, 0.35)",
  whiteLine: "rgba(255, 255, 255, 0.12)",
  shadow: "rgba(0, 0, 0, 0.62)"
} as const;

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  panel: 24,
  pill: 999
} as const;

export const type = {
  label: {
    color: colors.ivoryMuted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
    textTransform: "uppercase"
  } satisfies TextStyle,
  body: {
    color: colors.ivory,
    fontSize: 15,
    fontWeight: "600"
  } satisfies TextStyle,
  title: {
    color: colors.ivory,
    fontSize: 28,
    fontWeight: "900"
  } satisfies TextStyle
} as const;

export const glassPanel: ViewStyle = {
  backgroundColor: colors.panel,
  borderColor: colors.whiteLine,
  borderWidth: 1,
  shadowColor: "#000000",
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.32,
  shadowRadius: 18,
  elevation: 8
};

export const motion = {
  quick: 140,
  card: 220,
  settle: 320,
  cinematic: 760
} as const;

export const touchTarget = 48;
