import {useTableAccess} from "@/store/useTableAccess";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState, Image, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { ArenaEnvironment } from "@/components/game/ArenaEnvironment";
import { useAppearanceStore } from "@/store/appearanceStore";
import { useNativeAuthStore } from "@/store/authStore";
import { atmosphereTint, getTableAtmosphere } from "@/theme/tableAtmosphere";

/** One shared room treatment across the lobby, Events and account screens. */
export function ArenaAmbient() {
  const quality = useAppearanceStore(state => state.effectsQuality);
  const atmosphereId = useTableAccess().id;
  const preferenceReducedMotion = useNativeAuthStore(state => state.profile?.preferences.reducedMotion ?? state.guest?.preferences.reducedMotion ?? false);
  const systemReducedMotion = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const preset = getTableAtmosphere(atmosphereId);

  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));
  useEffect(() => {
    const listener = AppState.addEventListener("change", state => setForeground(state === "active"));
    return () => listener.remove();
  }, []);

  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={styles.layer}>
    <Image accessible={false} source={require("../../../assets/arena-sanctum-v6.png")} resizeMode="cover" fadeDuration={0} style={[StyleSheet.absoluteFill, styles.roomArt]} />
    <LinearGradient colors={["rgba(3,10,18,0.1)", "rgba(3,11,20,0.34)", "rgba(3,9,17,0.58)"]} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
    {quality !== "off" && preset.kind !== "none" && <>
      <LinearGradient colors={[atmosphereTint(preset.primary, 0.15), atmosphereTint(preset.primary, 0)]} start={{ x: 0, y: 0 }} end={{ x: 0.75, y: 1 }} style={styles.topLight} />
      <LinearGradient colors={[atmosphereTint(preset.secondary, 0), atmosphereTint(preset.secondary, 0.1)]} start={{ x: 0.1, y: 0 }} end={{ x: 1, y: 1 }} style={styles.sideLight} />
      {focused && foreground && <View style={styles.motionRoom}><ArenaEnvironment id={atmosphereId} quality={quality} reducedMotion={preferenceReducedMotion || systemReducedMotion} /></View>}
    </>}
    <View style={styles.headerLine} />
    <View style={styles.corner}><View style={styles.cornerInner} /></View>
  </View>;
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, overflow: "hidden" },
  roomArt: { opacity: 0.36 },
  motionRoom: { ...StyleSheet.absoluteFill, opacity: 0.68 },
  topLight: { position: "absolute", top: 0, left: 0, width: "74%", height: "54%" },
  sideLight: { ...StyleSheet.absoluteFill },
  headerLine: { position: "absolute", left: "17%", right: "17%", top: 0, height: 1, backgroundColor: "rgba(239,198,126,0.3)" },
  corner: { position: "absolute", right: -95, top: -105, width: 310, height: 310, borderRadius: 155, borderWidth: 1, borderColor: "rgba(121,198,212,0.12)" },
  cornerInner: { ...StyleSheet.absoluteFill, margin: 14, borderRadius: 150, borderWidth: 1, borderColor: "rgba(235,192,115,0.09)" }
});
