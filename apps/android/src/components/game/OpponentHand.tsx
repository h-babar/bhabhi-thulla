import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";

import type { SeatGeometry } from "@/game/seatLayout";
import { colors } from "@/theme/tokens";

interface OpponentHandProps {
  count: number;
  seat: SeatGeometry;
  compact: boolean;
  crowded: boolean;
  cardBackId?: string;
}

const CARD_BACKS: Record<string, { face: string; edge: string; inner: string; mark: string }> = {
  classic: { face: "#082a20", edge: "rgba(232, 196, 90, 0.72)", inner: "rgba(2, 8, 6, 0.3)", mark: colors.gold },
  midnight: { face: "#081426", edge: "rgba(122, 203, 255, 0.72)", inner: "rgba(4, 11, 25, 0.42)", mark: "#9edfff" },
  royal: { face: "#241344", edge: "rgba(238, 196, 90, 0.78)", inner: "rgba(19, 8, 41, 0.45)", mark: "#f1d06b" },
  minimal: { face: "#16201c", edge: "rgba(225, 235, 230, 0.5)", inner: "rgba(255, 255, 255, 0.03)", mark: "#d9e4df" }
};

function OpponentHandComponent({ count, seat, compact, crowded, cardBackId = "classic" }: OpponentHandProps) {
  const visible = Math.min(count, compact && crowded ? 5 : compact ? 6 : 8);
  const cardWidth = compact && crowded ? 19 : compact ? 22 : 28;
  const cardHeight = cardWidth * 1.45;
  const fanSpan = compact && crowded ? 18 : compact ? 21 : 29;
  const palette = CARD_BACKS[cardBackId] ?? CARD_BACKS.classic!;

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
          <View
            key={`${seat.slot}-${index}`}
            style={[
              styles.back,
              { backgroundColor: palette.face, borderColor: palette.edge },
              {
                width: cardWidth,
                height: cardHeight,
                left: fanSpan / 2 + offset * (crowded ? 3 : 4),
                top: fanSpan / 2,
                transform: [{ rotate: `${offset * (compact ? 3.5 : 4.5)}deg` }]
              }
            ]}
          >
            <View style={[styles.backInner, { backgroundColor: palette.inner }]}>
              <Text style={[styles.backMark, { color: palette.mark }]}>BT</Text>
            </View>
          </View>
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
  },
  back: {
    position: "absolute",
    borderRadius: 5,
    backgroundColor: "#082a20",
    borderWidth: 1,
    borderColor: "rgba(232, 196, 90, 0.72)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.36,
    shadowRadius: 4,
    elevation: 4,
    padding: 2
  },
  backInner: {
    flex: 1,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: "rgba(145, 242, 202, 0.23)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(2, 8, 6, 0.3)"
  },
  backMark: {
    color: colors.gold,
    fontSize: 7,
    fontWeight: "900",
    opacity: 0.78
  }
});
