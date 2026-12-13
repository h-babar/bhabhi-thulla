import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, { cancelAnimation, Easing, Extrapolation, interpolate, type SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { colors } from "@/theme/tokens";

const CONFETTI_COLORS = ["#ffe68a", "#38e29f", "#fffdf0", "#64d5f1"];

function ConfettiPiece({ index, time, size }: { index: number; time: SharedValue<number>; size: number }) {
  const angle = (index / 16) * Math.PI * 2;
  const reach = size * (1 + (index % 3) * 0.25);
  const motion = useAnimatedStyle(() => {
    const flight = Math.min(1, time.value / 2_200);
    const outward = 1 - (1 - flight) ** 3;
    return {
      opacity: interpolate(time.value, [0, 120, 1_500, 2_200], [0, 1, 1, 0], Extrapolation.CLAMP),
      transform: [
        { translateX: Math.cos(angle) * reach * outward },
        { translateY: Math.sin(angle) * reach * outward - 16 * Math.sin(flight * Math.PI) + flight * flight * 30 },
        { rotate: `${index * 27 + flight * 240}deg` }
      ]
    };
  });
  return <Animated.View style={[styles.confetti, { left: size / 2 - 2, top: size / 2 - 3, backgroundColor: CONFETTI_COLORS[index % CONFETTI_COLORS.length] }, motion]} />;
}

export function PlayerWinCelebration({ size, name, rank, reducedMotion: appReducedMotion = false }: { size: number; name: string; rank: number; reducedMotion?: boolean }) {
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = appReducedMotion || systemReducedMotion;
  const time = useSharedValue(0);
  useEffect(() => {
    if (reducedMotion) {
      time.value = 0;
      return () => cancelAnimation(time);
    }
    time.value = withTiming(3_000, { duration: 3_000, easing: Easing.linear });
    return () => cancelAnimation(time);
  }, [reducedMotion, time]);
  const ringMotion = useAnimatedStyle(() => ({
    opacity: reducedMotion ? 1 : interpolate(time.value, [0, 160, 1_800, 3_000], [0, 1, 0.6, 0], Extrapolation.CLAMP),
    transform: [{ scale: reducedMotion ? 1 : interpolate(time.value, [0, 3_000], [0.9, 1.8]) }]
  }));
  const trophyMotion = useAnimatedStyle(() => ({
    opacity: reducedMotion ? 1 : interpolate(time.value, [0, 180, 2_650, 3_000], [0, 1, 1, 0], Extrapolation.CLAMP),
    transform: [{ scale: reducedMotion ? 1 : interpolate(time.value, [0, 230, 400, 3_000], [0.4, 1.12, 1, 1], Extrapolation.CLAMP) }]
  }));
  return (
    <Animated.View pointerEvents="none" testID="player-win-celebration" accessibilityLabel={`${name} escaped${rank === 1 ? " first" : ""}!`} style={[StyleSheet.absoluteFill, styles.root]}>
      <Animated.View style={[styles.ring, { width: size + 10, height: size + 10, borderRadius: (size + 10) / 2 }, ringMotion]} />
      {!reducedMotion && Array.from({ length: 16 }, (_, index) => <ConfettiPiece key={index} index={index} time={time} size={size} />)}
      <Animated.View style={[styles.trophy, trophyMotion]}><MaterialCommunityIcons name={rank === 1 ? "crown" : "trophy"} size={18} color={colors.goldBright} /></Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 8, overflow: "visible" },
  ring: { position: "absolute", top: -5, left: -5, borderWidth: 2, borderColor: colors.goldBright },
  trophy: { position: "absolute", right: -13, top: -12, width: 29, height: 29, borderRadius: 15, borderWidth: 1, borderColor: colors.goldBright, backgroundColor: "#183b2b", alignItems: "center", justifyContent: "center" },
  confetti: { position: "absolute", width: 4, height: 7, borderRadius: 1 }
});
