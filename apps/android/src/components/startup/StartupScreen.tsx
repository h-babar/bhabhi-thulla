import {Phrase} from "@/store/language";
import { PlayingCard } from "@/components/game/PlayingCard";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef } from "react";
import { ActivityIndicator, Animated, Easing, Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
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
    <Animated.Image accessible={false} fadeDuration={0} source={require("../../../assets/arena-palace-v8.png")} resizeMode="cover"
      style={[styles.backgroundArt, { transform: [
        { scale: reducedMotion ? 1.04 : reveal.interpolate({ inputRange: [0, 1], outputRange: [1.11, 1.04] }) },
        { translateX: reducedMotion ? 0 : motion.interpolate({ inputRange: [0, 1], outputRange: [-7, 7] }) },
        { translateY: reducedMotion ? 0 : motion.interpolate({ inputRange: [0, 1], outputRange: [3, -3] }) }
      ] }]} />
    <LinearGradient colors={["rgba(4,14,24,0.96)", "rgba(4,24,30,0.68)", "rgba(4,14,24,0.15)"]} locations={[0, 0.42, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
    <LinearGradient colors={["rgba(4,14,24,0.12)", "transparent", "rgba(4,14,24,0.72)"]} locations={[0, 0.48, 1]} style={StyleSheet.absoluteFill} />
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

function LoadingCards({ motion, orbit, reveal, reducedMotion, compact }: { motion: Animated.Value; orbit: Animated.Value; reveal: Animated.Value; reducedMotion: boolean; compact: boolean }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.cardsStage, compact && styles.cardsStageCompact]}>
      <LinearGradient colors={["rgba(117,220,198,0)", "rgba(117,220,198,0.095)", "rgba(117,220,198,0)"]} style={styles.cardHalo} />
      <Animated.View style={[styles.orbit, { transform: [{ rotate: reducedMotion ? "0deg" : orbit.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }]}>
        {Array.from({length:12},(_,index)=>{
          const a=index*Math.PI/6;
          return <View key={index} style={{position:"absolute",left:116+118*Math.cos(a),top:116+118*Math.sin(a),width:5,height:5,backgroundColor:index%3===0?"#ffdb86":"#ffdb8655",transform:[{rotate:"45deg"}]}}/>;
        })}
      </Animated.View>
      <Animated.View style={[styles.floatingFan, { transform: [{ translateY: reducedMotion ? 0 : motion.interpolate({ inputRange: [0, 1], outputRange: [4, -5] }) }] }]}>
        <Animated.View style={[styles.card, styles.cardLeft, { transform: [
          { translateX: reducedMotion ? 0 : reveal.interpolate({ inputRange: [0, 1], outputRange: [83, 0] }) },
          { translateY: reducedMotion ? 0 : reveal.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) },
          { rotate: reducedMotion ? "-23deg" : reveal.interpolate({ inputRange: [0, 1], outputRange: ["-4deg", "-23deg"] }) }
        ] }]}>
          <PlayingCard card={{ id:"launch-Q",rank:"Q",suit:"hearts" }} styleId="royal" width={102} flat disabled />
        </Animated.View>
        <Animated.View style={[styles.card, styles.cardRight, { transform: [
          { translateX: reducedMotion ? 0 : reveal.interpolate({ inputRange: [0, 1], outputRange: [-83, 0] }) },
          { translateY: reducedMotion ? 0 : reveal.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
          { rotate: reducedMotion ? "23deg" : reveal.interpolate({ inputRange: [0, 1], outputRange: ["-4deg", "23deg"] }) }
        ] }]}>
          <PlayingCard card={{ id:"launch-K",rank:"K",suit:"clubs" }} styleId="royal" width={102} flat disabled />
        </Animated.View>
        <Animated.View style={[styles.card, styles.cardCenter, {transform:[
          { translateY: reducedMotion ? 0 : reveal.interpolate({inputRange:[0,0.65,1],outputRange:[28,-6,0]}) },
          { rotate: reducedMotion ? "-4deg" : reveal.interpolate({inputRange:[0,1],outputRange:["7deg","-4deg"]}) }
        ]}]}>
          <PlayingCard card={{ id:"launch-A",rank:"A",suit:"spades" }} styleId="royal" width={102} flat disabled />
          {!reducedMotion && <Animated.View style={{position:"absolute",top:-30,bottom:-30,width:38,transform:[{translateX:reveal.interpolate({inputRange:[0,0.5,1],outputRange:[-65,-65,155]})},{rotate:"23deg"}]}}>
            <LinearGradient colors={["#FFFFFF00","#FFF7C996","#FFFFFF00"]} start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill}/>
          </Animated.View>}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

export function StartupScreen(props: StartupScreenProps) {
  const { width, height } = useWindowDimensions();
  const compact = height < 510 || width<720;
  const narrow = width < 460;
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = props.reducedMotion || systemReducedMotion;
  const reveal = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const motion = useRef(new Animated.Value(0)).current;
  const orbit = useRef(new Animated.Value(0)).current;
  const currentStep = PHASE_STEP[props.phase];
  const tip = TABLE_TIPS[Math.max(0, currentStep)];

  useEffect(() => {
    reveal.setValue(reducedMotion ? 1 : 0);
    if (reducedMotion) return;
    const entrance = Animated.timing(reveal, { toValue: 1, duration: 940, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    entrance.start();
    return () => entrance.stop();
  }, [reducedMotion, reveal]);

  useEffect(() => {
    if (reducedMotion) { motion.setValue(0); orbit.setValue(0); return; }
    if (props.stalled) return;
    motion.setValue(0);
    orbit.setValue(0);
    const float = Animated.loop(Animated.sequence([
      Animated.timing(motion, { toValue: 1, duration: 3_800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(motion, { toValue: 0, duration: 3_800, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
    ]));
    const rotate = Animated.loop(Animated.timing(orbit, { toValue: 1, duration: 16_000, easing: Easing.linear, useNativeDriver: true }));
    float.start(); rotate.start();
    return () => { float.stop(); rotate.stop(); };
  }, [motion, orbit, props.stalled, reducedMotion]);

  return (
    <LinearGradient colors={["#102938", "#07131F", "#07131F"]} style={[styles.root, compact && styles.rootCompact]}>
      <ArenaBackdrop reveal={reveal} motion={motion} reducedMotion={reducedMotion} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <Animated.View style={[styles.content, compact && styles.contentCompact, { opacity: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.18, 1] }), transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>
        <View style={[styles.hero, narrow && styles.heroNarrow]}>
          <View style={[styles.copy, compact && styles.copyCompact]}>
            <View style={styles.brand}><Image accessible={false} source={require("../../../assets/arena-crest-v5.png")} resizeMode="contain" fadeDuration={0} style={styles.brandCrest} /><Text style={styles.eyebrow}>ROYALE  ♠  CARDS</Text></View>
            <Text style={[styles.title, compact && styles.titleCompact]}>Bhabhi{"\n"}<Text style={styles.titleDot}>Thulla</Text></Text>
            <Text style={[styles.tagline, compact && styles.taglineCompact]}>Play your cards. Escape the table.</Text>
            {!narrow && <View style={styles.signature}><MaterialCommunityIcons name="cards-outline" size={14} color={colors.gold} /><Text style={styles.signatureText}>THE ACE OF SPADES OPENS</Text></View>}
          </View>
          {!narrow && <LoadingCards motion={motion} orbit={orbit} reveal={reveal} reducedMotion={reducedMotion} compact={compact} />}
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
        {!props.stalled && <View style={[styles.tip, compact && styles.tipCompact]}><Text style={styles.tipLabel}><Phrase label={"TABLE TIP"}/></Text><Text style={styles.tipText}>{tip}</Text></View>}
      </Animated.View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden", padding: 30 },
  rootCompact: { paddingHorizontal: 30, paddingVertical: 14 },
  backgroundArt: { position: "absolute", top: -25, left: -25, right: -25, bottom: -25, opacity: 0.94 },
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
  title: { color: colors.ivory, fontSize: 56, lineHeight: 57, fontWeight: "900", letterSpacing: -1.8, marginTop: 14 },
  titleCompact: { fontSize: 46, lineHeight: 47, marginTop: 4 }, titleDot: { color: "#ffda8a" },
  tagline: { color: "#CBD8DF", fontSize: 14, marginTop: 15 }, taglineCompact: { fontSize: 11, marginTop: 9 },
  signature: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 20 }, signatureText: { fontSize: 8, fontWeight: "700", letterSpacing: 1.1, color: "#8CA5B7" },
  cardsStage: { width: 265, height: 252, alignItems: "center", justifyContent: "center" },
  cardsStageCompact: { width: 215, height: 177, transform: [{ scale: 0.82 }] },
  cardHalo: { position: "absolute", width: 202, height: 202, borderRadius: 101, backgroundColor: "rgba(117,220,198,0.055)", borderWidth: 1, borderColor: "rgba(117,220,198,0.1)" },
  orbit: { position: "absolute", width: 238, height: 238, borderRadius: 119, borderWidth: 1, borderColor: "rgba(237,191,120,0.15)" },


  floatingFan: { width: 210, height: 184 },
  card: { position: "absolute", width: 102, height: 143, overflow:"hidden", borderRadius: 8, backgroundColor:"#FFF9EB" },
  cardLeft: { left: 0, top: 23 },
  cardRight: { right: 0, top: 23 },
  cardCenter: { left: 54, top: 1, transform: [{ rotate: "-4deg" }] },
  statusPanel: { marginTop: 15, padding: 18, borderRadius: 14, backgroundColor: "rgba(6,28,37,0.90)", borderWidth: 1, borderColor: "rgba(255,214,149,0.35)" },
  statusPanelCompact: { marginTop: 7, padding: 11, borderRadius: 11 },
  loading: { flexDirection: "row", gap: 10, alignItems: "center" }, statusIcon: { width: 29, height: 29, alignItems: "center", justifyContent: "center" }, statusCopy: { flex: 1 },
  statusLabel: { color: colors.gold, fontSize: 8, fontWeight: "800", letterSpacing: 1.5 }, message: { color: colors.ivory, fontSize: 12, marginTop: 4 }, versionMark: { color: "#59758B", fontSize: 9, fontWeight: "700", letterSpacing: 2 },
  steps: { flexDirection: "row", gap: 12, marginTop: 12 }, step: { flex: 1, gap: 6 }, stepLine: { height: 2, borderRadius: 1, backgroundColor: "#2A3C4D" }, stepLineComplete: { backgroundColor: colors.emerald }, stepLineActive: { backgroundColor: colors.gold }, stepText: { color: "#6D8597", fontSize: 7, fontWeight: "800", letterSpacing: 1 }, stepTextActive: { color: "#BACBD7" },
  detail: { color: colors.ivoryMuted, fontSize: 10, marginTop: 10 }, error: { color: colors.danger, fontSize: 11, lineHeight: 16, marginTop: 10 },
  actions: { flexDirection: "row", gap: 10, marginTop: 12 }, retry: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: colors.gold, minHeight: 44, paddingHorizontal: 19, borderRadius: 8, justifyContent: "center" }, retryText: { color: colors.ink, fontSize: 12, fontWeight: "800" },
  offline: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingHorizontal: 19, borderRadius: 8, justifyContent: "center", borderWidth: 1, borderColor: colors.whiteLine }, offlineText: { color: colors.ivory, fontSize: 12, fontWeight: "700" },
  tip: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 9, paddingHorizontal: 3, marginTop: 16 }, tipCompact: { marginTop: 9 }, tipLabel: { color: colors.gold, fontSize: 7, fontWeight: "800", letterSpacing: 1.3 }, tipText: { color: "#92AABB", fontSize: 10 }
});
