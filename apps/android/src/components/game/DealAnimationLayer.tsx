import { memo, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  type SharedValue,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming
} from "react-native-reanimated";

import { dealTiming, DEAL_RUN_MS, seatFlight } from "@/game/tableMotion";
import { CardBack } from "@/components/game/CardBack";
import type { PlayerSeatAssignment } from "@/components/game/CenterTrick";
import { colors } from "@/theme/tokens";
import type { TableEffectsQuality } from "@/theme/gameAppearance";

interface DealAnimationLayerProps {
  endsAt: number;
  assignments: PlayerSeatAssignment[];
  tableWidth: number;
  tableHeight: number;
  compact: boolean;
  cardBackId: string;
  effectsQuality: TableEffectsQuality;
}

interface DealFlightProps {
  originX: number;
  originY: number;
  targetX: number;
  targetY: number;
  clock: SharedValue<number>;
  seat: number;
  seats: number;
  passes: number;
  width: number;
  cardBackId: string;
  direction: number;
}

function DealFlight({ originX, originY, targetX, targetY, clock, seat, seats, passes, width, cardBackId, direction }: DealFlightProps) {
  const motion = useAnimatedStyle(() => {
    const value = seatFlight(clock.value, seat, seats, passes);
    const arc = Math.sin(value * Math.PI) * Math.min(42, 14 + Math.abs(targetX - originX) * 0.06);
    return {
      opacity: interpolate(value, [0, 0.08, 0.82, 1], [0, 1, 1, 0]),
      transform: [
        { translateX: (targetX - originX) * value },
        { translateY: (targetY - originY) * value - arc },
        { rotateZ: `${direction * interpolate(value, [0, 1], [11, -2])}deg` },
        { scale: interpolate(value, [0, 0.65, 1], [0.88, 1, 0.66]) }
      ]
    };
  });

  return (
    <Animated.View style={[styles.flight, { left: originX - width / 2, top: originY - width * 0.7 }, motion]}>
      <CardBack themeId={cardBackId} width={width} elevated={false} />
    </Animated.View>
  );
}

function DealAnimationLayerComponent({
  endsAt,
  assignments,
  tableWidth,
  tableHeight,
  compact,
  cardBackId,
  effectsQuality
}: DealAnimationLayerProps) {
  const cardWidth = compact ? Math.max(26, Math.min(34, tableHeight * 0.1)) : 42;
  const originX = tableWidth / 2;
  const originY = tableHeight * 0.47;
  const [preparing, setPreparing] = useState(() => dealTiming(endsAt, Date.now()).prepare > 0);
  const clock = useSharedValue(-1);
  const passes = effectsQuality === "high" ? 3 : effectsQuality === "low" ? 2 : 0;
  useEffect(() => {
    const { prepare, elapsed, duration } = dealTiming(endsAt, Date.now());
    const timer = setTimeout(() => setPreparing(false), prepare);
    clock.value = prepare ? -1 : elapsed;
    if (passes && duration) clock.value = withDelay(prepare, withTiming(DEAL_RUN_MS, { duration, easing: Easing.linear }));
    return () => { clearTimeout(timer); cancelAnimation(clock); };
  }, [clock, endsAt, passes]);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.layer]}>
      <View style={[styles.deckGlow, { left: originX - 38, top: originY - 31 }]} />
      <View style={[styles.deck, { left: originX - cardWidth / 2, top: originY - cardWidth * 0.7 }]}>
        <CardBack themeId={cardBackId} width={cardWidth} style={styles.deckRear} elevated={false} />
        <CardBack themeId={cardBackId} width={cardWidth} style={styles.deckMiddle} elevated={false} />
        <CardBack themeId={cardBackId} width={cardWidth} />
      </View>
      <View style={[styles.status, { left: originX - 63, top: originY + cardWidth * 0.86 }]}>
        <View style={styles.statusDot} />
        <Text style={styles.statusText}>{preparing ? "GET READY" : "DEALING CARDS"}</Text>
      </View>
      {passes > 0 && assignments.map((assignment, index) => (
        <DealFlight
          key={assignment.playerId}
          originX={originX}
          originY={originY}
          targetX={tableWidth * assignment.seat.x / 100}
          targetY={assignment.isLocal ? tableHeight * (compact ? 0.9 : 0.86) : tableHeight * assignment.seat.y / 100}
          clock={clock} seat={index} seats={assignments.length} passes={passes}
          width={cardWidth}
          cardBackId={cardBackId}
          direction={index % 2 === 0 ? 1 : -1}
        />
      ))}
    </View>
  );
}

export const DealAnimationLayer = memo(DealAnimationLayerComponent);

const styles = StyleSheet.create({
  layer: { zIndex: 46 },
  flight: { position: "absolute", zIndex: 48 },
  deck: { position: "absolute", zIndex: 51 },
  deckRear: { position: "absolute", left: -5, top: -3, transform: [{ rotate: "-7deg" }] },
  deckMiddle: { position: "absolute", left: 4, top: -2, transform: [{ rotate: "6deg" }] },
  deckGlow: {
    position: "absolute",
    width: 76,
    height: 62,
    borderRadius: 31,
    backgroundColor: "rgba(56, 226, 159, 0.1)",
    shadowColor: colors.emerald,
    shadowOpacity: 0.62,
    shadowRadius: 20,
    elevation: 8,
    zIndex: 45
  },
  status: {
    position: "absolute",
    width: 126,
    height: 25,
    borderRadius: 13,
    backgroundColor: "rgba(2, 9, 7, 0.94)",
    borderWidth: 1,
    borderColor: "rgba(232, 196, 90, 0.38)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    zIndex: 52
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.emerald,
    shadowColor: colors.emerald,
    shadowOpacity: 0.9,
    shadowRadius: 5
  },
  statusText: { color: colors.ivory, fontSize: 8, fontWeight: "900", letterSpacing: 1.15 }
});
