import type { PublicGameState } from "@getaway-cards/shared";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { CenterTrick, type PlayerSeatAssignment } from "@/components/game/CenterTrick";
import { PlayerHand } from "@/components/game/PlayerHand";
import { PlayerSeat } from "@/components/game/PlayerSeat";
import { getSeatPlan } from "@/game/seatLayout";
import { colors } from "@/theme/tokens";

interface LandscapeGameTableProps {
  state: PublicGameState;
  hand: PublicGameState["trick"][number]["card"][];
  width: number;
  height: number;
  selectedCardId?: string;
  themeId?: string;
  cardBackId?: string;
  onSelectCard: (cardId: string) => void;
  onDoublePlayCard?: (cardId: string) => void;
}

const TABLE_THEMES: Record<string, { shell: [string, string, string, string]; felt: [string, string, string, string]; rail: string; trim: string; glow: string }> = {
  casino: {
    shell: ["#120d08", "#70431f", "#2b170c", "#070503"],
    felt: ["#065239", "#0b8b5c", "#057048", "#022f22"],
    rail: "#e0bc58",
    trim: "rgba(170, 255, 216, 0.42)",
    glow: "rgba(112, 255, 198, 0.12)"
  },
  emerald: {
    shell: ["#08140f", "#263f31", "#10251c", "#040806"],
    felt: ["#06452e", "#0a6b48", "#075439", "#02281c"],
    rail: "#8ff0c4",
    trim: "rgba(194, 255, 228, 0.4)",
    glow: "rgba(84, 244, 175, 0.11)"
  },
  royal: {
    shell: ["#0a0915", "#4b3970", "#20172f", "#06050b"],
    felt: ["#182b58", "#2e4f98", "#263874", "#0c1735"],
    rail: "#e8c45a",
    trim: "rgba(190, 207, 255, 0.42)",
    glow: "rgba(114, 165, 255, 0.13)"
  },
  midnight: {
    shell: ["#05080d", "#253140", "#101722", "#020305"],
    felt: ["#071c27", "#0b3447", "#102a3c", "#040e16"],
    rail: "#92d6ef",
    trim: "rgba(167, 229, 255, 0.38)",
    glow: "rgba(66, 199, 237, 0.12)"
  },
  festival: {
    shell: ["#18060b", "#6e2432", "#351019", "#090204"],
    felt: ["#4c0d25", "#8f1740", "#68102f", "#2d0719"],
    rail: "#ffd36c",
    trim: "rgba(255, 218, 135, 0.42)",
    glow: "rgba(255, 124, 158, 0.12)"
  }
};

function LandscapeGameTableComponent({
  state,
  hand,
  width,
  height,
  selectedCardId,
  themeId = "casino",
  cardBackId = "classic",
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
  const theme = TABLE_THEMES[themeId] ?? TABLE_THEMES.casino!;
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
    <View style={[styles.tableShell, { width, height, borderRadius: height / 2 }]}>
      <LinearGradient
        colors={theme.shell}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: height / 2 }]}
      />
      <View style={[styles.woodRim, { borderRadius: height / 2 }]} />
      <View style={[styles.woodHighlight, { borderRadius: height / 2 }]} />
      <View style={[styles.goldRail, { borderRadius: height / 2 - 7, borderColor: theme.rail }]} />
      <View style={[styles.feltFrame, { borderRadius: height / 2 - 14 }]}>
        <LinearGradient
          colors={theme.felt}
          locations={[0, 0.38, 0.72, 1]}
          start={{ x: 0.08, y: 0 }}
          end={{ x: 0.92, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: height / 2 - 16 }]}
        />
        <View style={[styles.innerTrim, { borderRadius: height / 2 - 24, borderColor: theme.trim }]} />
        <View style={[styles.spotlight, { backgroundColor: theme.glow }]} />
        <View style={styles.feltVignette} />
        <Text pointerEvents="none" style={[styles.tableMonogram, { fontSize: compact ? 23 : 46 }]}>BHABHI THULLA</Text>
        <Text pointerEvents="none" style={[styles.trickLabel, compact && styles.trickLabelCompact]}>
          {state.lastTrick ? "TRICK RESULT" : state.openingLeadRequired ? "ACE OF SPADES OPENS" : "CURRENT TRICK"}
        </Text>

        <CenterTrick
          state={state}
          assignments={assignments}
          tableWidth={width - 32}
          tableHeight={height - 32}
          cardStyleId={cardBackId}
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
          cardStyleId={cardBackId}
          selectedCardId={selectedCardId}
          onSelect={onSelectCard}
          onDoublePlay={onDoublePlayCard}
        />
      </View>
    </View>
  );
}

export const LandscapeGameTable = memo(LandscapeGameTableComponent);

const styles = StyleSheet.create({
  tableShell: {
    overflow: "visible",
    borderWidth: 2,
    borderColor: "rgba(255, 218, 111, 0.5)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 22 },
    shadowOpacity: 0.68,
    shadowRadius: 28,
    elevation: 18
  },
  woodRim: {
    ...StyleSheet.absoluteFill,
    borderWidth: 15,
    borderColor: "rgba(58, 27, 12, 0.82)"
  },
  woodHighlight: {
    ...StyleSheet.absoluteFill,
    margin: 4,
    borderWidth: 3,
    borderTopColor: "rgba(255, 201, 119, 0.34)",
    borderLeftColor: "rgba(255, 201, 119, 0.16)",
    borderRightColor: "rgba(18, 7, 3, 0.5)",
    borderBottomColor: "rgba(12, 5, 2, 0.72)"
  },
  goldRail: {
    ...StyleSheet.absoluteFill,
    margin: 8,
    borderWidth: 2,
    borderColor: colors.gold
  },
  feltFrame: {
    ...StyleSheet.absoluteFill,
    margin: 17,
    overflow: "visible",
    borderWidth: 1,
    borderColor: "rgba(255, 227, 138, 0.48)"
  },
  innerTrim: {
    ...StyleSheet.absoluteFill,
    margin: 9,
    borderWidth: 1,
    borderColor: "rgba(145, 242, 202, 0.32)"
  },
  spotlight: {
    position: "absolute",
    left: "22%",
    top: "3%",
    width: "56%",
    height: "82%",
    borderRadius: 999,
    backgroundColor: "rgba(89, 255, 190, 0.07)"
  },
  feltVignette: {
    ...StyleSheet.absoluteFill,
    borderRadius: 999,
    borderWidth: 34,
    borderColor: "rgba(1, 19, 13, 0.16)"
  },
  tableMonogram: {
    position: "absolute",
    alignSelf: "center",
    top: "43%",
    color: "rgba(0, 39, 25, 0.28)",
    fontWeight: "900",
    fontFamily: "serif",
    letterSpacing: 2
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
  trickLabelCompact: { top: "20%", fontSize: 8, letterSpacing: 1.7 }
});
