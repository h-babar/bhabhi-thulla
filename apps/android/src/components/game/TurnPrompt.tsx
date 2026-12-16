import {Phrase} from "@/store/language";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { useSceneControls } from "@/components/game/SceneControls";

interface TurnPromptProps {
  active: boolean;
  turnKey: string;
  compact: boolean;
  selected: boolean;
  playTaps: 1 | 2;
  vibrationEnabled: boolean;
  left: number;
  bottom: number;
}

export function TurnPrompt({ active, turnKey, compact, selected, playTaps, vibrationEnabled, left, bottom }: TurnPromptProps) {
  const scene = useSceneControls();
  const announced = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!active || announced.current === turnKey) return;
    announced.current = turnKey;
    if (vibrationEnabled && AppState.currentState === "active") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    }
  }, [active, turnKey, vibrationEnabled]);

  if (!active || !compact) return null;
  // A visual pointer beside the controls. The HUD owns the single screen-reader
  // announcement; this decoration never consumes a tap or obscures a card.
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.root, { left, bottom }, scene && { borderColor: scene.accent, borderTopLeftRadius: scene.radius, borderTopRightRadius: scene.radius + 5, borderBottomLeftRadius: scene.radius + 5, borderBottomRightRadius: scene.radius, shadowColor: scene.base[2] }]}>
    <LinearGradient colors={scene?.base ?? ["#335866", "#142F41", "#081A2B"]} locations={[0, 0.42, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.5, y: 1 }} style={styles.panel}>
      <View pointerEvents="none" style={[styles.innerFrame, scene && { borderColor: scene.border }]} />
      <View pointerEvents="none" style={[styles.topLight, scene && { backgroundColor: scene.accent }]} />
      <View style={[styles.icon, scene && { backgroundColor: scene.primary[1], borderColor: scene.accent, borderRadius: scene.radius, borderTopLeftRadius: scene.radius, borderTopRightRadius: scene.radius, borderBottomLeftRadius: scene.radius, borderBottomRightRadius: scene.radius }]}><MaterialCommunityIcons name={selected ? "check-bold" : "gesture-tap"} size={19} color={scene?.primaryInk ?? "#142836"} /></View>
      <View><Text style={[styles.title, scene && { color: scene.accent }]}><Phrase label={"YOUR TURN"}/></Text><Text style={[styles.hint, scene && { color: scene.muted }]}>{selected ? "Tap again to play" : playTaps === 2 ? "Tap twice to play" : "Tap a card to play"}</Text></View>
    </LinearGradient>
  </View>;
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 73, borderTopLeftRadius: 3, borderTopRightRadius: 13, borderBottomLeftRadius: 13, borderBottomRightRadius: 3, borderWidth: 1, borderColor: "#BB995D", borderBottomWidth: 3, overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.42, shadowRadius: 8, elevation: 7 },
  panel: { minHeight: 44, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", gap: 9 },
  innerFrame: { ...StyleSheet.absoluteFill, margin: 3, borderTopRightRadius: 8, borderBottomLeftRadius: 8, borderWidth: 1, borderColor: "rgba(160,216,225,0.18)" },
  topLight: { position: "absolute", top: 1, left: 15, right: 15, height: 1, backgroundColor: "#B5DADE", opacity: 0.5 },
  icon: { width: 27, height: 27, borderTopLeftRadius: 2, borderTopRightRadius: 8, borderBottomLeftRadius: 8, borderBottomRightRadius: 2, backgroundColor: "#E4C07A", borderWidth: 1, borderColor: "#FFF0BF", alignItems: "center", justifyContent: "center" },
  title: { color: "#FFE1A4", fontSize: 12, lineHeight: 16, fontWeight: "900", letterSpacing: 1.4 },
  hint: { color: "#D8E6ED", fontSize: 10, lineHeight: 13, fontWeight: "600" }
});
