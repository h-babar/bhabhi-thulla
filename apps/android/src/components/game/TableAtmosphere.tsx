import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import type { TableEffectsQuality } from "@/theme/gameAppearance";
import { atmosphereTint, DEFAULT_ATMOSPHERE, getAtmosphereRenderProfile, getTableAtmosphere } from "@/theme/tableAtmosphere";

interface TableAtmosphereProps {
  id?: string;
  width: number;
  height: number;
  quality?: TableEffectsQuality;
  reducedMotion?: boolean;
  active?: boolean;
}

/** Environment-specific inlays sit on the rail, outside the chosen playing felt. */
function TableAtmosphereComponent({ id = DEFAULT_ATMOSPHERE, width, height, quality = "high", reducedMotion = false, active = true }: TableAtmosphereProps) {
  const systemReducedMotion = useReducedMotion();
  const preset = getTableAtmosphere(id);
  const profile = getAtmosphereRenderProfile(id, quality, reducedMotion || systemReducedMotion);
  const railEnabled = profile.enabled && preset.surfaceMode === "felt";
  const light = useRef(new Animated.Value(0)).current;
  const [foreground, setForeground] = useState(AppState.currentState !== "background" && AppState.currentState !== "inactive");

  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => setForeground(state === "active"));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    light.setValue(0);
    if (!railEnabled || !profile.animated || !foreground || !active) return;
    const motion = Animated.loop(Animated.timing(light, { toValue: 1, duration: preset.kind === "mist" ? 18_000 : preset.kind === "aurora" ? 24_000 : preset.kind === "embers" ? 14_000 : 12_000, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }));
    motion.start();
    return () => { motion.stop(); light.stopAnimation(); };
  }, [light, railEnabled, profile.animated, preset.id, foreground, active]);

  if (!railEnabled) return null;
  const small = width < 180;
  const lip = small ? 2 : 5;
  const radius = height / 2 + lip;
  const glow = profile.animated ? light.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.66, 1, 0.66] }) : 0.8;
  const segments = quality === "high" ? [19, 35, 65, 81] : [23, 77];
  const organic = preset.kind === "mist";
  const frosted = preset.kind === "aurora";
  const brass = preset.kind === "embers";

  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" testID={`table-atmosphere-${preset.id}`} style={[styles.layer, { left: -lip, right: -lip, top: -lip, bottom: -lip, borderRadius: radius }]}>
    <View style={[styles.trace, { borderRadius: radius, borderColor: atmosphereTint(preset.secondary, 0.2 * profile.intensity) }]} />
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: glow }]}>
      {segments.map((left, index) => <View key={left} style={[styles.emitterPair, { left: `${left}%`, width: small ? 9 : Math.max(16, width * 0.045), top: 0, bottom: 0 }]}>
        {[false, true].map(bottom => <View key={String(bottom)} testID={`rail-${organic ? "leaf" : frosted ? "ice" : brass ? "brass" : "light"}`} style={[styles.emitter, bottom ? { bottom: lip + 5 } : { top: lip + 5 }, { height: small ? 1 : organic || brass ? 3 : 2, backgroundColor: index % 2 ? preset.secondary : preset.primary, opacity: organic ? 0.62 : 0.85 }]}>
          {!small && !organic && <LinearGradient colors={[atmosphereTint(index % 2 ? preset.secondary : preset.primary, 0), atmosphereTint(index % 2 ? preset.secondary : preset.primary, brass ? 0.1 : 0.18), atmosphereTint(index % 2 ? preset.secondary : preset.primary, 0)]} style={styles.bloom} />}
          {!small && !organic && <View style={styles.emitterCore} />}
          {organic && <View style={[styles.leafInlay, { backgroundColor: preset.primary, borderColor: preset.secondary }]} />}
          {frosted && <View style={[styles.iceInlay, { backgroundColor: preset.primary }]} />}
          {brass && <View style={[styles.brassInlay, { borderColor: preset.primary }]} />}
        </View>)}
      </View>)}
      {[false, true].map(right => <View key={String(right)} style={[styles.sideLight, { top: height * 0.38, height: height * 0.23, width: small ? 1 : organic ? 1 : 2, backgroundColor: preset.secondary, opacity: organic || brass ? 0.3 : 0.6 }, right ? { right: lip + 4 } : { left: lip + 4 }]} />)}
    </Animated.View>
    {!small && <>
      <View style={[styles.cornerGlint, { left: width * 0.1, top: height * 0.15, backgroundColor: atmosphereTint(preset.primary, 0.7) }]} />
      <View style={[styles.cornerGlint, { right: width * 0.1, bottom: height * 0.15, backgroundColor: atmosphereTint(preset.secondary, 0.65) }]} />
    </>}
  </View>;
}

export const TableAtmosphere = memo(TableAtmosphereComponent);

const styles = StyleSheet.create({
  layer: { position: "absolute", zIndex: 2, overflow: "visible" },
  trace: { ...StyleSheet.absoluteFill, borderWidth: 0.75 },
  emitterPair: { position: "absolute", marginLeft: -8 },
  emitter: { position: "absolute", left: 0, right: 0, borderRadius: 3 },
  emitterCore: { position: "absolute", top: 0, left: "18%", right: "18%", height: 1, backgroundColor: "rgba(255,250,221,0.84)" },
  leafInlay: { position: "absolute", width: 9, height: 4, borderRadius: 6, borderTopLeftRadius: 0, borderWidth: 0.5, left: "38%", top: -1, transform: [{ rotate: "-22deg" }] },
  iceInlay: { position: "absolute", width: 4, height: 4, left: "44%", top: -1, transform: [{ rotate: "45deg" }] },
  brassInlay: { position: "absolute", left: "38%", width: 8, height: 5, top: -1, borderWidth: 0.8, borderRadius: 1, backgroundColor: "#5C3A24" },
  bloom: { position: "absolute", left: -14, right: -14, top: -10, bottom: -10, borderRadius: 15 },
  sideLight: { position: "absolute", borderRadius: 3, opacity: 0.6 },
  cornerGlint: { position: "absolute", height: 1, width: 24, transform: [{ rotate: "-42deg" }], opacity: 0.7 }
});
