import {Phrase} from "@/store/language";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, AppState, Easing, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { ArenaPlate } from "@/components/game/ArenaControl";
import { ResultCelebration } from "@/components/game/ResultCelebration";
import { useAppearanceStore } from "@/store/appearanceStore";
import { useNativeAuthStore } from "@/store/authStore";
import { useEventsStore } from "@/store/eventsStore";
import { colors } from "@/theme/tokens";

export function StarPill({ stars }: { stars: number }) { return <View accessibilityLabel={`${stars} Club Stars`}><ArenaPlate style={s.stars}><View style={s.starEmblem}><MaterialCommunityIcons name="star-four-points" size={18} color={colors.goldBright} /></View><Text style={s.count}>{stars}</Text><Text style={s.label}><Phrase label={"CLUB STARS"}/></Text></ArenaPlate></View>; }

/** Runs only after the existing store accepts an actual reward claim. */
export function useEventRewardClaim() {
  const [reward, setReward] = useState<{ id: string; at: number }>();
  const sequence = useRef(0);
  const claim = () => {
    if (!useEventsStore.getState().claim()) return;
    const at = Date.now();
    setReward({ id: `event-reward-${at}-${++sequence.current}`, at });
  };
  return { claim, celebration: reward ? <ResultCelebration resultId={reward.id} earnedAt={reward.at} won /> : null };
}

/** A short invitation on a genuinely claimable reward, never an idle loop. */
export function EventRewardShimmer({ active }: { active: boolean }) {
  const quality = useAppearanceStore(state => state.effectsQuality);
  const appReducedMotion = useNativeAuthStore(state => (state.profile?.preferences ?? state.guest?.preferences)?.reducedMotion);
  const systemReducedMotion = useReducedMotion();
  const sweep = useRef(new Animated.Value(-140)).current;
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!active || quality === "off" || appReducedMotion || systemReducedMotion || AppState.currentState !== "active") { setVisible(false); return; }
    sweep.setValue(-140);
    setVisible(true);
    const animation = Animated.loop(Animated.sequence([
      Animated.delay(650),
      Animated.timing(sweep, { toValue: 520, duration: 1_250, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(900)
    ]), { iterations: quality === "high" ? 2 : 1 });
    animation.start(() => setVisible(false));
    const subscription = AppState.addEventListener("change", state => { if (state !== "active") { animation.stop(); setVisible(false); } });
    return () => { animation.stop(); subscription.remove(); };
  }, [active, appReducedMotion, quality, sweep, systemReducedMotion]);
  if (!visible) return null;
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={s.shimmerClip}><Animated.View style={[s.shimmer, { transform: [{ translateX: sweep }, { skewX: "-18deg" }] }]}><LinearGradient colors={["transparent", "rgba(255,249,214,0.22)", "transparent"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} /></Animated.View></View>;
}

export function EventMedal({ icon, size = 52, earned = true }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; size?: number; earned?: boolean }) {
  return <View pointerEvents="none" style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}><View style={[s.medalRibbon, { width: size * 0.42, height: size * 0.3, bottom: -3 }]} /><LinearGradient colors={earned ? ["#FFE6AD", "#9C733C", "#352B22", "#D3AE68"] : ["#B0CFD1", "#4D8393", "#275367", "#739FAA"]} locations={[0, 0.3, 0.65, 1]} style={[s.medallion, { width: size, height: size, borderRadius: size * 0.28 }]}><View style={[s.medalInset, { borderRadius: size * 0.21 }]}><MaterialCommunityIcons name={icon} size={size * 0.49} color={earned ? "#F8D695" : "#9CB9C5"} /></View><View style={s.medalGlint} /></LinearGradient></View>;
}

export function EventButton({ label, onPress, disabled = false, loading = false, secondary = false, rewardAvailable = false, icon = "arrow-right" }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean; secondary?: boolean; rewardAvailable?: boolean; icon?: keyof typeof MaterialCommunityIcons.glyphMap }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: disabled || loading, busy: loading }} disabled={disabled || loading} onPress={onPress} style={({ pressed }) => [s.button, secondary && s.secondary, (disabled || loading) && s.disabled, pressed && s.pressed]}>
    <ArenaPlate tone={secondary ? "steel" : "gold"} style={s.buttonPlate}>
      <EventRewardShimmer active={rewardAvailable && !disabled && !loading} />
      {loading ? <ActivityIndicator size="small" color={secondary ? colors.gold : colors.ink} /> : <MaterialCommunityIcons name={icon} size={19} color={secondary ? "#B9EDF1" : colors.ink} />}<Text style={[s.buttonText, secondary && s.secondaryText]}>{label}</Text>
    </ArenaPlate>
  </Pressable>;
}
export function EventNotice({ text, error = false, onClose }: { text?: string; error?: boolean; onClose?: () => void }) {
  if (!text) return null;
  return <View accessibilityRole={error ? "alert" : undefined} accessibilityLiveRegion="polite" style={[s.notice, error && s.error]}><MaterialCommunityIcons name={error ? "information-outline" : "check-circle-outline"} size={20} color={error ? colors.danger : colors.emerald} /><Text style={[s.noticeText, error && { color: colors.danger }]}>{text}</Text>{onClose && <Pressable accessibilityRole="button" accessibilityLabel="Dismiss message" onPress={onClose} style={s.close}><MaterialCommunityIcons name="close" color={colors.ivoryMuted} size={18} /></Pressable>}</View>;
}
export function EventProgressBar({ value, total }: { value: number; total: number }) { return <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: Math.min(value, total) }} style={s.track}><LinearGradient colors={["#B9863C", "#F2CC83", "#FFF1B9"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[s.fill, { width: `${Math.max(0, Math.min(100, value / Math.max(1, total) * 100))}%` }]} /><View pointerEvents="none" style={s.trackSheen} /></View>; }
export function EndEventDialog({ visible, busy, onCancel, onEnd }: { visible: boolean; busy: boolean; onCancel: () => void; onEnd: () => void }) { return <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}><View style={s.shade}><View accessibilityViewIsModal style={s.dialog}><MaterialCommunityIcons name="flag-checkered" size={35} color={colors.gold} /><Text style={s.title}>End this run?</Text><Text style={s.body}>Your current journey will end. Earned stars, completed circuits and your best progress stay saved.</Text><EventButton label="Keep playing" onPress={onCancel} disabled={busy} /><EventButton label="End run" icon="close" secondary loading={busy} onPress={onEnd} /></View></View></Modal>; }
export function masteryFor(stars: number) {
  if (stars >= 24) return { title: "Club Legend", next: 24, nextTitle: "Highest Club title", floor: 24 };
  if (stars >= 12) return { title: "Table Tactician", next: 24, nextTitle: "Club Legend", floor: 12 };
  if (stars >= 5) return { title: "Rising Hand", next: 12, nextTitle: "Table Tactician", floor: 5 };
  return { title: "New Challenger", next: 5, nextTitle: "Rising Hand", floor: 0 };
}
const s = StyleSheet.create({
  stars: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, minHeight: 40 }, starEmblem: { width: 25, height: 25, borderRadius: 8, backgroundColor: "#3D7180", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#8A764F" }, count: { color: colors.goldBright, fontSize: 19, fontWeight: "800" }, label: { color: colors.gold, fontSize: 8, fontWeight: "700", letterSpacing: 0.8 },
  button: { minHeight: 46, borderRadius: 10, paddingBottom: 3, backgroundColor: "#123E51", shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 5, shadowOffset: { width: 0, height: 3 }, elevation: 4 }, buttonPlate: { minHeight: 43, paddingHorizontal: 17, paddingVertical: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }, buttonText: { color: colors.ink, fontSize: 13, fontWeight: "800", textAlign: "center", flexShrink: 1 }, secondary: { backgroundColor: "#123E51" }, secondaryText: { color: colors.ivory }, disabled: { opacity: 0.5, elevation: 0 }, pressed: { transform: [{ translateY: 2 }, { scale: 0.985 }], shadowOpacity: 0.1 },
  shimmerClip: { ...StyleSheet.absoluteFill, overflow: "hidden" }, shimmer: { position: "absolute", top: 0, bottom: 0, width: 90 },
  medalRibbon: { position: "absolute", backgroundColor: "#3B7886", borderWidth: 1, borderColor: "#9BC6CA", transform: [{ rotate: "8deg" }] }, medallion: { borderWidth: 1, borderColor: "#E4C17E", padding: 4, shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 5, shadowOffset: { width: 0, height: 3 }, elevation: 4 }, medalInset: { flex: 1, borderWidth: 1, borderColor: "rgba(225,204,157,0.35)", backgroundColor: "#2E6174", alignItems: "center", justifyContent: "center" }, medalGlint: { position: "absolute", left: "23%", right: "23%", top: 2, height: 1, backgroundColor: "#FFF0BB", opacity: 0.8 },
  notice: { minHeight: 50, paddingLeft: 14, paddingRight: 6, paddingVertical: 5, flexDirection: "row", alignItems: "center", gap: 9, borderRadius: 9, borderWidth: 1, borderColor: "rgba(117,214,181,0.3)", backgroundColor: "#2A6B73" }, error: { borderColor: "rgba(241,143,145,0.4)", backgroundColor: "#654858" }, noticeText: { flex: 1, color: colors.emeraldSoft, fontSize: 12, lineHeight: 18 }, close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  track: { height: 7, borderRadius: 4, backgroundColor: "#19475B", borderWidth: 1, borderColor: "#75A5B1", overflow: "hidden" }, fill: { height: 5, borderRadius: 3 }, trackSheen: { position: "absolute", top: 0, height: 1, left: 0, right: 0, backgroundColor: "rgba(219,236,239,0.22)" }, shade: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20, backgroundColor: "rgba(7,29,42,0.76)" }, dialog: { width: "100%", maxWidth: 400, padding: 23, gap: 14, borderRadius: 24, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel }, title: { color: colors.ivory, fontSize: 25, fontWeight: "800" }, body: { color: colors.ivoryMuted, fontSize: 13, lineHeight: 20, marginBottom: 5 }
});
