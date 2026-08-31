import { memo } from "react";
import { StyleSheet, View } from "react-native";

import { CardBack } from "@/components/game/CardBack";
import type { SeatGeometry } from "@/game/seatLayout";

interface OpponentHandProps {
  count: number;
  seat: SeatGeometry;
  compact: boolean;
  crowded: boolean;
  cardBackId?: string;
}

function OpponentHandComponent({ count, seat, compact, crowded, cardBackId = "emerald-bt" }: OpponentHandProps) {
  const visible = Math.min(count, compact && crowded ? 5 : compact ? 6 : 8);
  const cardWidth = compact && crowded ? 19 : compact ? 22 : 28;
  const cardHeight = cardWidth * 1.45;
  const fanSpan = compact && crowded ? 18 : compact ? 21 : 29;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.hand,
        { top: compact ? 58 : 76, width: cardWidth + fanSpan, height: cardHeight + fanSpan }
      ]}
    >
      {Array.from({ length: visible }, (_, index) => {
        const mid = (visible - 1) / 2;
        const offset = index - mid;
        return (
          <CardBack
            key={`${seat.slot}-${index}`}
            themeId={cardBackId}
            width={cardWidth}
            style={{
              position: "absolute",
              left: fanSpan / 2 + offset * (crowded ? 3 : 4),
              top: fanSpan / 2,
              transform: [{ rotate: `${offset * (compact ? 3.5 : 4.5)}deg` }]
            }}
          />
        );
      })}
    </View>
  );
}

export const OpponentHand = memo(OpponentHandComponent);

const styles = StyleSheet.create({
  hand: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center"
  }
});
