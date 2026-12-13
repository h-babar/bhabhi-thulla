import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import type { TableEffectsQuality } from "@/theme/gameAppearance";

interface PlayerCardLaserProps {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  avatarRadius: number;
  cardWidth: number;
  color: string;
  effectsQuality: TableEffectsQuality;
  reducedMotion?: boolean;
}

export const PlayerCardLaser = memo(function PlayerCardLaser({ startX, startY, endX, endY, avatarRadius, cardWidth, color, effectsQuality, reducedMotion: appReducedMotion = false }: PlayerCardLaserProps) {
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = appReducedMotion || systemReducedMotion;
  const progress = useSharedValue(0);
  const reveal = useSharedValue(0);
  const dx = endX - startX;
  const dy = endY - startY;
  const distance = Math.hypot(dx, dy) || 1;
  const unitX = dx / distance;
  const unitY = dy / distance;
  // Stop at the card edge so the beam never paints over its face.
  const cardInset = Math.min(cardWidth / 2 / Math.max(Math.abs(unitX), 0.001), cardWidth * 0.7 / Math.max(Math.abs(unitY), 0.001));
  const length = Math.max(0, distance - avatarRadius - cardInset - 3);
  const x = startX + unitX * (avatarRadius + length / 2);
  const y = startY + unitY * (avatarRadius + length / 2);
  const animated = effectsQuality === "high" && !reducedMotion;

  useEffect(() => {
    reveal.value = withTiming(1, { duration: reducedMotion || effectsQuality === "off" ? 0 : 220 });
    if (animated) progress.value = withRepeat(withTiming(1, { duration: 1_900, easing: Easing.linear }), -1, false);
    else progress.value = 0;
    return () => {
      cancelAnimation(progress);
      cancelAnimation(reveal);
    };
  }, [animated, effectsQuality, progress, reducedMotion, reveal]);

  const beamStyle = useAnimatedStyle(() => ({ opacity: reveal.value }));
  const pulseStyle = useAnimatedStyle(() => ({
    opacity: Math.sin(progress.value * Math.PI) * 0.72,
    transform: [{ translateX: progress.value * Math.max(0, length - 30) }]
  }));

  if (length < 3) return null;
  return (
    <Animated.View pointerEvents="none" testID="player-card-laser" style={[styles.beam, { left: x - length / 2, top: y - 8, width: length, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] }, beamStyle]}>
      {effectsQuality !== "off" && <LinearGradient colors={["transparent", color, "transparent"]} locations={[0, 0.5, 1]} style={styles.bloom} />}
      <LinearGradient colors={["transparent", color, color, "transparent"]} locations={[0, 0.18, 0.8, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.ray} />
      {effectsQuality !== "off" && <>
        <View style={[styles.echo, { backgroundColor: color }]} />
        {[0.24, 0.52, 0.79].map(position => <View key={position} style={[styles.traceTick, { left: `${position * 100}%`, backgroundColor: color }]} />)}
        <View style={[styles.emitter, { borderColor: color }]} />
      </>}
      {animated && <Animated.View style={[styles.pulse, pulseStyle]}><LinearGradient colors={["transparent", color, "#F2ECD7", "transparent"]} locations={[0, 0.35, 0.7, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} /></Animated.View>}
      <View style={[styles.tip, { borderColor: color, backgroundColor: "#102431" }]} />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  beam: { position: "absolute", height: 16 },
  bloom: { position: "absolute", left: 0, right: 0, top: 3, height: 10, opacity: 0.1, borderRadius: 8 },
  ray: { position: "absolute", left: 0, right: 0, top: 7.5, height: 1, opacity: 0.68, borderRadius: 2 },
  echo: { position: "absolute", left: "12%", right: "12%", top: 9.5, height: 0.5, opacity: 0.16 },
  traceTick: { position: "absolute", top: 6, width: 3, height: 4, borderRadius: 1, opacity: 0.55 },
  emitter: { position: "absolute", left: -1, top: 5, width: 3, height: 6, borderLeftWidth: 1.5, borderRadius: 1, opacity: 0.8 },
  pulse: { position: "absolute", left: 0, top: 6, width: 30, height: 4, borderRadius: 2 },
  tip: { position: "absolute", right: -1, top: 6, width: 4, height: 4, borderWidth: 1, transform: [{ rotate: "45deg" }] }
});
