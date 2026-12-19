import {SalonInlay} from "./SalonInlay";
import type { PublicGameState } from "@getaway-cards/shared";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect, useMemo, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { CenterTrick, type PlayerSeatAssignment } from "@/components/game/CenterTrick";
import { DealAnimationLayer } from "@/components/game/DealAnimationLayer";
import { PlayerHand } from "@/components/game/PlayerHand";
import { PlayerSeat } from "@/components/game/PlayerSeat";
import { TableAtmosphere } from "@/components/game/TableAtmosphere";
import { getSeatPlan } from "@/game/seatLayout";
import { getCompactTableLayout } from "@/game/tableLayout";
import { getTableTheme, type MobileTableTheme, type TableEffectsQuality } from "@/theme/gameAppearance";
import { getSceneControlTheme, getTableAtmosphere } from "@/theme/tableAtmosphere";

interface LandscapeGameTableProps {
  state: PublicGameState;
  hand: PublicGameState["trick"][number]["card"][];
  viewportWidth?: number;
  width: number;
  height: number;
  compact: boolean;
  selectedCardId?: string;
  themeId?: string;
  cardFaceId?: string;
  cardBackId?: string;
  effectsQuality?: TableEffectsQuality;
  atmosphereId?: string;
  yourTurnReady?: boolean;
  reducedMotion?: boolean;
  active?: boolean;
  onSelectCard: (cardId: string) => void;
  onDoublePlayCard?: (cardId: string) => void;
}

function LandscapeGameTableComponent({
  state,
  hand,
  width,
  viewportWidth = width + 80,
  height,
  compact,
  selectedCardId,
  themeId = "casino",
  cardFaceId = "classic",
  cardBackId = "emerald-bt",
  effectsQuality = "high",
  atmosphereId = "arena",
  yourTurnReady = false,
  reducedMotion = false,
  active = true,
  onSelectCard,
  onDoublePlayCard
}: LandscapeGameTableProps) {
  const feltWidth = width - 36;
  const feltHeight = height - 36;
  const layout = getCompactTableLayout(feltWidth, feltHeight);
  const crowded = state.players.length >= 5;
  const anchors = getSeatPlan(state.players.length, compact ? { viewportWidth, feltWidth } : undefined);
  const localPlayer = state.players.find((candidate) => candidate.isYou) ?? state.players[0];
  const localIndex = localPlayer ? state.players.findIndex((candidate) => candidate.id === localPlayer.id) : -1;
  const opponents = localIndex < 0
    ? []
    : Array.from({ length: state.players.length - 1 }, (_, index) =>
        state.players[(localIndex - index - 1 + state.players.length) % state.players.length]!
      );
  const atmosphere = getTableAtmosphere(atmosphereId);
  // Anchor the new rooms to the straight portions of the inlaid rim.
  // Use the same seats for dealing, played-card origins and avatar placement.
  const inset = Math.max(0, Math.min(5,25-(compact?116:156)*100/feltWidth));
  const plan = !atmosphere.inlaidEdge ? anchors : {
    local:anchors.local,
    opponents:anchors.opponents.map(seat=>{
      if(seat.slot==="topLeft")return {...seat,x:25+inset};
      if(seat.slot==="topRight")return {...seat,x:75-inset};
      if(seat.slot==="left" || seat.slot==="right")return {...seat,y:50};
      return seat;
    })
  };
  const scenic = atmosphere.surfaceMode === "scene";
  const scenePalette = scenic ? getSceneControlTheme(atmosphereId) : undefined;
  const theme = getTableTheme(atmosphere.tableThemeId ?? themeId);
  const rail = { body: theme.body, rail: theme.rail, trim: theme.metal, padded: theme.rail, edge: theme.bodyEdge, accent: theme.metal[1] };
  const lightSurface = theme.id === "platinum";
  const simple = atmosphere.category === "classic";
  const salon=atmosphere.category==="deco";
  const tableRadius = simple ? Math.max(52, height * (theme.texture === "circuit" ? 0.16 : theme.texture === "ornament" ? 0.34 : 0.25)) : height / 2;
  const [dealing, setDealing] = useState(() => state.status === "playing" && (state.dealEndsAt ?? 0) > Date.now());
  const assignments = useMemo<PlayerSeatAssignment[]>(() => {
    if (!localPlayer) return [];
    return [
      {
        playerId: localPlayer.id,
        username: localPlayer.username,
        seat: plan.local,
        isLocal: true
      },
      ...opponents.map((player, index) => ({
        playerId: player.id,
        username: player.username,
        seat: plan.opponents[index]!,
        isLocal: false
      }))
    ];
  }, [localPlayer, opponents, plan]);

  useEffect(() => {
    const remaining = (state.dealEndsAt ?? 0) - Date.now();
    const active = state.status === "playing" && remaining > 0;
    setDealing(active);
    if (!active) return;
    const timer = setTimeout(() => setDealing(false), remaining + 40);
    return () => clearTimeout(timer);
  }, [state.dealEndsAt, state.matchId, state.round, state.status]);

  return (
    <View
      testID={scenic ? "scene-table-layout" : "felt-table-layout"}
      style={[
        styles.tableShell,
        {
          width,
          height,
          borderRadius: tableRadius,
          borderColor: theme.bodyEdge,
          shadowOpacity: effectsQuality === "off" ? 0.18 : effectsQuality === "low" ? 0.24 : 0.32,
          shadowRadius: effectsQuality === "high" ? 20 : 12,
          elevation: effectsQuality === "off" ? 4 : effectsQuality === "low" ? 6 : 10
        },
        scenic && styles.sceneShell
      ]}
    >
      {atmosphere.inlaidEdge && (
        <View testID="scenic-inlaid-edge" pointerEvents="none" style={{position:"absolute",left:16,right:16,top:20,bottom:15,borderRadius:height*.38}}>
          {[
            [0,13,"#080C17A8"],[0,10,"#30212A"],[1,8,atmosphere.secondary],
            [2,6,atmosphere.controlTheme.base[1]],[4,1,atmosphere.primary+"88"],
            [7,1,"#FFE6B2"],[9,3,"#0A111E66"],[14,1,atmosphere.secondary+"88"]
          ].map(([offset,stroke,color])=><View key={String(offset)+String(stroke)} style={[StyleSheet.absoluteFill,{margin:Number(offset),borderRadius:Math.max(2,height*.38-Number(offset)),borderWidth:Number(stroke),borderColor:String(color),transform:[{translateY:stroke===13?4:0}]}]}/>)}
          {[.34,.66].map(x=><View key={x} style={{position:"absolute",left:(width-32)*x-4,bottom:0,width:8,height:8,borderColor:"#FFE5AA",borderWidth:1,backgroundColor:atmosphere.controlTheme.base[1],transform:[{rotate:"45deg"}]}}/>)}
        </View>
      )}
      {!scenic && <>
        <View style={[styles.tableDepth, { borderRadius: tableRadius, backgroundColor: "#010408" }]} />
        <LinearGradient
          colors={rail.body}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: tableRadius }]}
        />
        <LinearGradient
          colors={rail.rail}
          start={{ x: 0.04, y: 0 }}
          end={{ x: 0.96, y: 1 }}
          style={[styles.bodyRail, { borderRadius: tableRadius - 3, borderColor: rail.edge }]}
        />
        <LinearGradient
          colors={rail.trim}
          locations={[0, 0.32, 0.68, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.metalTrim, { borderRadius: tableRadius - 8 }]}
        />
        <LinearGradient
          colors={rail.padded}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={[styles.paddedRail, { borderRadius: tableRadius - 12, borderColor: "rgba(156,211,220,0.2)" }]}
        />
        <View pointerEvents="none" style={[styles.railStitching, { borderRadius: tableRadius - 13, borderColor: theme.metalSoft }]} />
        <View style={[styles.innerMetalLine, { borderRadius: tableRadius - 15, borderColor: theme.innerBorder }]} />
        {!simple && !salon && <View pointerEvents="none" style={styles.railHardware}>
          {["20%", "36%", "64%", "80%"].map((left, index) => <View key={left} style={[styles.railInsert, { left: left as `${number}%`, top: index % 2 ? undefined : 2, bottom: index % 2 ? 2 : undefined }]}>
            <LinearGradient colors={["#1A2D38", "#030A10"]} style={styles.railInsertFace}>
              <View style={styles.railInsertScrew} /><View style={[styles.railInsertLight, { backgroundColor: rail.accent }]} /><View style={styles.railInsertScrew} />
            </LinearGradient>
          </View>)}
        </View>}
        {effectsQuality !== "off" && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <View style={[styles.rimLight, styles.rimLightTopLeft, { backgroundColor: theme.metal[1], opacity: effectsQuality === "high" ? 0.38 : 0.2 }]} />
            <View style={[styles.rimLight, styles.rimLightTopRight, { backgroundColor: theme.metal[1], opacity: effectsQuality === "high" ? 0.38 : 0.2 }]} />
          </View>
        )}
        {effectsQuality !== "off" && (
          <LinearGradient
            pointerEvents="none"
            colors={["rgba(255,255,255,0.09)", "rgba(255,255,255,0.01)", "rgba(0,0,0,0.18)"]}
            locations={[0, 0.38, 1]}
            style={[styles.railGloss, { borderRadius: tableRadius }]}
          />
        )}

        <TableAtmosphere id={atmosphereId} width={width} height={height} quality={effectsQuality} reducedMotion={reducedMotion} active={active} />
      </>}
      <View testID="table-coordinate-frame" style={[styles.feltFrame, { borderRadius: tableRadius - 17, borderColor: theme.innerBorder }, scenic && styles.sceneFrame]}>
        {!scenic && <>
          <View style={[styles.surfaceClip, { borderRadius: tableRadius - 18, backgroundColor: theme.surfaceEdge }]}>
            <Animated.View key={atmosphere.id} entering={reducedMotion ? undefined : FadeIn.duration(320)} style={StyleSheet.absoluteFill}>
              <LinearGradient
                colors={theme.surface}
                locations={[0, 0.36, 0.7, 1]}
                start={{ x: 0.05, y: 0 }}
                end={{ x: 0.95, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              {salon ? <SalonInlay id={atmosphere.id}/> : simple ? <ClubCloth theme={theme} radius={tableRadius - 18} compact={compact} /> : <>
              {theme.id === "casino" && <Image source={require("../../../assets/royale-felt-v3.webp")} resizeMode="cover" fadeDuration={0} style={[StyleSheet.absoluteFill, styles.feltArtwork]} />}
              <View pointerEvents="none" style={styles.surfaceDetail}>
                <View style={[styles.surfaceDiamond, { borderColor: theme.metalSoft }]} />
                <View style={[styles.surfaceDiamond, styles.surfaceDiamondInner, { borderColor: theme.metalSoft }]} />
                {["left", "right"].map(side => <View key={side} style={[styles.surfaceEtching, side === "left" ? { left: "7%" } : { right: "7%" }]}>
                  {[0, 1, 2].map(line => <View key={line} style={{ width: 44 - line * 12, height: 1, backgroundColor: theme.metalSoft, opacity: 0.4, marginVertical: 3 }} />)}
                </View>)}
              </View>
              <LinearGradient pointerEvents="none" colors={["rgba(2,10,18,0.32)", "rgba(2,10,18,0)", "rgba(2,10,18,0.38)"]} locations={[0, 0.44, 1]} style={StyleSheet.absoluteFill} />
              <LinearGradient pointerEvents="none" colors={["rgba(2,10,18,0.25)", "rgba(2,10,18,0)", "rgba(2,10,18,0.25)"]} locations={[0, 0.5, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
              {effectsQuality !== "off" && (
                <>
                  <LinearGradient
                    pointerEvents="none"
                    colors={["rgba(161,220,221,0)", lightSurface ? "rgba(255,255,255,0.12)" : "rgba(161,220,221,0.1)", "rgba(161,220,221,0)"]}
                    locations={[0, 0.5, 1]}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={styles.arenaLight}
                  />
                  <LinearGradient
                    colors={["rgba(255,255,255,0.02)", theme.surfaceHighlight, "rgba(0,0,0,0.03)"]}
                    locations={[0, 0.48, 1]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <SurfaceTexture theme={theme} high={effectsQuality === "high"} />
                </>
              )}
              <View pointerEvents="none" style={styles.watermark}>
                <View style={[styles.crestDiamond, { borderColor: theme.metalSoft }]} />
                <MaterialCommunityIcons name="cards-spade" size={compact ? 26 : 36} color={theme.watermark} />
                {!compact && <Text style={[styles.tableWordmark, { color: theme.watermark }]}>BHABHI THULLA</Text>}
              </View>
              <View pointerEvents="none" style={[styles.playZoneGlow, { backgroundColor: theme.surfaceHighlight }]} />
              <View pointerEvents="none" style={[styles.playZone, { borderColor: theme.metalSoft, backgroundColor: theme.ambient }]} />
              </>}
            </Animated.View>
          </View>
          <View style={[styles.innerTrim, { borderRadius: Math.max(18, tableRadius - 24), borderColor: theme.metalSoft }]} />
          {!simple && !compact && <Text pointerEvents="none" style={[styles.trickLabel, lightSurface && styles.trickLabelDark]}>
            {state.lastTrick ? "TRICK RESULT" : state.openingLeadRequired ? "ACE OF SPADES OPENS" : "CURRENT TRICK"}
          </Text>}
        </>}


        <CenterTrick
          grounded={scenic}
          state={state}
          assignments={assignments}
          tableWidth={feltWidth}
          tableHeight={feltHeight}
          compact={compact}
          cardStyleId={cardFaceId}
          effectsQuality={effectsQuality}
          reducedMotion={reducedMotion}
        />

        {dealing && state.dealEndsAt != null && (
          <DealAnimationLayer
            key={state.dealEndsAt}
            endsAt={state.dealEndsAt}
            assignments={assignments}
            lucky={state.players.find(p=>p.id===state.luckySeatId)?.username}
            order={state.players.map(p=>p.id)}
            tableWidth={feltWidth}
            tableHeight={feltHeight}
            compact={compact}
            cardBackId={cardBackId}
            effectsQuality={reducedMotion ? "off" : effectsQuality}
          />
        )}

        {localPlayer && (
          <PlayerSeat
            player={localPlayer}
            escapeRank={state.escapeOrder.indexOf(localPlayer.id) + 1 || undefined}
            seat={plan.local}
            active={yourTurnReady || (state.activePlayerId === localPlayer.id && localPlayer.controlState !== "human" && !dealing)}
            turnAttention={yourTurnReady}
            reducedMotion={reducedMotion}
            compact={compact}
            crowded={crowded}
            isLocal
            cardBackId={cardBackId}
            localTop={layout.localSeatTop}
            dealing={dealing}
            scenePalette={scenePalette}
          />
        )}
        {opponents.map((player, index) => (
          <PlayerSeat
            key={player.id}
            player={player}
            escapeRank={state.escapeOrder.indexOf(player.id) + 1 || undefined}
            seat={plan.opponents[index]!}
            active={state.activePlayerId === player.id}
            reducedMotion={reducedMotion}
            compact={compact}
            crowded={crowded}
            cardBackId={cardBackId}
            dealing={dealing}
            scenePalette={scenePalette}
          />
        ))}

        {localPlayer?.isYou?<PlayerHand
          hand={hand}
          state={state}
          width={feltWidth}
          tableHeight={feltHeight}
          compact={compact}
          cardStyleId={cardFaceId}
          selectedCardId={selectedCardId}
          dealing={dealing}
          yourTurnReady={yourTurnReady}
          onSelect={onSelectCard}
          onDoublePlay={onDoublePlayCard}
        />:<View pointerEvents="none" style={{position:"absolute",bottom:12,alignSelf:"center",backgroundColor:"#071929df",borderRadius:10,padding:7}}><Text style={{color:"#ffe393",fontSize:12,fontWeight:"900"}}>WATCHING · HANDS HIDDEN</Text></View>}
      </View>
    </View>
  );
}

/** Keep the centre free for the trick. The inlay follows the inside of the rail. */
function ClubCloth({ theme, radius, compact }: { theme: MobileTableTheme; radius: number; compact: boolean }) {
  const accent = theme.metal[1];
  const size = compact ? 22 : 34;
  const ornate = theme.texture === "ornament";
  const angular = theme.texture === "circuit";
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <LinearGradient colors={["rgba(0,6,12,0.38)", "transparent", "transparent", "rgba(0,6,12,0.4)"]} locations={[0,0.2,0.8,1]} start={{x:0,y:0.5}} end={{x:1,y:0.5}} style={StyleSheet.absoluteFill} />
    <LinearGradient colors={["rgba(0,0,0,0.33)", "rgba(255,255,255,0.035)", "rgba(0,0,0,0.26)"]} style={StyleSheet.absoluteFill} />
    {[4, 13].map(inset => <View key={inset} style={[StyleSheet.absoluteFill, { margin: inset, borderWidth: 1, borderRadius: radius-inset, borderColor: accent, opacity: inset === 4 ? 0.36 : 0.2 }]} />)}
    {(["left","right"] as const).map(side => <View key={side} style={{ position: "absolute", [side]: "16%", top: "45%", alignItems: "center", opacity: 0.32 }}>
      <View style={{ width:size*2.6, height:1, backgroundColor:accent }} />
      <View style={{ flexDirection:"row", alignItems:"center", gap:8, marginVertical:5 }}>
        {[-1,0,1].map(i => <View key={i} style={{width:i ? 4 : size, height:i ? 4 : size, borderWidth:1, borderColor:accent, backgroundColor:i ? accent : "transparent", borderRadius:ornate ? size : angular ? 1 : 3, transform:[{rotate:"45deg"}], alignItems:"center", justifyContent:"center"}}>
          {!i && <MaterialCommunityIcons name={side === "left" ? "cards-spade" : "cards-diamond"} size={size*0.66} color={accent} style={{transform:[{rotate:"-45deg"}]}} />}
        </View>)}
      </View>
      <View style={{width:size*1.6, height:1, backgroundColor:accent}} />
    </View>)}
  </View>;
}

const TEXTURE_POINTS = [
  [8, 18], [16, 72], [24, 36], [31, 84], [39, 15], [47, 65], [55, 31],
  [62, 79], [69, 18], [76, 58], [84, 34], [91, 74], [12, 48], [88, 13]
] as const;

function SurfaceTexture({ theme, high }: { theme: MobileTableTheme; high: boolean }) {
  if (theme.texture === "clean") return null;
  if (theme.texture === "ornament") {
    return <View pointerEvents="none" style={styles.ornamentTexture}><View style={[styles.ornamentRing, { borderColor: theme.surfaceHighlight }]} /><View style={[styles.ornamentRingSmall, { borderColor: theme.surfaceHighlight }]} /></View>;
  }
  if (theme.texture === "circuit") {
    return <View pointerEvents="none" style={styles.circuitTexture}>{[18, 34, 66, 82].map((left, index) => <View key={left} style={[styles.circuitNode, { left: `${left}%`, top: `${index % 2 ? 68 : 26}%`, borderColor: theme.surfaceHighlight }]} />)}</View>;
  }
  const count = theme.texture === "speck" && high ? TEXTURE_POINTS.length : high ? 10 : 6;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {TEXTURE_POINTS.slice(0, count).map(([left, top], index) => (
        <View key={`${left}-${top}`} style={[styles.texturePoint, { left: `${left}%`, top: `${top}%`, backgroundColor: index % 3 === 0 ? theme.surfaceHighlight : "rgba(255,255,255,0.055)" }]} />
      ))}
    </View>
  );
}

export const LandscapeGameTable = memo(LandscapeGameTableComponent);

const styles = StyleSheet.create({
  // Retain both border boxes so scenic cards use the exact felt coordinates.
  sceneShell: { borderColor: "transparent", backgroundColor: "transparent", shadowOpacity: 0, elevation: 0 },
  sceneFrame: { borderColor: "transparent", backgroundColor: "transparent" },
  tableShell: {
    overflow: "visible",
    borderWidth: 1,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.32,
    shadowRadius: 20,
    elevation: 10
  },
  tableDepth: {
    ...StyleSheet.absoluteFill,
    top: 9,
    opacity: 0.8
  },
  railHardware: { ...StyleSheet.absoluteFill, zIndex: 4 },
  railInsert: { position: "absolute", width: 48, height: 11, marginLeft: -24, borderWidth: 1, borderColor: "#6E7F80", borderRadius: 4, backgroundColor: "#02080D", padding: 1 },
  railInsertFace: { flex: 1, borderRadius: 2, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 },
  railInsertScrew: { width: 2, height: 2, borderRadius: 1, backgroundColor: "#AEBAAD" },
  railInsertLight: { width: 22, height: 2, borderRadius: 2, opacity: 0.85 },
  surfaceDetail: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", opacity: 0.42 },
  surfaceDiamond: { position: "absolute", width: "45%", height: "54%", borderRadius: 12, borderWidth: 0.7, transform: [{ rotate: "-8deg" }] },
  surfaceDiamondInner: { width: "39%", height: "46%", borderRadius: 10, transform: [{ rotate: "8deg" }], opacity: 0.65 },
  surfaceEtching: { position: "absolute", top: "43%", alignItems: "center" },
  bodyRail: {
    ...StyleSheet.absoluteFill,
    margin: 3,
    borderWidth: 1.5
  },
  metalTrim: {
    ...StyleSheet.absoluteFill,
    margin: 8,
    padding: 2
  },
  paddedRail: {
    ...StyleSheet.absoluteFill,
    margin: 11,
    borderWidth: 1.5
  },
  innerMetalLine: {
    ...StyleSheet.absoluteFill,
    margin: 15,
    borderWidth: 1
  },
  rimLight: {
    position: "absolute",
    width: "11%",
    height: 1,
    borderRadius: 1,
    shadowColor: "#D9B878",
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 1
  },
  rimLightTopLeft: { left: "20%", top: 7 },
  rimLightTopRight: { right: "20%", top: 7 },
  rimLightBottomLeft: { left: "20%", bottom: 7 },
  rimLightBottomRight: { right: "20%", bottom: 7 },
  railGloss: {
    ...StyleSheet.absoluteFill,
    margin: 4,
    opacity: 0.5
  },
  railStitching: { ...StyleSheet.absoluteFill, margin: 13, borderWidth: 1, opacity: 0.3 },
  feltArtwork: { opacity: 0.5 },
  arenaLight: { position: "absolute", left: "14%", right: "14%", top: "6%", bottom: "9%", borderRadius: 999 },
  crestDiamond: { position: "absolute", width: 62, height: 62, borderWidth: 1, borderRadius: 8, opacity: 0.2, transform: [{ rotate: "45deg" }] },
  feltFrame: {
    ...StyleSheet.absoluteFill,
    margin: 17,
    overflow: "visible",
    borderWidth: 1,
    zIndex: 3
  },
  surfaceClip: {
    ...StyleSheet.absoluteFill,
    overflow: "hidden"
  },
  innerTrim: {
    ...StyleSheet.absoluteFill,
    margin: 9,
    borderWidth: 1,
    borderColor: "rgba(217, 184, 120, 0.18)"
  },
  watermark: {
    position: "absolute",
    left: "34%",
    top: "34%",
    width: "32%",
    height: "30%",
    alignItems: "center",
    justifyContent: "center"
  },
  playZone: {
    position: "absolute",
    left: "30%",
    right: "30%",
    top: "22%",
    bottom: "22%",
    borderRadius: 999,
    borderWidth: 1,
    opacity: 0.18
  },
  playZoneGlow: {
    position: "absolute",
    left: "16%",
    right: "16%",
    top: "7%",
    bottom: "7%",
    borderRadius: 999,
    opacity: 0.25
  },
  tableMonogram: {
    fontWeight: "900",
    fontFamily: "serif",
    letterSpacing: 3,
    lineHeight: 46
  },
  tableWordmark: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 3,
    marginTop: 6
  },
  trickLabel: {
    position: "absolute",
    top: "18%",
    alignSelf: "center",
    color: "rgba(212, 231, 239, 0.68)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2.3
  },
  trickLabelDark: { color: "rgba(20,31,37,0.72)" },
  trickLabelCompact: { top: "20%", fontSize: 8, letterSpacing: 1.7 },
  texturePoint: { position: "absolute", width: 2, height: 2, borderRadius: 1, opacity: 0.42 },
  ornamentTexture: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", opacity: 0.36 },
  ornamentRing: { position: "absolute", width: "42%", aspectRatio: 1, borderRadius: 999, borderWidth: 1 },
  ornamentRingSmall: { position: "absolute", width: "24%", aspectRatio: 1, borderRadius: 999, borderWidth: 1 },
  circuitTexture: { ...StyleSheet.absoluteFill, opacity: 0.45 },
  circuitNode: { position: "absolute", width: 20, height: 12, borderWidth: 1, borderRadius: 3 }
});
