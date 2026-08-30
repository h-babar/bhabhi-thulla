import { isCardPlayableForState, type Card, type PublicGameState } from "@getaway-cards/shared";
import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { PlayingCard } from "@/components/game/PlayingCard";
import { colors } from "@/theme/tokens";

interface PlayerHandProps {
  hand: Card[];
  state: PublicGameState;
  width: number;
  tableHeight: number;
  cardStyleId?: string;
  selectedCardId?: string;
  onSelect: (cardId: string) => void;
  onDoublePlay?: (cardId: string) => void;
}

function PlayerHandComponent({
  hand,
  state,
  width,
  tableHeight,
  cardStyleId = "classic",
  selectedCardId,
  onSelect,
  onDoublePlay
}: PlayerHandProps) {
  const localPlayer = state.players.find((candidate) => candidate.isYou);
  const isYourTurn = state.activePlayerId === localPlayer?.id;
  const compact = tableHeight < 390;
  const crowded = state.players.length >= 5;
  const maxCardWidth = Math.max(50, Math.min(compact ? 62 : 112, tableHeight * 0.19));
  const availableWidth = width * (crowded ? 0.65 : 0.72);
  const maxStep = maxCardWidth * 0.72;
  const step = hand.length > 1
    ? Math.min(maxStep, (availableWidth - maxCardWidth) / (hand.length - 1))
    : 0;
  const totalWidth = maxCardWidth + Math.max(0, hand.length - 1) * step;
  const mid = (hand.length - 1) / 2;

  return (
    <View
      accessibilityLabel={`Your hand, ${hand.length} cards`}
      style={[
        styles.handZone,
        {
          width: totalWidth,
          height: maxCardWidth * 1.42 + 34,
          left: (width - totalWidth) / 2,
          bottom: compact ? 4 : -maxCardWidth * 0.12
        }
      ]}
    >
      <View style={styles.handLabel}>
        <Text style={styles.handLabelText}>{localPlayer?.username.toUpperCase()} · {isYourTurn ? "YOUR MOVE" : "YOUR HAND"}</Text>
        <View style={[styles.turnDot, isYourTurn && styles.turnDotActive]} />
      </View>
      {hand.map((card, index) => {
        const offset = index - mid;
        const playable = isYourTurn && isCardPlayableForState(state, hand, card);
        const arc = Math.abs(offset / Math.max(mid, 1)) ** 1.7 * (compact ? 7 : 12);
        return (
          <View
            key={card.id}
            style={{
              position: "absolute",
              left: index * step,
              top: 18 + arc,
              zIndex: selectedCardId === card.id ? hand.length + 2 : index + 1
            }}
          >
            <PlayingCard
              card={card}
              width={maxCardWidth}
              styleId={cardStyleId}
              selected={selectedCardId === card.id}
              playable={playable}
              rotation={(offset / Math.max(mid, 1)) * 8}
              onPress={() => onSelect(card.id)}
              onDoublePress={playable && onDoublePlay ? () => onDoublePlay(card.id) : undefined}
            />
          </View>
        );
      })}
    </View>
  );
}

export const PlayerHand = memo(PlayerHandComponent);

const styles = StyleSheet.create({
  handZone: {
    position: "absolute",
    zIndex: 31,
    overflow: "visible"
  },
  handLabel: {
    position: "absolute",
    top: -9,
    alignSelf: "center",
    height: 22,
    paddingHorizontal: 11,
    borderRadius: 11,
    backgroundColor: "rgba(2, 8, 6, 0.86)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.13)",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    zIndex: 50
  },
  handLabelText: {
    color: colors.ivoryMuted,
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1.25
  },
  turnDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#64736d"
  },
  turnDotActive: {
    backgroundColor: colors.emerald,
    shadowColor: colors.emerald,
    shadowOpacity: 0.9,
    shadowRadius: 5
  }
});
