import type { ReactionMessage } from "@getaway-cards/shared";
import { useEffect } from "react";
import { StyleSheet, Text } from "react-native";
import Animated, { cancelAnimation, Easing, Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { useSceneControls } from "./SceneControls";

export function ReactionBubble({ reaction, compact }: { reaction: ReactionMessage; compact: boolean }) {
  const scene=useSceneControls();
  const reducedMotion = useReducedMotion();
  const elapsed = useSharedValue(Math.max(0, Date.now() - reaction.at));
  const isPhrase = /[a-z]/i.test(reaction.emoji);

  useEffect(() => {
    const age = Math.max(0, Date.now() - reaction.at);
    elapsed.value = age;
    elapsed.value = withTiming(3_000, { duration: Math.max(0, 3_000 - age), easing: Easing.linear });
    return () => cancelAnimation(elapsed);
  }, [elapsed, reaction.at]);

  const motion = useAnimatedStyle(() => ({
    opacity: interpolate(elapsed.value, [0, 180, 2_660, 3_000], [0, 1, 1, 0], Extrapolation.CLAMP),
    transform: reducedMotion ? [] : [
      { translateY: interpolate(elapsed.value, [0, 240, 2_660, 3_000], [12, 0, 0, -14], Extrapolation.CLAMP) },
      { scale: interpolate(elapsed.value, [0, 170, 300, 2_660, 3_000], [0.75, 1.06, 1, 1, 0.94], Extrapolation.CLAMP) }
    ]
  }));

  return (
    <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" accessibilityLabel={`${reaction.username}: ${reaction.emoji}`} testID="table-reaction" style={[styles.bubble, scene && {backgroundColor:scene.base[2],borderColor:scene.accent}, compact && styles.compact, motion]}>
      <Text numberOfLines={2} style={[isPhrase ? styles.phrase : styles.emoji, compact && isPhrase && styles.phraseCompact,isPhrase && scene && {color:scene.foreground}]}>{reaction.emoji}</Text>
      <Text numberOfLines={1} style={[styles.name,scene && {color:scene.accent}]}>{reaction.username}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bubble: { position: "absolute", zIndex: 119, right: "22%", top: "24%", maxWidth: 230, minWidth: 96, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 9, backgroundColor: "#112734", borderWidth: 1, borderColor: "#f5c578", alignItems: "center", justifyContent: "center" },
  compact: { maxWidth: 166, minWidth: 78, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  phrase: { color: "#fff6de", fontSize: 17, fontWeight: "700", textAlign: "center" },
  phraseCompact: { fontSize: 13 },
  emoji: { fontSize: 30 },
  name: { color: "#ffda93", fontSize: 10, fontWeight: "800", marginTop: 3, maxWidth: "100%" }
});
