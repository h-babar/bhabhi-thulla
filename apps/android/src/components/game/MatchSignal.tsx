import { useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useAppearanceStore } from "@/store/appearanceStore";

export function MatchSignal({ active, reducedMotion = false }: { active: boolean; reducedMotion?: boolean }) {
  const phase = useRef(new Animated.Value(0)).current;
  const quality = useAppearanceStore(state => state.effectsQuality);
  const systemReduced = useReducedMotion();
  const [foreground, setForeground] = useState(AppState.currentState !== "background");
  useEffect(() => { const listener = AppState.addEventListener("change", state => setForeground(state === "active")); return () => listener.remove(); }, []);
  useEffect(() => {
    phase.stopAnimation();
    if (!active || !foreground || reducedMotion || systemReduced || quality !== "high") return;
    const animation = Animated.loop(Animated.timing(phase, { toValue: 1, duration: 8_000, easing: Easing.linear, useNativeDriver: true }));
    animation.start();
    return () => animation.stop();
  }, [active, foreground, phase, quality, reducedMotion, systemReduced]);
  if (quality === "off") return null;
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={styles.layer}>
    <View style={styles.track} />
    <Animated.View style={[styles.arc, { borderTopColor: active ? "#93E7E4" : "#F0CB85", transform: [{ rotate: phase.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }]} />
    {[0, 90, 180, 270].map(angle => <View key={angle} style={[styles.axis, { transform: [{ rotate: `${angle}deg` }] }]}><View style={styles.notch} /></View>)}
  </View>;
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, margin: -8 },
  track: { ...StyleSheet.absoluteFill, borderRadius: 999, borderWidth: 1, borderColor: "rgba(122,197,212,0.24)" },
  arc: { ...StyleSheet.absoluteFill, margin: -2, borderRadius: 999, borderWidth: 2, borderColor: "transparent" },
  axis: { ...StyleSheet.absoluteFill, alignItems: "center" },
  notch: { width: 3, height: 6, backgroundColor: "#B49869", borderRadius: 1, marginTop: -2 }
});
