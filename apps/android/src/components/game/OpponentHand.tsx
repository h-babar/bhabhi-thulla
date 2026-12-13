import { memo, useEffect } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { CardBack } from "@/components/game/CardBack";
import type { SeatGeometry } from "@/game/seatLayout";

interface OpponentHandProps {
  count: number;
  seat: SeatGeometry;
  compact: boolean;
  crowded: boolean;
  cardBackId?: string;
  dealing?: boolean;
  reducedMotion?: boolean;
}

function OpponentHandComponent({ count, seat, compact, crowded, cardBackId = "emerald-bt", dealing = false, reducedMotion: appReducedMotion = false }: OpponentHandProps) {
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = appReducedMotion || systemReducedMotion;
  const visible = Math.min(count, compact && crowded ? 5 : compact ? 6 : 8);
  const cardWidth = compact && crowded ? 19 : compact ? 22 : 28;
  const cardHeight = cardWidth * 1.45;
  const fanSpan = compact && crowded ? 18 : compact ? 21 : 29;
  const reveal = useSharedValue(dealing ? 0 : 1);

  useEffect(() => {
    reveal.value = withTiming(dealing ? 0 : 1, { duration: reducedMotion ? 0 : dealing ? 100 : 360 });
  }, [dealing, reducedMotion, reveal]);

  const revealStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ scale: 0.84 + reveal.value * 0.16 }]
  }));

  if (visible === 0) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.hand,
        { top: compact ? 58 : 76, width: cardWidth + fanSpan, height: cardHeight + fanSpan },
        seat.fanSide === "below" && { top: compact ? 21 : 32, left: compact ? 78 : 108 },
        revealStyle
      ]}
    >
      <View style={[styles.deckShadow, { top: cardHeight + fanSpan / 2 - 4, width: cardWidth + fanSpan + 8 }]} />
      <LinearGradient colors={["#182B38", "#52616A", "#14222C"]} locations={[0, 0.45, 1]} style={[styles.deckBase, { top: cardHeight + fanSpan / 2 - 1, width: cardWidth + fanSpan + 3 }]} />
      {Array.from({ length: visible }, (_, index) => {
        const mid = (visible - 1) / 2;
        const offset = index - mid;
        return (
          <CardBack
            key={`${seat.slot}-${index}`}
            themeId={cardBackId}
            width={cardWidth}
            elevated={false}
            style={{
              position: "absolute",
              left: fanSpan / 2 + offset * (crowded ? 3 : 4),
              top: fanSpan / 2,
              transform: [{ rotate: `${offset * (compact ? 3.5 : 4.5)}deg` }]
            }}
          />
        );
      })}
    </Animated.View>
  );
}

export const OpponentHand = memo(OpponentHandComponent);

const styles = StyleSheet.create({
  hand: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center"
  },
  deckShadow: { position: "absolute", height: 10, borderRadius: 99, backgroundColor: "rgba(0,4,10,0.5)", transform: [{ scaleY: 0.6 }] },
  deckBase: { position: "absolute", height: 4, borderRadius: 3, borderBottomWidth: 1, borderBottomColor: "#071019", opacity: 0.85 }
});
