import type { TextStyle, ViewStyle } from "react-native";

export const colors = {
  ink: "#07131F",
  inkRaised: "#174756",
  panel: "#205568",
  panelSoft: "#2B6879",
  feltDeep: "#09382F",
  felt: "#145B47",
  feltLight: "#277C61",
  emerald: "#75DCC6",
  emeraldSoft: "#C0EEE3",
  gold: "#EDBF78",
  goldBright: "#FFE3AB",
  ivory: "#FFF8EB",
  ivoryMuted: "#C8E2E7",
  red: "#c73538",
  blackSuit: "#14252E",
  danger: "#FFD3D8",
  cyan: "#9DDDD7",
  line: "rgba(255, 225, 164, 0.4)",
  whiteLine: "rgba(184, 232, 226, 0.27)",
  shadow: "rgba(0, 0, 0, 0.4)"
} as const;

export const arenaPalette = {
  screen: ["#0D3038", "#081D2A", "#050F19"],
  header: ["#10383C", "#102C37", "#081A27"],
  wash: ["rgba(115,237,215,0.08)", "rgba(96,205,223,0)", "rgba(249,199,100,0.08)"]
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
  panel: 20,
  pill: 999
} as const;

export const type = {
  label: {
    color: colors.ivoryMuted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.8,
    textTransform: "uppercase"
  } satisfies TextStyle,
  body: {
    color: colors.ivory,
    fontSize: 15,
    fontWeight: "500"
  } satisfies TextStyle,
  title: {
    color: colors.ivory,
    fontSize: 28,
    fontWeight: "800"
  } satisfies TextStyle
} as const;

export const glassPanel: ViewStyle = {
  backgroundColor: "rgba(36,87,105,0.94)",
  borderColor: "rgba(158,221,215,0.43)",
  borderWidth: 1,
  borderTopColor: "rgba(203,245,231,0.62)",
  borderBottomColor: "rgba(19,62,81,0.95)",
  borderBottomWidth: 2,
  shadowColor: "#123D4C",
  shadowOffset: { width: 0, height: 5 },
  shadowOpacity: 0.2,
  shadowRadius: 12,
  elevation: 3
};

export const motion = {
  quick: 140,
  card: 220,
  settle: 320,
  cinematic: 760
} as const;

export const touchTarget = 48;
