import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { PublicGameState, ThullaEventPayload } from "@getaway-cards/shared";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { THULLA_LANDING_MS, collectTableMoments, createTableMomentCursor, type EscapeMoment, type TableMoment, type ThullaMoment } from "@/game/tableMoments";
import type { TableEffectsQuality } from "@/theme/gameAppearance";
import { colors } from "@/theme/tokens";
import { CelebrationFireworks } from "@/components/game/CelebrationFireworks";

interface TableMomentsProps {
  state: PublicGameState;
  lastThulla?: ThullaEventPayload;
  localPlayerId?: string;
  reducedMotion?: boolean;
  effectsQuality?: TableEffectsQuality;
  compact?: boolean;
}

// Bursts spill beyond the announcement without intercepting any card taps.
// Every effect follows the same expiring moment clock and cleans up on exit.
export function TableMoments({ state, lastThulla, localPlayerId, reducedMotion = false, effectsQuality = "high", compact = false }: TableMomentsProps) {
  const [initial] = useState(() => createTableMomentCursor(state, lastThulla));
  const cursor = useRef(initial);
  const [moments, setMoments] = useState<TableMoment[]>([]);
  const systemReducedMotion = useReducedMotion();
  const still = reducedMotion || systemReducedMotion || effectsQuality === "off";

  useEffect(() => {
    const now = Date.now();
    const previousKey = cursor.current.tableKey;
    const result = collectTableMoments(cursor.current, state, lastThulla, now);
    cursor.current = result.cursor;
    if (!result.moments.length && previousKey === result.cursor.tableKey) return;
    setMoments(previous => {
      const current = previousKey === result.cursor.tableKey ? previous.filter(moment => moment.endsAt > now) : [];
      if (!result.moments.length && current.length === previous.length) return previous;
      return [...current, ...result.moments];
    });
  }, [lastThulla, state]);

  useEffect(() => {
    if (!moments.length) return;
    const timer = setTimeout(() => setMoments(current => current.filter(moment => moment.endsAt > Date.now())),
      Math.max(1, Math.min(...moments.map(moment => moment.endsAt)) - Date.now()));
    return () => clearTimeout(timer);
  }, [moments]);

  const thulla = moments.filter((moment): moment is ThullaMoment => moment.kind === "thulla").at(-1);
  const escapes = moments.filter((moment): moment is EscapeMoment => moment.kind === "escape");
  const escape = escapes.find(moment => moment.playerId === localPlayerId) ?? escapes[0];


  return (
    <>
      <ThullaNotice moment={thulla} localId={localPlayerId} compact={compact} still={still} rich={effectsQuality==="high"} />
      <View pointerEvents="none" style={[styles.layer, compact && styles.layerCompact, thulla && {paddingBottom: compact ? 104 : 130}]}>
      {escape && (thulla
        ? <View accessibilityLiveRegion="polite" style={styles.escapeRibbon}>
            <MaterialCommunityIcons name="crown" size={14} color={colors.goldBright} />
            <Text numberOfLines={1} style={styles.escapeRibbonText}>{escapes.map(item => `${item.playerId === localPlayerId ? "You" : item.name} · ${item.rank === 1 ? "first out" : `escape #${item.rank}`}`).join("   /   ")}</Text>
          </View>
        : <MomentCard key={escape.id} moment={escape} localPlayerId={localPlayerId} compact={compact} still={still} rich={effectsQuality === "high" && !still} additionalEscapes={escapes.filter(item => item.id !== escape.id)} />)}
      </View>
    </>
  );
}

// Keep one native layer ready at the centre of the board. The burst and panel
// share a single native clock, including the delay for the landing card.
const ThullaNotice = memo(function ThullaNotice({moment, localId, compact, still, rich}: {
  moment?: ThullaMoment; localId?: string; compact: boolean; still: boolean; rich:boolean;
}) {
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    fade.setValue(0);
    if (!moment) return;
    const delay = Math.max(0, moment.startedAt + THULLA_LANDING_MS - Date.now());
    const duration = Math.max(0, moment.endsAt - Date.now() - delay);
    if (duration < 80) return;
    const timer = setTimeout(() => {
      if (still) { fade.setValue(1); return; }
      Animated.timing(fade, {toValue: 1, duration, easing: Easing.linear,
        useNativeDriver: true, isInteraction: false}).start();
    }, delay);
    return () => { clearTimeout(timer); fade.stopAnimation(); };
  }, [moment, fade, still]);
  const giver = moment?.giverId === localId ? "You" : moment?.giverName;
  const receiver = moment?.receiverId === localId ? "You" : moment?.receiverName;
  return <Animated.View testID="table-thulla-moment" pointerEvents="none" accessible={!!moment}
    accessibilityLiveRegion="polite" accessibilityElementsHidden={!moment}
    accessibilityLabel={moment ? giver + " gave Thulla. " + receiver + " picked up " + moment.cardCount + " cards." : undefined}
    style={[styles.notice, compact && styles.smallNotice, {opacity: still ? fade : fade.interpolate({
      inputRange:[0,0.09,0.86,1],outputRange:[0,1,1,0]}),
      transform:[{scale:still?1:fade.interpolate({inputRange:[0,0.11,0.18,0.86,1],outputRange:[0.84,1.055,1,1,0.96]})}]}]}>
    <LinearGradient colors={["#7B3224","#401C21","#24111C"]} style={[StyleSheet.absoluteFill,{borderRadius:12}]} />
    <View style={[styles.topLine,{backgroundColor:"#FFE6A4"}]} />
    {!still && <CelebrationFireworks progress={fade} escape={false} dense={false} light={!rich}/>}
    <View style={{flexDirection:"row",alignItems:"center",gap:10}}>
      <MaterialCommunityIcons name="lightning-bolt" color="#FFBA4C" size={19}/>
    <Text style={styles.badge}>{moment ? "THULLA!" : ""}</Text>
      <MaterialCommunityIcons name="lightning-bolt" color="#FFBA4C" size={19}/>
    </View>
    <Text style={styles.route} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
      {moment ? giver + " → " + receiver + "  ·  " + moment.cardCount + " cards" : ""}
    </Text>
  </Animated.View>;
});

function MomentCard({ moment, localPlayerId, compact, still, rich, additionalEscapes = [] }: {
  moment: EscapeMoment; localPlayerId?: string; compact: boolean; still: boolean; rich: boolean; additionalEscapes?: EscapeMoment[];
}) {
  const progress = useRef(new Animated.Value(0)).current;
  const accent = "#85E1C3";
  useEffect(() => {
    const total = Math.max(1, moment.endsAt - moment.startedAt);
    progress.setValue(Math.max(0, Math.min(1, (Date.now() - moment.startedAt) / total)));
    if (still) return;
    const animation = Animated.timing(progress, { toValue: 1, duration: Math.max(1, moment.endsAt - Date.now()), easing: Easing.linear, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [moment.endsAt, moment.startedAt, progress, still]);
  const opacity = still ? 1 : progress.interpolate({ inputRange: [0, 0.07, 0.9, 1], outputRange: [0, 1, 1, 0], extrapolate: "clamp" });
  const title = moment.rank === 1 ? "FIRST OUT!" : "ESCAPED!";
  const eyebrow = moment.playerId === localPlayerId ? "YOU'RE CLEAR" : "A GREAT ESCAPE";
  const detail = `${moment.playerId === localPlayerId ? "You" : moment.name} · ${moment.rank === 1 ? "First to clear the hand" : `Escape #${moment.rank}`}`;
  return (
    <Animated.View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${title} ${eyebrow}. ${detail}`} testID="table-escape-moment"
      style={[styles.moment, compact && styles.momentCompact, { opacity, transform: rich ? [
        { translateY: progress.interpolate({ inputRange: [0, 0.14, 0.82, 1], outputRange: [10, 0, 0, -6], extrapolate: "clamp" }) },
        { scale: progress.interpolate({ inputRange: [0, 0.12, 0.23, 1], outputRange: [0.92, 1.035, 1, 1], extrapolate: "clamp" }) }
      ] : [] }]}>
      {!still && <CelebrationFireworks progress={progress} escape dense={false} />}
      <View style={[styles.panel, compact && styles.panelCompact, { borderColor: `${accent}A6` }]}>
        <LinearGradient colors={["#17483F", "#142F3A", "#102331"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={[styles.topLine, { backgroundColor: accent }]} />
        <View style={[styles.emblem, compact && styles.emblemCompact, { borderColor: `${accent}70` }]}>
          <MaterialCommunityIcons name={moment.rank === 1 ? "crown" : "trophy-outline"} size={compact ? 31 : 40} color={colors.goldBright} />
        </View>
        <View style={styles.copy}>
          <Text numberOfLines={1} style={[styles.eyebrow, compact && styles.eyebrowCompact, { color: accent }]}>{eyebrow}</Text>
          <Text style={[styles.title, compact && styles.titleCompact, { color: "#FFF0B3" }]}>{title}</Text>
          <Text numberOfLines={1} style={[styles.detail, compact && styles.detailCompact]}>{detail}</Text>
          {additionalEscapes.length > 0 && <Text numberOfLines={1} style={styles.alsoEscaped}>{additionalEscapes.map(item => item.name).join(" & ")} also escaped</Text>}
        </View>
        <View style={[styles.rank, { borderColor: `${accent}70` }]}><Text style={styles.rankText}>#{moment.rank}</Text></View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  notice: {position:"absolute", alignSelf:"center", top:"50%", marginTop:-44, width:330, height:88, zIndex:91, elevation:10,
    backgroundColor:"#321D18", borderWidth:1.5, borderColor:"#F2BB79", borderRadius:13,
    justifyContent:"center", alignItems:"center", paddingHorizontal:6},
  smallNotice: {marginTop:-33, width:258, height:66, borderRadius:13},
  badge: {fontSize:22, lineHeight:27, fontWeight:"900", letterSpacing:1.3, color:"#FFD685"},
  route: {fontSize:13, lineHeight:18, fontWeight:"700", color:"#FFF4DF"},
  layer: { position: "absolute", top: 0, bottom: 0, left: "15%", right: "15%", alignItems: "center", justifyContent:"center", gap: 7, zIndex: 90 },
  layerCompact: { left: "12%", right: "12%", gap: 5 },
  moment: { width: "100%", maxWidth: 410 },
  momentCompact: { maxWidth: 300 },
  panel: { minHeight: 102, borderWidth: 1, borderRadius: 13, overflow: "hidden", paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 13, backgroundColor: colors.panel, shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 15, shadowOffset: { width: 0, height: 5 }, elevation: 8 },
  panelCompact: { minHeight: 74, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, gap: 9 },
  topLine: { position: "absolute", top: 0, left: "14%", right: "14%", height: 2, borderRadius: 2 },
  emblem: { width: 66, height: 66, borderRadius: 33, borderWidth: 1, backgroundColor: "rgba(4,16,24,0.45)", alignItems: "center", justifyContent: "center" },
  emblemCompact: { width: 45, height: 45, borderRadius: 23 },
  copy: { flex: 1, minWidth: 0 },
  eyebrow: { fontSize: 8, fontWeight: "800", letterSpacing: 1.1 },
  eyebrowCompact: { fontSize: 7, letterSpacing: 0.7 },
  title: { color: colors.ivory, fontSize: 30, lineHeight: 34, fontWeight: "900", letterSpacing: 1 },
  titleCompact: { fontSize: 23, lineHeight: 27, letterSpacing: 0.8 },
  detail: { color: "#D9E6E8", fontSize: 11, fontWeight: "600", marginTop: 1 },
  detailCompact: { fontSize: 9 },
  rank: { width: 37, height: 37, borderRadius: 19, borderWidth: 1, backgroundColor: "rgba(2,15,20,0.4)", alignItems: "center", justifyContent: "center" },
  rankText: { color: colors.goldBright, fontSize: 14, fontWeight: "900" },
  alsoEscaped: { color: colors.emeraldSoft, fontSize: 8, marginTop: 3 },
  escapeRibbon: { maxWidth: 350, minHeight: 27, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: "#123A35", borderWidth: 1, borderColor: "#81C7AA", flexDirection: "row", alignItems: "center", gap: 6 },
  escapeRibbonText: { flexShrink: 1, color: "#E0F5E9", fontSize: 9, fontWeight: "700" },
});
