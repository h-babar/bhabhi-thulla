import {LASERS,useAppearanceStore} from "@/store/appearanceStore";
import type { PublicPlayerState } from "@getaway-cards/shared";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { OpponentHand } from "@/components/game/OpponentHand";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { PlayerWinCelebration } from "@/components/game/PlayerWinCelebration";
import type { SeatGeometry } from "@/game/seatLayout";
import type { getSceneControlTheme } from "@/theme/tableAtmosphere";

type SceneSeatPalette = ReturnType<typeof getSceneControlTheme>;

interface PlayerSeatProps {
  player: PublicPlayerState;
  seat: SeatGeometry;
  active: boolean;
  compact: boolean;
  crowded: boolean;
  isLocal?: boolean;
  cardBackId?: string;
  localTop?: number;
  dealing?: boolean;
  escapeRank?: number;
  turnAttention?: boolean;
  reducedMotion?: boolean;
  scenePalette?: SceneSeatPalette;
}

function PlayerSeatComponent({ player, seat, active, compact, crowded, isLocal = false, cardBackId = "classic", localTop, dealing = false, escapeRank, turnAttention = false, reducedMotion = false, scenePalette }: PlayerSeatProps) {
  const systemReducedMotion = useReducedMotion();
  const previousRank = useRef(escapeRank);
  const [celebrating, setCelebrating] = useState(false);
  useEffect(() => {
    const justEscaped = Boolean(escapeRank && !previousRank.current);
    previousRank.current = escapeRank;
    if (!justEscaped) {
      if (!escapeRank) setCelebrating(false);
      return;
    }
    setCelebrating(true);
    const timer = setTimeout(() => setCelebrating(false), 3_000);
    return () => clearTimeout(timer);
  }, [escapeRank]);
  const topSeat = seat.fanSide === "below";
  const avatarSize = compact ? (isLocal ? 32 : topSeat ? 30 : 38) : 60;
  const escaped = Boolean(escapeRank);
  const pressure = !escaped && player.handCount <= 2;
  const accent = escaped ? "#8AE8C8" : turnAttention ? "#FFE1A0" : active ? scenePalette?.activeSeat ?? "#8DE5EF" : scenePalette?.seatBorder ?? "#8B9FB4";
  const entrance=useAppearanceStore(s=>s.effectsQuality==="off"?"Still":s.entrance);
  const frame=useAppearanceStore(s=>LASERS[s.laser]);
  const legendary=!player.isBot&&["Jade Ace","Night Owl","Sky Pirate","Coral King","Moon Dancer","Star Gazer","Golden Phoenix","Crown Keeper","Thulla Master","Escape Artist","Unstoppable","World Champion","Royal Challenger","Elite Champion","Royal Champion","Grandmaster","World’s Elite"].includes(player.rankBadge??"");
  const accentGold=player.rankBadge==="Golden Phoenix"||player.rankBadge==="Crown Keeper"?"#ffd45a":player.rankBadge==="Unstoppable"?"#ff8d52":player.rankBadge==="Escape Artist"?"#67efc1":player.rankBadge==="Thulla Master"?"#af98ff":player.rankBadge==="World Champion"?"#ffdc70":player.rankBadge==="Royal Challenger"?"#a5eeff":"#f5bdff";
  const arrival=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    if(reducedMotion || systemReducedMotion || entrance==="Still"){arrival.setValue(1);return;}
    arrival.setValue(.6);
    const intro=Animated.timing(arrival,{toValue:1,duration:legendary?960:420,useNativeDriver:true,isInteraction:false});
    intro.start();
    return ()=>intro.stop();
  },[arrival,legendary,player.id,reducedMotion,systemReducedMotion,entrance]);
  const pulse = useRef(new Animated.Value(0)).current;
  const status = escapeRank
    ? escapeRank === 1 ? "Escaped first!" : "Escaped!"
    : player.connectionState === "disconnected"
    ? "Disconnected"
    : player.autoPlayEnabled || player.controlState !== "human"
      ? "Bot playing"
      : active
        ? isLocal
          ? "Your turn"
          : "Thinking"
        : legendary ? player.rankBadge : "Waiting";

  useEffect(() => {
    if (!active || reducedMotion || systemReducedMotion) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 760, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 760, useNativeDriver: true })
    ]));
    animation.start();
    return () => animation.stop();
  }, [active, pulse, reducedMotion, systemReducedMotion]);

  return (
    <View
      testID={`player-seat-${player.id}`}
      accessibilityLabel={`${player.username}, ${player.handCount} cards, ${status}`}
      style={[
        styles.seat,
        {
          left: `${seat.x}%`,
          top: isLocal ? localTop : `${seat.y}%`,
          width: isLocal ? (compact ? 146 : 202) : compact ? 108 : 148,
          ...(isLocal ? { flexDirection: "row-reverse" as const, justifyContent: "center" as const, gap: compact ? 9 : 14 } : {}),
          zIndex: celebrating ? 45 : isLocal ? 36 : 20,
          transform: [
            { translateX: isLocal ? (compact ? -73 : -101) : compact ? -54 : -74 },
            { translateY: isLocal ? (compact ? 0 : -11) : topSeat ? (compact ? -19 : -33) : compact ? -48 : -65 }
          ]
        }
      ]}
    >
      <View style={[styles.nameplate, isLocal && {borderColor:frame}, compact && styles.nameplateCompact, compact && (topSeat || isLocal) && styles.nameplateSmall, scenePalette && { borderColor: scenePalette.seatBorder }, (active || celebrating) && styles.nameplateActive, escaped && styles.nameplateEscaped, turnAttention && styles.nameplateAttention]}>
        <LinearGradient pointerEvents="none" colors={turnAttention ? ["#FFE9B7", "#DFAD60", "#C58D45"] : escaped ? ["#1D5149", "#102F31", "#091C24"] : scenePalette ? [scenePalette.seat[0], scenePalette.seat[1], scenePalette.seat[1]] : ["#294453", "#112634", "#07131E"]} locations={[0, 0.45, 1]} style={[StyleSheet.absoluteFill, styles.plateFill]} />
        <View pointerEvents="none" style={[styles.plateSheen, { backgroundColor: accent }]} />
        <View pointerEvents="none" style={[styles.plateWing, { borderColor: accent }]} />
        <View style={styles.nameRow}>
          <View style={[styles.stateDot, active && styles.stateDotActive, escapeRank ? styles.stateDotEscaped : undefined, player.connectionState === "disconnected" && styles.stateDotOffline, turnAttention && styles.stateDotAttention]} />
          <Text numberOfLines={1} style={[styles.name, compact && styles.nameCompact, scenePalette && { color: scenePalette.foreground }, turnAttention && styles.attentionName]}>{turnAttention ? "YOUR TURN" : player.username}</Text>
        </View>
        <Text numberOfLines={1} style={[styles.status, compact && styles.statusCompact, active && styles.statusActive, scenePalette && { color: active ? scenePalette.foreground : scenePalette.muted }, turnAttention && styles.attentionStatus]}>{turnAttention ? "Make your move" : status}</Text>
        {active && <View pointerEvents="none" style={[styles.activePlateEdge, scenePalette && { backgroundColor: scenePalette.activeSeat, shadowColor: scenePalette.activeSeat }, turnAttention && styles.activePlateEdgeAttention]} />}
      </View>
      <View testID={isLocal ? "local-player-avatar" : `player-avatar-${player.id}`} style={[styles.avatarWrap, { width: avatarSize, height: avatarSize, borderRadius: avatarSize / 2 }]}>
        {scenePalette ? <ScenicChair palette={scenePalette} size={avatarSize} active={active} /> : <View pointerEvents="none" style={[styles.podium, { width: avatarSize + 19, borderColor: escaped ? "#468B79" : "#47505A" }]} />}
        <LinearGradient pointerEvents="none" colors={escaped ? ["#B9FFE6", "#356B63", "#173C3B", "#71CBB0"] : scenePalette ? [scenePalette.seatMaterial.edge, scenePalette.seatMaterial.back, scenePalette.seatMaterial.cushion, scenePalette.seatMaterial.edge] : active ? ["#FBE5B5", "#A27D48", "#283D45", "#E3BE7C"] : ["#A5B2BD", "#465463", "#17232F", "#647784"]} locations={[0, 0.25, 0.65, 1]} style={[styles.medallion, scenePalette && styles.scenicPortraitFrame]} />
        <View pointerEvents="none" style={[styles.frameInset, { borderColor: escaped ? "#183E39" : scenePalette?.seatMaterial.edge ?? "#101E2A" }, scenePalette && { backgroundColor: scenePalette.seatMaterial.cushion }]} />
        {active && <Animated.View pointerEvents="none" style={[styles.activeAura, { width: avatarSize + 12, height: avatarSize + 12, borderRadius: (avatarSize + 12) / 2, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.28] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1.04] }) }] }]} />}
        {active && <View pointerEvents="none" style={[styles.activeHalo, scenePalette && { borderColor: scenePalette.activeSeat }, turnAttention && styles.attentionHalo]} />}
        {legendary&&<Animated.View pointerEvents="none" style={{position:"absolute",width:avatarSize+12,height:avatarSize+12,borderRadius:avatarSize,borderColor:accentGold,borderWidth:1.5,transform:[{scale:arrival.interpolate({inputRange:[.6,.88,1],outputRange:[1.85,.92,1]})},{rotate:arrival.interpolate({inputRange:[.6,1],outputRange:["-140deg","0deg"]})}]}}>
          {[0,1,2,3].map(i=><View key={i} style={{position:"absolute",top:(avatarSize+9)*(.5+.5*Math.sin(i*Math.PI/2))-3,left:(avatarSize+9)*(.5+.5*Math.cos(i*Math.PI/2))-3,width:6,height:6,transform:[{rotate:"45deg"}],backgroundColor:accentGold}}/>)}
        </Animated.View>}
        <Animated.View style={{opacity:arrival,transform:entrance==="Glide"?[{translateY:arrival.interpolate({inputRange:[.6,1],outputRange:[28,0]})}]:[{scale:arrival}],borderColor:isLocal?frame:accent,borderRadius:avatarSize,borderWidth:1}}><PlayerAvatar name={player.username} url={player.avatarUrl} avatarId={player.avatar} size={avatarSize} /></Animated.View>
        <View pointerEvents="none" style={[styles.framePin, styles.framePinLeft, { backgroundColor: accent }]} />
        <View pointerEvents="none" style={[styles.framePin, styles.framePinRight, { backgroundColor: accent }]} />
        {legendary && <Animated.View style={[styles.botMark,{opacity:arrival,borderColor:"#ffcf66",transform:[{scale:arrival}]}]}><MaterialCommunityIcons name="crown" size={13} color="#ffdc76"/></Animated.View>}
        {player.isBot && !escapeRank && <View style={styles.botMark}><MaterialCommunityIcons name="robot-outline" size={compact ? 9 : 12} color="#B7D6DD" /></View>}
        {escapeRank && !celebrating && <View style={styles.escapeMark}><MaterialCommunityIcons name="crown" size={compact ? 10 : 15} color="#FFE5B5" /></View>}
        {celebrating && escapeRank && <PlayerWinCelebration size={avatarSize} name={player.username} rank={escapeRank} reducedMotion={reducedMotion} />}
        <LinearGradient colors={escaped ? ["#8FE3C5", "#65B79E"] : pressure ? ["#FFE7A7", "#C7954C"] : scenePalette?.seat ?? ["#3C586B", "#122A3D"]} style={[styles.countBadge, compact && styles.countCompact, scenePalette && { borderColor: scenePalette.seatBorder }, (escaped || pressure) && styles.countBadgeBright]}>
          <Text style={[styles.countText, compact && styles.countTextCompact, scenePalette && { color: scenePalette.foreground }, (escaped || pressure) && styles.countTextBright]}>{escapeRank ? `#${escapeRank}` : player.handCount}</Text>
        </LinearGradient>
      </View>
      {!isLocal && <OpponentHand count={player.handCount} seat={seat} compact={compact} crowded={crowded} cardBackId={cardBackId} dealing={dealing} reducedMotion={reducedMotion || systemReducedMotion} />}
    </View>
  );
}

export const PlayerSeat = memo(PlayerSeatComponent);

/** A chair stays inside the portrait's existing frame/podium footprint. */
function ScenicChair({ palette, size, active }: { palette: SceneSeatPalette; size: number; active: boolean }) {
  const material = palette.seatMaterial;
  return <View testID="scenic-player-chair" pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
    <LinearGradient testID="scenic-chair-back" colors={[material.back, material.cushion]} style={[styles.chairBack, { width: size + 12, height: size + 10, borderColor: material.edge }]}>
      <View style={[styles.chairUpholstery, { borderColor: material.edge, backgroundColor: material.cushion }]} />
      <View style={[styles.chairCrown, { backgroundColor: material.edge }]} />
      <View style={[styles.chairPost, styles.chairPostLeft, { backgroundColor: material.edge }]} />
      <View style={[styles.chairPost, styles.chairPostRight, { backgroundColor: material.edge }]} />
    </LinearGradient>
    <View testID="scenic-chair-plinth" style={[styles.chairPlinth, { width: size + 18, backgroundColor: material.plinth, borderColor: material.edge, shadowColor: material.glow, shadowOpacity: active ? 0.36 : 0.15 }]} />
  </View>;
}

const styles = StyleSheet.create({
  scenicPortraitFrame: { left: -3, right: -3, top: -3, bottom: -3, borderRadius: 11, shadowOpacity: 0.25 },
  chairBack: { position: "absolute", left: -6, top: -7, borderTopLeftRadius: 13, borderTopRightRadius: 13, borderBottomLeftRadius: 5, borderBottomRightRadius: 5, borderWidth: 1.5 },
  chairUpholstery: { position: "absolute", top: 4, left: 4, right: 4, bottom: 3, borderRadius: 9, borderWidth: 0.5 },
  chairCrown: { position: "absolute", left: "26%", right: "26%", height: 2, top: 1, borderRadius: 2, opacity: 0.8 },
  chairPost: { position: "absolute", width: 2, top: 9, bottom: 0, opacity: 0.7 },
  chairPostLeft: { left: 1 }, chairPostRight: { right: 1 },
  chairPlinth: { position: "absolute", alignSelf: "center", bottom: -7, height: 12, borderTopLeftRadius: 3, borderTopRightRadius: 3, borderBottomLeftRadius: 14, borderBottomRightRadius: 14, borderWidth: 1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  nameplateAttention: { backgroundColor: "#EBC788", borderColor: "#FFE7B7", borderWidth: 1.5, shadowColor: "#E8B965", shadowOpacity: 0.28, shadowRadius: 10 },
  nameplateEscaped: { borderColor: "#76CDB3" },
  plateFill: { borderRadius: 6 },
  plateSheen: { position: "absolute", height: 1, left: 8, right: 8, top: 1, opacity: 0.7 },
  plateWing: { position: "absolute", width: 8, height: 13, borderLeftWidth: 2, borderTopWidth: 1, left: -3, top: 5, transform: [{ skewY: "-14deg" }], opacity: 0.9 },
  attentionName: { color: "#112B3D", fontWeight: "900", letterSpacing: 0.7 },
  attentionStatus: { color: "#17313A", fontWeight: "700" },
  attentionHalo: { borderColor: "#FFE4AA", borderWidth: 2.5, shadowColor: "#DDB06B", shadowOpacity: 0.5, shadowRadius: 10 },
  seat: {
    position: "absolute",
    zIndex: 20,
    alignItems: "center"
  },
  nameplate: {
    minWidth: 90,
    maxWidth: 132,
    height: 34,
    borderRadius: 7,
    backgroundColor: "#0B1A27",
    borderWidth: 1,
    borderColor: "#526373",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 11,
    marginBottom: 1,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 3 },
    zIndex: 3
  },
  nameplateActive: {
    borderColor: "#93DAE3",
    backgroundColor: "rgba(23, 49, 62, 0.98)"
  },
  nameplateCompact: { minWidth: 76, maxWidth: 100, height: 28, paddingHorizontal: 7, borderRadius: 5 },
  nameplateSmall: { height: 26 },
  nameRow: { maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: 4 },
  stateDot: { width: 4, height: 4, borderRadius: 1, transform: [{ rotate: "45deg" }], backgroundColor: "#8FA2B0" },
  stateDotActive: { backgroundColor: "#F2CE91" },
  stateDotEscaped: { backgroundColor: "#8DDBBB" },
  stateDotOffline: { backgroundColor: "#D88586" },
  stateDotAttention: { backgroundColor: "#194357" },
  activePlateEdge: { position: "absolute", height: 2, left: 10, right: 10, bottom: -1, backgroundColor: "#90E6EB", shadowColor: "#64C9E6", shadowOpacity: 0.6, shadowRadius: 4 },
  activePlateEdgeAttention: { backgroundColor: "#FFF0CE" },
  name: {
    flexShrink: 1,
    color: "#EAF2F7",
    fontSize: 12,
    lineHeight: 14,
    fontWeight: "800"
  },
  nameCompact: { fontSize: 11, lineHeight: 13 },
  status: {
    color: "#8FAEBF",
    fontSize: 9,
    lineHeight: 10,
    fontWeight: "500"
  },
  statusCompact: { fontSize: 8, lineHeight: 9 },
  statusActive: { color: "#BCEBF0" },
  avatarWrap: { alignItems: "center", justifyContent: "center", zIndex: 2 },
  podium: { position: "absolute", bottom: -7, height: 12, borderRadius: 6, borderWidth: 1, backgroundColor: "#07121C", shadowColor: "#000", shadowOpacity: 0.65, shadowRadius: 4, shadowOffset: { width: 0, height: 3 } },
  medallion: { position: "absolute", left: -6, top: -5, right: -6, bottom: -5, borderRadius: 12, borderWidth: 1, borderColor: "#182B39", shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 5, shadowOffset: { width: 0, height: 3 } },
  frameInset: { position: "absolute", left: -3, top: -2, right: -3, bottom: -2, borderRadius: 10, borderWidth: 1.5, backgroundColor: "#0B1822" },
  framePin: { position: "absolute", width: 2, height: 8, borderRadius: 1, top: "42%", opacity: 0.85, zIndex: 4 },
  framePinLeft: { left: -5 },
  framePinRight: { right: -5 },
  botMark: { position: "absolute", top: -6, right: -8, width: 15, height: 15, borderRadius: 4, backgroundColor: "#112535", borderWidth: 1, borderColor: "#7B98A6", alignItems: "center", justifyContent: "center", zIndex: 5 },
  escapeMark: { position: "absolute", top: -8, left: -6, width: 18, height: 18, borderRadius: 9, backgroundColor: "#563823", borderWidth: 1, borderColor: "#DABB85", alignItems: "center", justifyContent: "center", zIndex: 5 },
  activeAura: { position: "absolute", borderWidth: 1, borderColor: "#E9C88C", backgroundColor: "rgba(229,188,114,0.05)" },
  activeHalo: { position: "absolute", left: -4, right: -4, top: -4, bottom: -4, borderRadius: 999, borderWidth: 2, borderColor: "#E9C88C", backgroundColor: "rgba(229,188,114,0.06)" },
  countBadge: {
    position: "absolute",
    right: -5,
    bottom: -2,
    minWidth: 25,
    height: 25,
    borderRadius: 7,
    backgroundColor: "#0D2D41",
    borderWidth: 1,
    borderColor: "#91A7B5",
    borderBottomWidth: 2,
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5
  },
  countCompact: {
    minWidth: 19,
    height: 19,
    borderRadius: 5
  },
  countBadgeBright: { borderColor: "#DCE3BB" },
  countTextBright: { color: "#14282C" },
  countTextCompact: { fontSize: 9 },
  countText: {
    color: "#F1F6FA",
    fontSize: 12,
    fontWeight: "900"
  }
});
