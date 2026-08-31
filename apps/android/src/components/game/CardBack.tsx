import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { memo } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { getCardBackTheme } from "@/theme/gameAppearance";

interface CardBackProps {
  themeId?: string;
  width: number;
  style?: StyleProp<ViewStyle>;
  elevated?: boolean;
}

function CardBackComponent({ themeId = "emerald-bt", width, style, elevated = true }: CardBackProps) {
  const palette = getCardBackTheme(themeId);
  const height = width * 1.4;
  const compact = width < 28;
  return (
    <View
      accessibilityLabel={`${palette.name} card back`}
      style={[
        styles.root,
        elevated && styles.elevated,
        { width, height, borderRadius: Math.max(4, width * 0.1), borderColor: palette.edge },
        style
      ]}
    >
      <LinearGradient colors={palette.face} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[styles.inner, { borderColor: palette.inner }]}>
        <View style={[styles.innerFrame, { borderColor: palette.edge }]} />
        <View style={[styles.diamond, styles.diamondTop, { borderColor: palette.pattern }]} />
        <View style={[styles.diamond, styles.diamondBottom, { borderColor: palette.pattern }]} />
        <View style={[styles.axis, styles.axisHorizontal, { backgroundColor: palette.pattern }]} />
        <View style={[styles.axis, styles.axisVertical, { backgroundColor: palette.pattern }]} />
        <View style={[styles.ornamentRing, { borderColor: palette.pattern }]} />
        <View style={[styles.medallion, { borderColor: palette.edge, backgroundColor: palette.face[1] }]}>
          {!compact && <MaterialCommunityIcons name="crown" size={Math.max(7, width * 0.18)} color={palette.mark} />}
          <Text style={[styles.mark, { color: palette.mark, fontSize: Math.max(6, width * 0.2) }]}>BT</Text>
        </View>
        <View style={[styles.corner, styles.cornerTL, { backgroundColor: palette.pattern }]} />
        <View style={[styles.corner, styles.cornerTR, { backgroundColor: palette.pattern }]} />
        <View style={[styles.corner, styles.cornerBL, { backgroundColor: palette.pattern }]} />
        <View style={[styles.corner, styles.cornerBR, { backgroundColor: palette.pattern }]} />
      </View>
      <LinearGradient pointerEvents="none" colors={["rgba(255,255,255,0.2)", "rgba(255,255,255,0)"]} style={styles.gloss} />
    </View>
  );
}

export const CardBack = memo(CardBackComponent);

const styles = StyleSheet.create({
  root: { overflow: "hidden", borderWidth: 1.2, backgroundColor: "#062b20", padding: 2 },
  elevated: { shadowColor: "#000000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.34, shadowRadius: 4, elevation: 4 },
  inner: { flex: 1, overflow: "hidden", borderRadius: 3, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  innerFrame: { ...StyleSheet.absoluteFill, margin: 2.5, borderRadius: 2, borderWidth: 0.6, opacity: 0.62 },
  diamond: { position: "absolute", width: "56%", aspectRatio: 1, borderWidth: 1, transform: [{ rotate: "45deg" }], opacity: 0.58 },
  diamondTop: { top: "-31%" },
  diamondBottom: { bottom: "-31%" },
  axis: { position: "absolute", opacity: 0.24 },
  axisHorizontal: { left: "8%", right: "8%", top: "50%", height: 0.7 },
  axisVertical: { top: "7%", bottom: "7%", left: "50%", width: 0.7 },
  ornamentRing: { position: "absolute", width: "72%", aspectRatio: 1, borderRadius: 999, borderWidth: 0.8, opacity: 0.44 },
  medallion: { minWidth: "50%", aspectRatio: 0.9, borderRadius: 999, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 1, zIndex: 2 },
  mark: { fontWeight: "900", letterSpacing: 0.4, lineHeight: 11 },
  corner: { position: "absolute", width: 3, height: 3, transform: [{ rotate: "45deg" }], opacity: 0.8 },
  cornerTL: { left: 3, top: 3 },
  cornerTR: { right: 3, top: 3 },
  cornerBL: { left: 3, bottom: 3 },
  cornerBR: { right: 3, bottom: 3 },
  gloss: { position: "absolute", left: 0, right: 0, top: 0, height: "34%" }
});
