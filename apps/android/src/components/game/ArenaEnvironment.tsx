import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, StyleSheet, useWindowDimensions, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import type { TableEffectsQuality } from "@/theme/gameAppearance";
import { atmosphereTint, DEFAULT_ATMOSPHERE, getAtmosphereRenderProfile, getTableAtmosphere } from "@/theme/tableAtmosphere";

export interface ArenaEnvironmentProps {
  id?: string;
  quality?: TableEffectsQuality;
  reducedMotion?: boolean;
  active?: boolean;
  width?: number;
  height?: number;
  preview?: boolean;
}

/** Effects are clipped to the outer fifths: no particle can cross the card area. */
function ArenaEnvironmentComponent({ id = DEFAULT_ATMOSPHERE, quality = "high", reducedMotion = false, active = true, width: suppliedWidth, height: suppliedHeight, preview = false }: ArenaEnvironmentProps) {
  const window = useWindowDimensions();
  const width = suppliedWidth ?? window.width;
  const height = suppliedHeight ?? window.height;
  const systemReducedMotion = useReducedMotion();
  const preset = getTableAtmosphere(id);
  const profile = getAtmosphereRenderProfile(id, quality, reducedMotion || systemReducedMotion);
  const cycle = useRef(new Animated.Value(0)).current;
  const [foreground, setForeground] = useState(AppState.currentState !== "background" && AppState.currentState !== "inactive");

  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => setForeground(state === "active"));
    return () => subscription.remove();
  }, []);

  // Kept mounted by navigation: release native work on blur, background or opt-out.
  useFocusEffect(useCallback(() => {
    cycle.setValue(0);
    if (!profile.animated || !foreground || !active) return;
    const duration = { none: 0, lights: 22_000, mist: 24_000, aurora: 32_000, embers: 17_000, glints: 28_000, waves: 21_000, dust: 26_000, leaves: 23_000, clouds: 36_000, rain: 14_000, stars: 34_000 }[preset.kind];
    const motion = Animated.loop(Animated.timing(cycle, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true, isInteraction: false }));
    motion.start();
    return () => { motion.stop(); cycle.stopAnimation(); };
  }, [cycle, profile.animated, preset.kind, foreground, active]));

  if (!profile.enabled) return null;
  const scale = preview ? 0.4 : 1;
  const drift = (distance: number) => profile.animated ? cycle.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-distance, distance, -distance] }) : 0;
  const breathe = (alternate = false) => profile.animated ? cycle.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: alternate ? [0.7, 0.32, 0.7, 0.4, 0.7] : [0.35, 0.7, 0.4, 0.8, 0.35] }) : 0.55;
  const count = preview ? Math.min(4, profile.particleCount) : profile.particleCount;

  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" testID={`arena-environment-${preset.id}`} style={styles.room}>
    {preset.kind === "lights" && [false, true].map(right => <View key={String(right)} style={[styles.lightCorner, right ? { right: 0 } : { left: 0 }, { width: width * 0.22, height: height * 0.44 }]}>
      <Animated.View style={[styles.spotlight, { width: width * 0.12, height: height * 0.64, left: width * 0.03, top: -height * 0.12, opacity: breathe(right), transform: [{ rotate: right ? "22deg" : "-22deg" }, { translateX: drift(8 * scale) }] }]}>
        <LinearGradient colors={[atmosphereTint(right ? preset.secondary : preset.primary, 0), atmosphereTint(right ? preset.secondary : preset.primary, 0.18), atmosphereTint(right ? preset.secondary : preset.primary, 0)]} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>)}

    {(preset.kind === "aurora" || preset.kind === "clouds") && Array.from({ length: profile.ribbonCount }, (_, index) => <View key={`ribbon-${index}`} testID={`arena-sky-${index}`} style={[styles.skyClip, index === 2 ? { bottom: 0 } : { top: 0 }, { height: height * (index === 2 ? 0.1 : 0.18) }]}>
      <Animated.View style={[styles.ribbon, { left: index % 2 ? width * 0.45 : -width * 0.12, width: width * 0.66, height: height * 0.2, top: -height * 0.08 + index * 5, borderRadius: width * 0.45, opacity: breathe(index % 2 === 1), transform: [{ rotate: index % 2 ? "11deg" : "-12deg" }, { translateY: drift(8 * scale) }, { scaleY: profile.animated ? cycle.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.88, 1.12, 0.88] }) : 1 }] }]}>
        <LinearGradient colors={[atmosphereTint(preset.secondary, 0), atmosphereTint(index % 2 ? preset.secondary : preset.primary, 0.16), atmosphereTint(preset.primary, 0)]} locations={[0, 0.52, 1]} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>)}

    {[false, true].map(right => <View key={String(right)} testID={`arena-edge-${right ? "right" : "left"}`} style={[styles.edgeClip, right ? { right: 0 } : { left: 0 }]}>
      {Array.from({ length: Math.ceil(count / 2) }, (_, localIndex) => {
        const index = localIndex * 2 + (right ? 1 : 0);
        if (index >= count) return null;
        const petal = preset.kind === "mist" && index % 3 === 0 || preset.kind === "leaves";
        const star = preset.kind === "aurora" && index % 2 === 0 || preset.kind === "stars" || preset.kind === "glints";
        const lantern = preset.kind === "embers" && index % 4 === 0;
        const rain = preset.kind === "rain";
        const wave = preset.kind === "waves";
        const feather = preset.kind === "clouds";
        const size = (petal ? 5 : lantern ? 5 : star ? 2 : 2.5) * scale;
        const x = 0.1 + ((index * 29) % 68) / 100;
        const y = 0.08 + ((index * 17) % 84) / 100;
        const vertical = preset.kind === "embers" ? [-height * 0.04, -height * 0.36] : preset.kind === "dust" ? [height * 0.02, -height * 0.18] : rain || preset.kind === "aurora" && !star ? [-height * 0.12, height * 0.18] : wave ? [-3 * scale, 3 * scale] : [0, (petal ? 22 : -12) * scale];
        const color = petal ? preset.kind === "leaves" ? preset.primary : "#EADFC9" : star ? preset.kind === "glints" ? preset.primary : "#E2F5FF" : preset.kind === "aurora" ? "#C9E1EA" : preset.primary;
        const shape = preset.kind === "leaves" ? "leaf" : petal ? "petal" : lantern ? "lantern" : preset.kind === "glints" ? "glint" : star ? "star" : rain ? "rain" : wave ? "wave" : feather ? "feather" : preset.kind === "dust" ? "dust" : preset.kind === "mist" ? "firefly" : preset.kind === "aurora" ? "snow" : "fleck";
        return <Animated.View key={index} testID={`arena-${shape}-${index}`} style={[styles.particle, {
          left: `${x * 100}%`, top: `${(wave ? 0.72 + y * 0.23 : y) * 100}%`, width: rain ? size * 0.4 : wave ? size * 3 : size, height: rain ? size * 3 : wave ? size * 0.5 : petal || feather ? size * 1.7 : lantern ? size * 1.35 : size,
          borderRadius: petal ? size : lantern ? 1 : size / 2,
          borderTopLeftRadius: petal || feather ? 0 : lantern ? 1 : size / 2,
          backgroundColor: color,
          opacity: profile.animated ? star || wave || preset.kind === "mist" && !petal ? breathe(index % 2 === 1) : cycle.interpolate({ inputRange: [0, 0.12, 0.75, 1], outputRange: [0, 0.65, 0.42, 0] }) : 0.45,
          transform: [{ translateX: drift((index % 2 ? 6 : -6) * scale) }, { translateY: profile.animated && !star ? cycle.interpolate({ inputRange: [0, 1], outputRange: vertical }) : 0 }, { rotate: petal && profile.animated ? cycle.interpolate({ inputRange: [0, 1], outputRange: ["-28deg", "48deg"] }) : lantern ? "-5deg" : "25deg" }]
        }]}>
          {lantern && <View style={[styles.lanternCore, { backgroundColor: "#FFF0C5" }]} />}
          {star && <View style={[styles.starRay, { backgroundColor: color, height: size * 3, left: size * 0.4, top: -size }]} />}
        </Animated.View>;
      })}
    </View>)}
  </View>;
}

export const ArenaEnvironment = memo(ArenaEnvironmentComponent);
const styles = StyleSheet.create({
  room: { ...StyleSheet.absoluteFill, overflow: "hidden" },
  edgeClip: { position: "absolute", top: 0, bottom: 0, width: "18%", overflow: "hidden" },
  lightCorner: { position: "absolute", top: 0, overflow: "hidden" },
  spotlight: { position: "absolute", overflow: "hidden", borderRadius: 999 },
  skyClip: { position: "absolute", left: 0, right: 0, overflow: "hidden" },
  ribbon: { position: "absolute", overflow: "hidden" },
  particle: { position: "absolute" },
  lanternCore: { position: "absolute", left: "34%", right: "34%", top: "22%", bottom: "18%", borderRadius: 1 },
  starRay: { position: "absolute", width: 0.6, opacity: 0.6 }
});
