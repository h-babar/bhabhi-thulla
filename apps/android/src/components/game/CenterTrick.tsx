import type { PublicGameState, TrickPlay } from "@getaway-cards/shared";
import { memo, useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming
} from "react-native-reanimated";

import { PlayingCard } from "@/components/game/PlayingCard";
import { PlayerCardLaser } from "@/components/game/PlayerCardLaser";
import { type SeatGeometry } from "@/game/seatLayout";
import { getCompactTableLayout, getCompactTrickPoint } from "@/game/tableLayout";
import { TABLE_CLEAR_HOLD_MS, TABLE_CLEAR_STAGGER_MS, TABLE_CLEAR_SWEEP_MS } from "@/game/tableMotion";
import { colors } from "@/theme/tokens";
import { useTablePhase } from "@/hooks/useTablePhase";
import type { TableEffectsQuality } from "@/theme/gameAppearance";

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
  compact: boolean;
  cardStyleId?: string;
  effectsQuality?: TableEffectsQuality;
  reducedMotion?: boolean;
  grounded?: boolean;
}

const TRACE_COLORS = [colors.gold, "#8CC6D7", "#B9A6C9", "#8FBEA8", "#9EAED6", "#CDA58D"];

function findPlay(state: PublicGameState, playerId: string): TrickPlay | undefined {
  return state.trick.find((candidate) => candidate.playerId === playerId)
    ?? state.lastTrick?.plays.find((candidate) => candidate.playerId === playerId);
}

interface TrickCardMotionProps {
  personalPlay:boolean;
  reducedMotion: boolean;
  grounded: boolean;
  play: TrickPlay;
  username: string;
  cardStyleId: string;
  cardWidth: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  pileX: number;
  pileY: number;
  collectorX: number;
  collectorY: number;
  index: number;
  rotation: number;
  winning: boolean;
  resolvedAt?: number;
}

function TrickCardMotion({
  personalPlay,
  reducedMotion,
  grounded,
  play,
  username,
  cardStyleId,
  cardWidth,
  startX,
  startY,
  endX,
  endY,
  pileX,
  pileY,
  collectorX,
  collectorY,
  index,
  rotation,
  winning,
  resolvedAt
}: TrickCardMotionProps) {
  // The card that closes the trick first arrives in the resolved snapshot.
  // Animate it once, without replaying cards already on the table.
  const skipFlight = useRef(reducedMotion || (!!resolvedAt && Date.now() - resolvedAt > 400)).current;
  const arrival = useSharedValue(skipFlight ? 1 : 0);
  const cleanup = useSharedValue(0);

  useEffect(() => {
    if (!skipFlight) arrival.value = withTiming(1, { duration: 340, easing: Easing.out(Easing.cubic) });
  }, [arrival, skipFlight]);

  useEffect(() => {
    if (resolvedAt) {
      const elapsed = Math.max(0, Date.now() - resolvedAt);
      const animationStart = TABLE_CLEAR_HOLD_MS + index * TABLE_CLEAR_STAGGER_MS;
      const elapsedSweep = Math.max(0, elapsed - animationStart);
      const initialProgress = Math.min(1, elapsedSweep / TABLE_CLEAR_SWEEP_MS);
      cleanup.value = initialProgress;
      const remainingDelay = Math.max(0, animationStart - elapsed);
      cleanup.value = withDelay(
        remainingDelay,
        withTiming(1, {
          duration: Math.max(80, TABLE_CLEAR_SWEEP_MS * (1 - initialProgress)),
          easing: Easing.inOut(Easing.cubic)
        })
      );
      return;
    }

    cleanup.value = 0;
  }, [cleanup, index, resolvedAt]);

  const motion = useAnimatedStyle(() => {
    const arrived = arrival.value;
    const clearing = reducedMotion ? 0 : cleanup.value;
    const gather = interpolate(clearing, [0, 0.58], [0, 1], Extrapolation.CLAMP);
    const sweep = interpolate(clearing, [0.42, 1], [0, 1], Extrapolation.CLAMP);
    const translateX = (startX - endX) * (1 - arrived)
      + (pileX - endX) * gather * gather * (3 - 2 * gather)
      + (collectorX - pileX) * sweep * sweep * (3 - 2 * sweep);
    const translateY = (startY - endY) * (1 - arrived)
      + (pileY - endY) * gather * gather * (3 - 2 * gather)
      + (collectorY - pileY) * sweep * sweep * (3 - 2 * sweep)
      - Math.sin(clearing * Math.PI) * 18 - Math.sin(arrived * Math.PI) * 9;
    return {
      opacity: interpolate(arrived, [0, 0.12, 1], [0, 1, 1])
        * interpolate(clearing, [0, 0.74, 1], [1, 1, 0], Extrapolation.CLAMP),
      transform: [
        { translateX },
        { translateY },
        { rotateZ: `${rotation * (1 - clearing) + (index - 2.5) * 2.2 * clearing}deg` },
        { scaleY: grounded ? 0.86 : 1 },
        { scale: interpolate(arrived, [0, 1], [0.72, 1]) * interpolate(clearing, [0, 0.48, 1], [1, 0.9, 0.56]) }
      ]
    };
  });

  return (
    <Animated.View
      accessibilityLabel={`${username} played ${play.card.rank} of ${play.card.suit}`}
      style={[
        styles.playedCard,
        {
          left: endX - cardWidth / 2,
          top: endY - cardWidth * 0.7,
          zIndex: winning ? 8 : 4
        },
        motion
      ]}
    >
      <PlayingCard personalPlay={personalPlay} card={play.card} width={cardWidth} styleId={cardStyleId} winning={winning} grounded={grounded} disabled />
    </Animated.View>
  );
}

function CenterTrickComponent({ state, assignments, tableWidth, tableHeight, compact, cardStyleId = "classic", effectsQuality = "high", reducedMotion = false, grounded = false }: CenterTrickProps) {
  const phase = useTablePhase(state);
  const showOwnership = !state.lastTrick || phase === "reviewing";
  const layout = getCompactTableLayout(tableWidth, tableHeight);
  const cardWidth = layout.trickCardWidth;
  const playerCount = assignments.length;
  const collectorId = state.lastTrick?.hasThulla ? state.lastTrick.pickedUpById : undefined;
  const collector = assignments.find((assignment) => assignment.playerId === collectorId);
  const collectorX = collector ? tableWidth * collector.seat.x / 100 : tableWidth / 2;
  const collectorY = collector
    ? collector.isLocal
      ? layout.localSeatTop + 16
      : tableHeight * collector.seat.y / 100
    : tableHeight / 2;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {assignments.map((assignment, index) => {
        const play = findPlay(state, assignment.playerId);
        if (!play) return null;
        const target = getCompactTrickPoint(assignment.seat.slot, playerCount, layout);
        const startX = tableWidth * assignment.seat.x / 100 - (assignment.isLocal ? compact ? 44 : 60 : 0);
        const topSeat = assignment.seat.fanSide === "below";
        const startY = assignment.isLocal ? layout.localSeatTop + 16 : tableHeight * assignment.seat.y / 100 + (topSeat ? 20 : 0);
        const endX = target.x;
        const endY = target.y;
        const traceColor = TRACE_COLORS[index % TRACE_COLORS.length] ?? colors.gold;
        const winning = state.lastTrick?.winnerId === assignment.playerId;
        const rotation = grounded ? [-6, 4, -3, 7, -5, 3][index % 6]! : compact ? 0 : (index - (playerCount - 1) / 2) * 1.5;
        const pileX = tableWidth / 2 + (index - (playerCount - 1) / 2) * 3;
        const pileY = tableHeight * 0.5 + (index % 2 === 0 ? -2 : 2);

        return (
          <Animated.View
            key={`${assignment.playerId}-${play.card.id}`}
            entering={reducedMotion ? undefined : FadeIn.duration(100)}
            style={StyleSheet.absoluteFill}
          >
            {showOwnership && <PlayerCardLaser
              startX={startX}
              startY={startY}
              endX={endX}
              endY={endY}
              avatarRadius={compact ? assignment.isLocal ? 19 : topSeat ? 18 : 22 : 34}
              cardWidth={cardWidth}
              color={traceColor}
              effectsQuality={effectsQuality}
              reducedMotion={reducedMotion}
            />}
            {!compact && tableHeight > 660 && showOwnership && <View
              style={[
                styles.ownerPill,
                {
                  left: endX - 38,
                  top: endY - cardWidth * 0.7 - 21,
                  borderColor: traceColor
                }
              ]}
            >
              <View style={[styles.ownerDot, { backgroundColor: traceColor }]} />
              <Text numberOfLines={1} style={styles.ownerText}>{assignment.isLocal ? "YOU" : assignment.username}</Text>
            </View>}
            <TrickCardMotion
              personalPlay={!!assignment.isLocal}
              reducedMotion={reducedMotion}
              grounded={grounded}
              play={play}
              username={assignment.username}
              cardStyleId={cardStyleId}
              cardWidth={cardWidth}
              startX={startX}
              startY={startY}
              endX={endX}
              endY={endY}
              pileX={pileX}
              pileY={pileY}
              collectorX={collector ? collectorX : pileX}
              collectorY={collector ? collectorY : pileY}
              index={index}
              rotation={rotation}
              winning={winning}
              resolvedAt={state.lastTrick?.resolvedAt}
            />
          </Animated.View>
        );
      })}
    </View>
  );
}

export const CenterTrick = memo(CenterTrickComponent);

const styles = StyleSheet.create({
  playedCard: { position: "absolute" },
  ownerPill: {
    position: "absolute",
    width: 76,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: "rgba(30, 41, 31, 0.96)",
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
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.4
  }
});
