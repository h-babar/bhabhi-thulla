import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useSceneControls } from "@/components/game/SceneControls";

type ArenaTone = "steel" | "cyan" | "gold";
const FINISH = {
  steel: { edge: "#7CBBBF", colors: ["#317080", "#2E6C80", "#24566D"] as const, accent: "#B8E8E2", ink: "#F0FFFA" },
  cyan: { edge: "#9DE8D6", colors: ["#28757B", "#246A77", "#205D71"] as const, accent: "#C5FFEE", ink: "#E7FFFA" },
  gold: { edge: "#FFE1A4", colors: ["#FFE9B1", "#EDBF78", "#D5A354"] as const, accent: "#FFF6D8", ink: "#233E4B" }
};

/** Shared metal finish. The frame stays inside its touch target. */
export function ArenaPlate({ tone = "steel", children, style }: { tone?: ArenaTone; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const scene = useSceneControls();
  const finish = scene ? { colors: tone === "gold" ? scene.primary : scene.base, edge: scene.border, accent: scene.accent, ink: tone === "gold" ? scene.primaryInk : scene.foreground } : FINISH[tone];
  const shape = scene ? { borderTopLeftRadius: scene.radius, borderBottomRightRadius: scene.radius, borderTopRightRadius: scene.motif === "circuit" || scene.motif === "crystal" ? 3 : scene.radius + 5, borderBottomLeftRadius: scene.motif === "circuit" || scene.motif === "crystal" ? 3 : scene.radius + 5 } : undefined;
  return <LinearGradient colors={finish.colors} locations={[0, 0.46, 1]} style={[styles.plate, shape, { borderColor: finish.edge }, style]}>
    <View pointerEvents="none" style={[styles.inset, { borderColor: tone === "gold" ? "rgba(255,248,218,0.4)" : "rgba(184,232,226,0.27)" }]} />
    <LinearGradient pointerEvents="none" colors={["rgba(255,255,255,0.06)", "rgba(255,255,255,0)"]} style={styles.polish} />
    <View pointerEvents="none" style={[styles.topEdge, { backgroundColor: finish.accent }]} />
    <View pointerEvents="none" style={[styles.corner, styles.cornerLeft, { borderColor: finish.accent }]} />
    <View pointerEvents="none" style={[styles.corner, styles.cornerRight, { borderColor: finish.accent }]} />
    {scene?.motif === "crystal" && <View pointerEvents="none" style={[styles.crystalCut, { borderColor: finish.accent }]} />}
    {scene?.motif === "carved" && <View pointerEvents="none" style={[styles.carvedLine, { borderColor: finish.accent }]} />}
    {scene?.motif === "circuit" && <View pointerEvents="none" style={[styles.circuit, { backgroundColor: finish.accent }]} />}
    {children}
  </LinearGradient>;
}

export function ArenaControl({ label, accessibilityLabel, icon, compact = false, disabled = false, active = false, tone = "steel", onHold,onPress, style, children }: {
  label?: string;
  accessibilityLabel?: string;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  compact?: boolean;
  disabled?: boolean;
  active?: boolean;
  tone?: ArenaTone;
  onHold?:(down:boolean)=>void;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const scene = useSceneControls();
  const effectiveTone = active ? "cyan" : tone;
  const finish = scene ? { ink: effectiveTone === "gold" ? scene.primaryInk : scene.foreground } : FINISH[effectiveTone];
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled, selected: active }} disabled={disabled} onPressIn={()=>onHold?.(true)} onPressOut={()=>onHold?.(false)} onPress={onHold?undefined:onPress}
    style={({ pressed }) => [styles.control, scene && { backgroundColor: scene.base[2], shadowColor: scene.accent, borderRadius: scene.radius }, compact && styles.compact, style, disabled && styles.disabled, pressed && styles.pressed]}>
    <ArenaPlate tone={effectiveTone} style={[styles.content, compact && styles.contentCompact]}>
      {icon && <MaterialCommunityIcons name={icon} size={compact ? 19 : 20} color={finish.ink} />}
      {label && <Text numberOfLines={1} style={[styles.label, compact && styles.labelCompact, { color: finish.ink }]}>{label}</Text>}
      {children}
      {active && <View style={styles.status} />}
    </ArenaPlate>
  </Pressable>;
}

const styles = StyleSheet.create({
  control: { minWidth: 68, height: 48, borderRadius: 12, backgroundColor: "#143E51", paddingBottom: 3, shadowColor: "#123D4C", shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 5 },
  compact: { width: 44, minWidth: 44, height: 44 },
  plate: { overflow: "hidden", borderWidth: 1, borderTopLeftRadius: 4, borderTopRightRadius: 12, borderBottomRightRadius: 4, borderBottomLeftRadius: 12 },
  content: { flex: 1, paddingHorizontal: 11, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 7 },
  contentCompact: { paddingHorizontal: 3, gap: 0 },
  inset: { ...StyleSheet.absoluteFill, margin: 3, borderWidth: 1, borderTopLeftRadius: 2, borderTopRightRadius: 8, borderBottomRightRadius: 2, borderBottomLeftRadius: 8 },
  polish: { position: "absolute", left: 0, right: 0, top: 0, height: "48%" },
  topEdge: { position: "absolute", left: 12, right: 12, height: 1, top: 1, opacity: 0.7 },
  corner: { position: "absolute", width: 5, height: 5, opacity: 0.66 },
  cornerLeft: { left: 5, bottom: 5, borderLeftWidth: 1, borderBottomWidth: 1 },
  cornerRight: { right: 5, top: 5, borderRightWidth: 1, borderTopWidth: 1 },
  crystalCut: { position: "absolute", top: 5, right: 5, width: 9, height: 9, borderTopWidth: 1, borderRightWidth: 1, transform: [{ rotate: "-8deg" }], opacity: 0.5 },
  carvedLine: { position: "absolute", left: 7, right: 7, bottom: 5, height: 3, borderBottomWidth: 1, borderRadius: 4, opacity: 0.35 },
  circuit: { position: "absolute", left: 7, bottom: 6, width: 13, height: 1, opacity: 0.7 },
  label: { fontSize: 10, fontWeight: "800", letterSpacing: 0.65, flexShrink: 1 },
  labelCompact: { display: "none" },
  status: { position: "absolute", bottom: 4, width: 12, height: 2, borderRadius: 1, backgroundColor: "#94F5D9" },
  disabled: { opacity: 0.45, shadowOpacity: 0 },
  pressed: { transform: [{ translateY: 2 }, { scale: 0.97 }], shadowOpacity: 0.1 }
});
