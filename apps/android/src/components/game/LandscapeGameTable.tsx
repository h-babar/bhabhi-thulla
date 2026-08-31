import type { PublicGameState } from "@getaway-cards/shared";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { CenterTrick, type PlayerSeatAssignment } from "@/components/game/CenterTrick";
import { PlayerHand } from "@/components/game/PlayerHand";
import { PlayerSeat } from "@/components/game/PlayerSeat";
import { getSeatPlan } from "@/game/seatLayout";
import { getTableTheme, type MobileTableTheme, type TableEffectsQuality } from "@/theme/gameAppearance";

interface LandscapeGameTableProps {
  state: PublicGameState;
  hand: PublicGameState["trick"][number]["card"][];
  width: number;
  height: number;
  selectedCardId?: string;
  themeId?: string;
  cardFaceId?: string;
  cardBackId?: string;
  effectsQuality?: TableEffectsQuality;
  onSelectCard: (cardId: string) => void;
  onDoublePlayCard?: (cardId: string) => void;
}

function LandscapeGameTableComponent({
  state,
  hand,
  width,
  height,
  selectedCardId,
  themeId = "casino",
  cardFaceId = "classic",
  cardBackId = "emerald-bt",
  effectsQuality = "high",
  onSelectCard,
  onDoublePlayCard
}: LandscapeGameTableProps) {
  const compact = height < 430;
  const crowded = state.players.length >= 5;
  const plan = getSeatPlan(state.players.length);
  const localPlayer = state.players.find((candidate) => candidate.isYou) ?? state.players[0];
  const localIndex = localPlayer ? state.players.findIndex((candidate) => candidate.id === localPlayer.id) : -1;
  const opponents = localIndex < 0
    ? []
    : Array.from({ length: state.players.length - 1 }, (_, index) =>
        state.players[(localIndex - index - 1 + state.players.length) % state.players.length]!
      );
  const theme = getTableTheme(themeId);
  const lightSurface = theme.id === "platinum";
  const tableRadius = Math.min(height * 0.22, 92);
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

  return (
    <View
      style={[
        styles.tableShell,
        {
          width,
          height,
          borderRadius: tableRadius,
          borderColor: theme.bodyEdge,
          shadowOpacity: effectsQuality === "off" ? 0.34 : effectsQuality === "low" ? 0.5 : 0.68,
          shadowRadius: effectsQuality === "high" ? 28 : 16,
          elevation: effectsQuality === "off" ? 8 : effectsQuality === "low" ? 12 : 18
        }
      ]}
    >
      <View style={[styles.tableDepth, { borderRadius: tableRadius, backgroundColor: theme.bodyEdge }]} />
      <LinearGradient
        colors={theme.body}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: tableRadius }]}
      />
      <LinearGradient
        colors={theme.rail}
        start={{ x: 0.04, y: 0 }}
        end={{ x: 0.96, y: 1 }}
        style={[styles.bodyRail, { borderRadius: tableRadius - 3, borderColor: theme.railHighlight }]}
      />
      <LinearGradient
        colors={theme.metal}
        locations={[0, 0.32, 0.68, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.metalTrim, { borderRadius: tableRadius - 8 }]}
      />
      <LinearGradient
        colors={theme.rail}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={[styles.paddedRail, { borderRadius: tableRadius - 12, borderColor: theme.railHighlight }]}
      />
      <View style={[styles.innerMetalLine, { borderRadius: tableRadius - 15, borderColor: theme.innerBorder }]} />
      {effectsQuality !== "off" && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[styles.rimLight, styles.rimLightTopLeft, { backgroundColor: theme.metal[1], opacity: effectsQuality === "high" ? 0.92 : 0.48 }]} />
          <View style={[styles.rimLight, styles.rimLightTopRight, { backgroundColor: theme.metal[1], opacity: effectsQuality === "high" ? 0.92 : 0.48 }]} />
          {effectsQuality === "high" && <View style={[styles.rimLight, styles.rimLightBottomLeft, { backgroundColor: theme.metal[1] }]} />}
          {effectsQuality === "high" && <View style={[styles.rimLight, styles.rimLightBottomRight, { backgroundColor: theme.metal[1] }]} />}
        </View>
      )}
      {effectsQuality !== "off" && (
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(255,255,255,0.24)", "rgba(255,255,255,0.035)", "rgba(0,0,0,0.28)"]}
          locations={[0, 0.38, 1]}
          style={[styles.railGloss, { borderRadius: tableRadius }]}
        />
      )}

      <View style={[styles.feltFrame, { borderRadius: tableRadius - 17, borderColor: theme.innerBorder }]}>
        <View style={[styles.surfaceClip, { borderRadius: tableRadius - 18, backgroundColor: theme.surfaceEdge }]}>
          <Animated.View key={theme.id} entering={FadeIn.duration(320)} style={StyleSheet.absoluteFill}>
            <LinearGradient
              colors={theme.surface}
              locations={[0, 0.36, 0.7, 1]}
              start={{ x: 0.05, y: 0 }}
              end={{ x: 0.95, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            {effectsQuality !== "off" && (
              <>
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
            <View style={[styles.feltVignette, { borderColor: theme.surfaceEdge, opacity: effectsQuality === "off" ? 0.32 : 0.58 }]} />
            <View pointerEvents="none" style={styles.watermark}>
              <MaterialCommunityIcons name="crown-outline" size={compact ? 17 : 30} color={theme.watermark} />
              <Text style={[styles.tableMonogram, { color: theme.watermark, fontSize: compact ? 23 : 46 }]}>BT</Text>
              {!compact && <Text style={[styles.tableWordmark, { color: theme.watermark }]}>BHABHI THULLA</Text>}
            </View>
          </Animated.View>
        </View>
        <View style={[styles.innerTrim, { borderRadius: Math.max(18, tableRadius - 24), borderColor: theme.metalSoft }]} />
        <Text pointerEvents="none" style={[styles.trickLabel, lightSurface && styles.trickLabelDark, compact && styles.trickLabelCompact]}>
          {state.lastTrick ? "TRICK RESULT" : state.openingLeadRequired ? "ACE OF SPADES OPENS" : "CURRENT TRICK"}
        </Text>

        <CenterTrick
          state={state}
          assignments={assignments}
          tableWidth={width - 32}
          tableHeight={height - 32}
          cardStyleId={cardFaceId}
        />

        {localPlayer && (
          <PlayerSeat
            player={localPlayer}
            seat={plan.local}
            active={state.activePlayerId === localPlayer.id}
            compact={compact}
            crowded={crowded}
            isLocal
            cardBackId={cardBackId}
          />
        )}
        {opponents.map((player, index) => (
          <PlayerSeat
            key={player.id}
            player={player}
            seat={plan.opponents[index]!}
            active={state.activePlayerId === player.id}
            compact={compact}
            crowded={crowded}
            cardBackId={cardBackId}
          />
        ))}

        <PlayerHand
          hand={hand}
          state={state}
          width={width - 32}
          tableHeight={height - 32}
          cardStyleId={cardFaceId}
          selectedCardId={selectedCardId}
          onSelect={onSelectCard}
          onDoublePlay={onDoublePlayCard}
        />
      </View>
    </View>
  );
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
  tableShell: {
    overflow: "visible",
    borderWidth: 1,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 22 },
    shadowOpacity: 0.68,
    shadowRadius: 28,
    elevation: 18
  },
  tableDepth: {
    ...StyleSheet.absoluteFill,
    top: 9,
    opacity: 0.9
  },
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
    height: 3,
    borderRadius: 3,
    shadowColor: "#ffd36a",
    shadowOpacity: 0.82,
    shadowRadius: 7,
    elevation: 5
  },
  rimLightTopLeft: { left: "20%", top: 7 },
  rimLightTopRight: { right: "20%", top: 7 },
  rimLightBottomLeft: { left: "20%", bottom: 7 },
  rimLightBottomRight: { right: "20%", bottom: 7 },
  railGloss: {
    ...StyleSheet.absoluteFill,
    margin: 4,
    opacity: 0.6
  },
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
    borderColor: "rgba(145, 242, 202, 0.32)"
  },
  feltVignette: {
    ...StyleSheet.absoluteFill,
    borderRadius: 999,
    borderWidth: 30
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
  tableMonogram: {
    fontWeight: "900",
    fontFamily: "serif",
    letterSpacing: 3,
    lineHeight: 46
  },
  tableWordmark: {
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 3.2,
    marginTop: -5
  },
  trickLabel: {
    position: "absolute",
    top: "18%",
    alignSelf: "center",
    color: "rgba(217, 255, 239, 0.78)",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 2.2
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
