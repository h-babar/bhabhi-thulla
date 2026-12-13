import { useEffect, useRef, useState } from "react";
import { Animated, AppState, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { CelebrationFireworks } from "@/components/game/CelebrationFireworks";
import { useAppearanceStore } from "@/store/appearanceStore";
import { useNativeAuthStore } from "@/store/authStore";

const celebrated = new Set<string>();

/** A fresh earned result gets one short burst, never a historical replay. */
export function ResultCelebration({ resultId, earnedAt, won }: { resultId: string; earnedAt: number; won: boolean }) {
  const progress = useRef(new Animated.Value(0)).current;
  const [visible, setVisible] = useState(false);
  const quality = useAppearanceStore(state => state.effectsQuality);
  const appReducedMotion = useNativeAuthStore(state => (state.profile?.preferences ?? state.guest?.preferences)?.reducedMotion);
  const systemReducedMotion = useReducedMotion();
  useEffect(() => {
    const age = Date.now() - earnedAt;
    if (!won || age < -2_000 || age > 20_000 || quality === "off" || appReducedMotion || systemReducedMotion || celebrated.has(resultId)) return;
    celebrated.add(resultId);
    if (celebrated.size > 32) celebrated.delete(celebrated.values().next().value!);
    progress.setValue(0);
    setVisible(true);
    const animation = Animated.timing(progress, { toValue: 1, duration: 2_600, useNativeDriver: true });
    animation.start(() => setVisible(false));
    const background = AppState.addEventListener("change", state => { if (state !== "active") { animation.stop(); setVisible(false); } });
    return () => { animation.stop(); background.remove(); };
  }, [appReducedMotion, earnedAt, progress, quality, resultId, systemReducedMotion, won]);
  if (!visible) return null;
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={styles.layer}>
    <CelebrationFireworks progress={progress} escape dense={quality === "high"} />
  </View>;
}

const styles = StyleSheet.create({ layer: { position: "absolute", left: "5%", right: "5%", top: 30, height: 150, zIndex: 5 } });
