import type { PublicGameState, TrickPlay } from "@getaway-cards/shared";
import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

import { PlayingCard } from "@/components/game/PlayingCard";
import { getTrickGeometry, type SeatGeometry } from "@/game/seatLayout";
import { colors } from "@/theme/tokens";

export interface PlayerSeatAssignment {
  playerId: string;
  username: string;
  seat: SeatGeometry;
  isLocal: boolean;
}

interface CenterTrickProps {
  state: PublicGameState;
  assignments: PlayerSeatAssignment[];
  tableWidth: number;
  tableHeight: number;
  cardStyleId?: string;
}

const TRACE_COLORS = [colors.gold, "#4ad9d5", "#ec8ac2", "#83e782", "#a2a6ff", "#f2a86f"];

function findPlay(state: PublicGameState, playerId: string): TrickPlay | undefined {
  return state.trick.find((candidate) => candidate.playerId === playerId)
    ?? state.lastTrick?.plays.find((candidate) => candidate.playerId === playerId);
}

function CenterTrickComponent({ state, assignments, tableWidth, tableHeight, cardStyleId = "classic" }: CenterTrickProps) {
  const compact = tableHeight < 390;
  const cardWidth = Math.max(46, Math.min(compact ? 58 : 104, tableHeight * 0.17));
  const playerCount = assignments.length;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.trickHalo} />
      {assignments.map((assignment, index) => {
        const play = findPlay(state, assignment.playerId);
        if (!play) return null;
        const baseTarget = getTrickGeometry(assignment.seat.slot, playerCount);
        const target = compact
          ? {
              ...baseTarget,
              y: assignment.seat.fanSide === "above"
                ? 52
                : assignment.seat.fanSide === "below"
                  ? 34
                  : 47
            }
          : baseTarget;
        const startX = tableWidth * assignment.seat.x / 100;
        const startY = tableHeight * assignment.seat.y / 100;
        const endX = tableWidth * target.x / 100;
        const endY = tableHeight * target.y / 100;
        const dx = endX - startX;
        const dy = endY - startY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx) * 180 / Math.PI;
        const traceColor = TRACE_COLORS[index % TRACE_COLORS.length] ?? colors.gold;
        const winning = state.lastTrick?.winnerId === assignment.playerId;

        return (
          <Animated.View
            key={`${assignment.playerId}-${play.card.id}`}
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(160)}
            layout={LinearTransition.springify().damping(19)}
            style={StyleSheet.absoluteFill}
          >
            <View
              style={[
                styles.trace,
                {
                  left: startX,
                  top: startY,
                  width: distance,
                  backgroundColor: traceColor,
                  shadowColor: traceColor,
                  transform: [{ rotate: `${angle}deg` }]
                }
              ]}
            />
            <View
              style={[
                styles.ownerPill,
                {
                  left: endX - (compact ? 31 : 38),
                  top: endY - cardWidth * 0.71 - (compact ? 18 : 21),
                  width: compact ? 62 : 76,
                  height: compact ? 17 : 20,
                  borderColor: traceColor
                }
              ]}
            >
              <View style={[styles.ownerDot, { backgroundColor: traceColor }]} />
              <Text numberOfLines={1} style={styles.ownerText}>{assignment.isLocal ? "YOU" : assignment.username}</Text>
            </View>
            <View
              style={{
                position: "absolute",
                left: endX - cardWidth / 2,
                top: endY - cardWidth * 0.71,
                zIndex: winning ? 8 : 4
              }}
            >
              <PlayingCard
                card={play.card}
                width={cardWidth}
                styleId={cardStyleId}
                winning={winning}
                rotation={(index - (playerCount - 1) / 2) * 1.5}
                disabled
              />
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

export const CenterTrick = memo(CenterTrickComponent);

const styles = StyleSheet.create({
  trickHalo: {
    position: "absolute",
    left: "31%",
    top: "24%",
    width: "38%",
    height: "48%",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(232, 196, 90, 0.12)",
    backgroundColor: "rgba(0, 0, 0, 0.055)"
  },
  trace: {
    position: "absolute",
    height: 2,
    opacity: 0.16,
    transformOrigin: "left center",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.48,
    shadowRadius: 10,
    elevation: 2
  },
  ownerPill: {
    position: "absolute",
    width: 76,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: "rgba(2, 8, 6, 0.82)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    zIndex: 9
  },
  ownerDot: {
    width: 5,
    height: 5,
    borderRadius: 3
  },
  ownerText: {
    maxWidth: 57,
    color: colors.ivory,
    fontSize: 7,
    fontWeight: "900",
    letterSpacing: 0.4
  }
});
