import {Phrase} from "@/store/language";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useState,useEffect, useRef } from "react";
import { ActivityIndicator, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";


import type { StartupPhase } from "@/hooks/useAppBootstrap";
import { colors } from "@/theme/tokens";

interface StartupScreenProps {
  phase: StartupPhase; message: string; slow: boolean; stalled: boolean; error?: string;
  reducedMotion: boolean; onRetry: () => void; onContinueOffline: () => void;
}
const STEPS = ["PROFILE", "CONNECT", "TABLE"];
const PHASE_STEP: Record<StartupPhase, number> = { booting: 0, "restoring-session": 0, connecting: 1, "checking-active-match": 2, error: -1 };
const TABLE_TIPS = ["The Ace of Spades opens the first trick.", "Follow the lead suit whenever you can.", "Clear your hand before the final player."];
const SPARKS = [
  { x: 43, y: 20, size: 2 }, { x: 58, y: 11, size: 3 }, { x: 73, y: 29, size: 2 },
  { x: 88, y: 17, size: 2 }, { x: 65, y: 69, size: 3 }, { x: 91, y: 75, size: 2 },
  { x: 48, y: 81, size: 2 }, { x: 81, y: 51, size: 2 }
];

function ArenaBackdrop({ reveal, motion, reducedMotion }: { reveal: Animated.Value; motion: Animated.Value; reducedMotion: boolean }) {
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Animated.Image accessible={false} fadeDuration={0} source={Platform.OS==="android"?{uri:"royal_night"}:require("../../../assets/royal-night.png")} resizeMode="cover"
      style={[styles.backgroundArt, { transform: [
        { scale: reducedMotion ? 1 : reveal.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }) },
        { translateX: reducedMotion ? 0 : motion.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) },
        { translateY: reducedMotion ? 0 : motion.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) }
      ] }]} />
    <LinearGradient colors={["rgba(3,20,23,0.72)", "rgba(3,20,23,0.22)", "rgba(4,14,24,0)"]} locations={[0, 0.42, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
    <LinearGradient colors={["rgba(4,14,24,0.12)", "transparent", "rgba(4,14,24,0.34)"]} locations={[0, 0.48, 1]} style={StyleSheet.absoluteFill} />
    <Animated.View style={[styles.lightSweep, { opacity: reducedMotion ? 0.55 : motion.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.7] }), transform: [
      { rotate: "-28deg" }, { translateX: reducedMotion ? 0 : motion.interpolate({ inputRange: [0, 1], outputRange: [-24, 24] }) }
    ] }]}><LinearGradient colors={["transparent", "rgba(237,191,120,0.18)", "transparent"]} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} /></Animated.View>
    <Animated.View style={[styles.tealHaze, { opacity: reducedMotion ? 0.4 : motion.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.65] }), transform: [{ scale: reducedMotion ? 1 : motion.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }]}>
      <LinearGradient colors={["transparent", "rgba(91,202,180,0.12)", "transparent"]} locations={[0, 0.52, 1]} style={StyleSheet.absoluteFill} />
    </Animated.View>
    <View style={styles.backgroundRing} /><View style={styles.backgroundRingInner} />
    {SPARKS.map((spark, index) => <Animated.View key={index} style={[styles.sceneSpark, {
      left: `${spark.x}%`, top: `${spark.y}%`, width: spark.size, height: spark.size,
      opacity: reducedMotion ? 0.25 : motion.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.16, 0.5, 0.16] }),
      transform: [{ translateY: reducedMotion ? 0 : motion.interpolate({ inputRange: [0, 1], outputRange: [index % 2 ? 5 : 10, index % 2 ? -8 : -5] }) }]
    }]} />)}
  </View>;
}

export function StartupScreen(props: StartupScreenProps) {
  const { width, height } = useWindowDimensions();
  const compact = height < 510 || width<720;
  const narrow = width < 460;
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = props.reducedMotion || systemReducedMotion;
  const reveal = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const motion = useRef(new Animated.Value(0)).current;
  const currentStep = PHASE_STEP[props.phase];
  const [tipIndex,change]=useState(0);
  const hints=[...TABLE_TIPS,"Hold a card to inspect it without playing.","Turn on four suit colors in Settings.","Ranked games earn double pass points on weekends."];
  useEffect(()=>{
    if(!props.slow||props.stalled||reducedMotion)return;
    const t=setInterval(()=>change(i=>i+1),4500);
    return ()=>clearInterval(t)
  },[props.slow,props.stalled,reducedMotion]);
  const tip=hints[(Math.max(0,currentStep)+tipIndex)%hints.length];

  useEffect(() => {
    reveal.setValue(reducedMotion ? 1 : 0);
    if (reducedMotion) return;
    const entrance = Animated.timing(reveal, { toValue: 1, duration: 550, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    entrance.start();
    return () => entrance.stop();
  }, [reducedMotion, reveal]);

  useEffect(() => {
    if (reducedMotion) { motion.setValue(0); return; }
    if (props.stalled) return;
    motion.setValue(0);
    const float = Animated.loop(Animated.sequence([
      Animated.timing(motion, { toValue: 1, duration: 3_800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(motion, { toValue: 0, duration: 3_800, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
    ]));
    float.start();
    return () => { float.stop(); };
  }, [motion, props.stalled, reducedMotion]);

  return (
    <LinearGradient colors={["#102938", "#07131F", "#07131F"]} style={[styles.root, compact && styles.rootCompact]}>
      <ArenaBackdrop reveal={reveal} motion={motion} reducedMotion={reducedMotion} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <Animated.View style={[styles.content, {width:narrow ? "100%":props.stalled?"64%":"45%", maxWidth:520, alignSelf:"flex-start", marginLeft:narrow?0:width*.035}, { opacity: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.18, 1] }), transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>
        <View style={[styles.hero, narrow && styles.heroNarrow]}>
          <View style={[styles.copy, compact && styles.copyCompact]}>
            <View style={styles.brand}><MaterialCommunityIcons name="cards-spade" color="#F8CA78" size={19}/><Text style={styles.eyebrow}>A HAMZA BABAR GAME</Text></View>
            <Text style={[styles.title, compact && styles.titleCompact]}>Bhabhi{"\n"}<Text style={styles.titleDot}>Thulla</Text></Text>
            <Text style={[styles.tagline, compact && styles.taglineCompact]}>Play your cards. Escape the table.</Text>
            {!compact && !narrow && <View style={styles.signature}><MaterialCommunityIcons name="cards-outline" size={14} color={colors.gold} /><Text style={styles.signatureText}>THE ACE OF SPADES OPENS</Text></View>}
          </View>
        </View>
        <View style={[styles.statusPanel, compact && styles.statusPanelCompact]}>
          <View accessibilityLiveRegion="polite" style={styles.loading}>
            <View style={styles.statusIcon}>{props.stalled || reducedMotion ? <MaterialCommunityIcons name={props.error ? "wifi-alert" : "cards-outline"} size={18} color={props.error ? colors.danger : colors.gold} /> : <ActivityIndicator size="small" color={colors.gold} />}</View>
            <View style={styles.statusCopy}><Text style={styles.statusLabel}>{props.stalled ? "LET’S GET YOU PLAYING" : "YOUR NEXT HAND AWAITS"}</Text><Text style={styles.message}>{props.message}</Text></View>
            {!compact && <Text style={styles.versionMark}>♠   ♥   ♦   ♣</Text>}
          </View>
          {!props.error && <View style={styles.steps}>{STEPS.map((label, index) => <View key={label} style={styles.step}><View style={[styles.stepLine, index < currentStep && styles.stepLineComplete, index === currentStep && styles.stepLineActive]} /><Text style={[styles.stepText, index <= currentStep && styles.stepTextActive]}>{index < currentStep ? "✓ " : ""}{label}</Text></View>)}</View>}
          {props.slow && !props.error && <Text style={styles.detail}>Taking a little longer. Your saved progress is safe.</Text>}
          {props.error && <Text accessibilityRole="alert" style={styles.error}>{props.error}</Text>}
          {props.stalled && <View style={styles.actions}><Pressable accessibilityRole="button" onPress={props.onRetry} style={styles.retry}><MaterialCommunityIcons name="refresh" size={16} color={colors.ink} /><Text style={styles.retryText}><Phrase label={"Try again"}/></Text></Pressable><Pressable accessibilityRole="button" onPress={props.onContinueOffline} style={styles.offline}><Text style={styles.offlineText}>Play offline</Text><MaterialCommunityIcons name="arrow-right" size={16} color={colors.ivory} /></Pressable></View>}
        </View>
        {!props.stalled && height>=360 && <View style={[styles.tip, compact && styles.tipCompact]}><Text style={styles.tipLabel}><Phrase label={"TABLE TIP"}/></Text><Text style={styles.tipText}>{tip}</Text></View>}
      </Animated.View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden", padding: 30 },
  rootCompact: { paddingHorizontal: 30, paddingVertical: 14 },
  backgroundArt: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  lightSweep: { position: "absolute", width: 245, height: 900, right: "12%", top: -320 },
  tealHaze: { position: "absolute", width: 700, height: 330, right: -130, bottom: -80, borderRadius: 200, overflow: "hidden" },
  sceneSpark: { position: "absolute", borderRadius: 3, backgroundColor: "#F6D899" },
  scroll: { alignSelf: "stretch" }, scrollContent: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
  backgroundRing: { position: "absolute", width: 800, height: 800, borderRadius: 400, right: -80, top: -250, borderWidth: 1, borderColor: "rgba(217,184,120,0.08)" },
  backgroundRingInner: { position: "absolute", width: 690, height: 690, borderRadius: 345, right: -25, top: -195, borderWidth: 1, borderColor: "rgba(117,220,198,0.06)" },
  content: { width: "100%", maxWidth: 860 }, contentCompact: { maxWidth: 790 },
  hero: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }, heroNarrow: { justifyContent: "center" },
  copy: { flex: 1, paddingVertical: 20 }, copyCompact: { paddingVertical: 0 },
  brand: { flexDirection: "row", alignItems: "center", gap: 9 },
  brandCrest: { width: 56, height: 56, marginLeft: -7 },
  eyebrow: { color: colors.gold, fontSize: 9, fontWeight: "800", letterSpacing: 2.4 },
  title: { fontFamily:"serif", textShadowColor:"#00110F",textShadowRadius:8,color: colors.ivory, fontSize: 56, lineHeight: 57, fontWeight: "700", letterSpacing: -1, marginTop: 14 },
  titleCompact: { fontSize: 46, lineHeight: 47, marginTop: 4 }, titleDot: { color: "#ffda8a" },
  tagline: { color: "#CBD8DF", fontSize: 14, marginTop: 15 }, taglineCompact: { fontSize: 11, marginTop: 9 },
  signature: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 20 }, signatureText: { fontSize: 8, fontWeight: "700", letterSpacing: 1.1, color: "#8CA5B7" },
  statusPanel: { marginTop: 15, padding: 18, borderRadius: 14, backgroundColor: "rgba(3,27,29,0.8)", borderWidth: 1, borderColor: "rgba(255,214,149,0.35)" },
  statusPanelCompact: { marginTop: 7, padding: 11, borderRadius: 11 },
  loading: { flexDirection: "row", gap: 10, alignItems: "center" }, statusIcon: { width: 29, height: 29, alignItems: "center", justifyContent: "center" }, statusCopy: { flex: 1 },
  statusLabel: { color: colors.gold, fontSize: 8, fontWeight: "800", letterSpacing: 1.5 }, message: { color: colors.ivory, fontSize: 12, marginTop: 4 }, versionMark: { color: "#59758B", fontSize: 9, fontWeight: "700", letterSpacing: 2 },
  steps: { flexDirection: "row", gap: 12, marginTop: 12 }, step: { flex: 1, gap: 6 }, stepLine: { height: 2, borderRadius: 1, backgroundColor: "#2A3C4D" }, stepLineComplete: { backgroundColor: colors.emerald }, stepLineActive: { backgroundColor: colors.gold }, stepText: { color: "#6D8597", fontSize: 7, fontWeight: "800", letterSpacing: 1 }, stepTextActive: { color: "#BACBD7" },
  detail: { color: colors.ivoryMuted, fontSize: 10, marginTop: 10 }, error: { color: colors.danger, fontSize: 11, lineHeight: 16, marginTop: 10 },
  actions: { flexDirection: "row", gap: 10, marginTop: 12 }, retry: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: colors.gold, minHeight: 44, paddingHorizontal: 19, borderRadius: 8, justifyContent: "center" }, retryText: { color: colors.ink, fontSize: 12, fontWeight: "800" },
  offline: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingHorizontal: 19, borderRadius: 8, justifyContent: "center", borderWidth: 1, borderColor: colors.whiteLine }, offlineText: { color: colors.ivory, fontSize: 12, fontWeight: "700" },
  tip: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 9, paddingHorizontal: 3, marginTop: 16 }, tipCompact: { marginTop: 9 }, tipLabel: { color: colors.gold, fontSize: 7, fontWeight: "800", letterSpacing: 1.3 }, tipText: { color: "#92AABB", fontSize: 10 }
});
