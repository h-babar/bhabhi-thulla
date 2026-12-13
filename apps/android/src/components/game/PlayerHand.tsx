import {useEquipped} from "@/store/club";
import { LASERS, useAppearanceStore } from "@/store/appearanceStore";
import { isCardPlayableForState, type Card, type PublicGameState } from "@getaway-cards/shared";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { PlayingCard } from "@/components/game/PlayingCard";
import { getHandFanGeometry } from "@/game/cardGeometry";
import { getCompactTableLayout } from "@/game/tableLayout";
import { colors } from "@/theme/tokens";

interface PlayerHandProps {
  hand: Card[];
  state: PublicGameState;
  width: number;
  tableHeight: number;
  compact: boolean;
  cardStyleId?: string;
  selectedCardId?: string;
  dealing?: boolean;
  yourTurnReady?: boolean;
  onSelect: (cardId: string) => void;
  onDoublePlay?: (cardId: string) => void;
}

type HandActions = Pick<PlayerHandProps, "onSelect" | "onDoublePlay">;

// Socket snapshots clone card objects. Compare the visible primitives so a
// different player's move doesn't redraw every suit, pip and court portrait.
const HandCard = memo(function HandCard({ id, rank, suit, actions, width, styleId, selected, playable, rotation, confirm, turn }: Card & {
  actions: RefObject<HandActions>; width: number; styleId: string; selected: boolean;
  playable: boolean; rotation: number; confirm: boolean; turn: boolean;
}) {
  const baseLaser = useAppearanceStore(s => LASERS[s.laser]);
  const laser=useEquipped("light")?.color??baseLaser;
  return <PlayingCard laser={laser} card={{id, rank, suit}} width={width} styleId={styleId}
    selected={selected} playable={playable} highlight={turn && playable} dimmed={turn && !playable} rotation={rotation}
    onPress={() => actions.current.onSelect(id)}
    onDoublePress={playable && confirm ? () => actions.current.onDoublePlay?.(id) : undefined} />;
});

function PlayerHandComponent({
  hand,
  state,
  width,
  tableHeight,
  compact,
  cardStyleId = "classic",
  selectedCardId,
  dealing = false,
  yourTurnReady = false,
  onSelect,
  onDoublePlay
}: PlayerHandProps) {
  const localPlayer = state.players.find(candidate => candidate.isYou);
  const actions = useRef<HandActions>({ onSelect, onDoublePlay });
  useLayoutEffect(() => { actions.current = { onSelect, onDoublePlay }; }, [onSelect, onDoublePlay]);
  const isYourTurn = yourTurnReady;
  const layout = getCompactTableLayout(width, tableHeight);
  const crowded = state.players.length >= 5;
  const maxCardWidth = layout.handCardWidth;
  const availableWidth = compact ? width * 0.72 : width * (crowded ? 0.65 : 0.72);
  const fan = getHandFanGeometry(maxCardWidth, hand.length, availableWidth, compact);
  const totalWidth = fan.width;
  const mid = (hand.length - 1) / 2;
  const reveal = useSharedValue(dealing ? 0 : 1);

  useEffect(() => {
    reveal.value = withTiming(dealing ? 0 : 1, {
      duration: dealing ? 100 : 440,
      easing: Easing.out(Easing.cubic)
    });
  }, [dealing, reveal]);

  const revealStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [
      { translateY: (1 - reveal.value) * 18 },
      { scale: 0.94 + reveal.value * 0.06 }
    ]
  }));

  return (
    <Animated.View
      accessibilityLabel={`Your hand, ${hand.length} cards`}
      style={[
        styles.handZone,
        {
          width: totalWidth,
          height: fan.height,
          left: (width - totalWidth) / 2,
          top: layout.handTop - fan.topPadding - (compact ? 0 : 6)
        },
        revealStyle
      ]}
    >
      {isYourTurn && <View pointerEvents="none" style={styles.handSpotlight}><LinearGradient colors={["rgba(255,232,174,0.22)", "rgba(255,232,174,0.04)", "rgba(255,232,174,0.16)"]} style={StyleSheet.absoluteFill} /><View style={styles.handLightRail} /></View>}
      {!compact && tableHeight > 660 && <View style={[styles.handLabel, isYourTurn && styles.handLabelActive]}>
        <Text style={[styles.handLabelText, isYourTurn && styles.handLabelTextActive]}>{isYourTurn ? "YOUR TURN · CHOOSE A CARD" : `${localPlayer?.username.toUpperCase()} · YOUR HAND`}</Text>
        <View style={[styles.turnDot, isYourTurn && styles.turnDotActive]} />
      </View>}
      {hand.map((card, index) => {
        const offset = index - mid;
        const playable = isYourTurn && isCardPlayableForState(state, hand, card);
        const arc = Math.abs(offset / Math.max(mid, 1)) ** 1.7 * fan.arcHeight;
        return (
          <View
            key={card.id}
            style={{
              position: "absolute",
              left: fan.padding + index * fan.step,
              top: fan.topPadding + arc,
              zIndex: selectedCardId === card.id ? hand.length + 2 : index + 1
            }}
          >
            <HandCard
              id={card.id} rank={card.rank} suit={card.suit} actions={actions}
              width={maxCardWidth}
              styleId={cardStyleId}
              selected={selectedCardId === card.id}
              playable={playable}
              rotation={(offset / Math.max(mid, 1)) * fan.maxRotation}
              turn={isYourTurn} confirm={!!onDoublePlay}
            />
          </View>
        );
      })}
    </Animated.View>
  );
}

export const PlayerHand = memo(PlayerHandComponent);

const styles = StyleSheet.create({
  handSpotlight: { position: "absolute", left: -8, right: -8, top: -1, bottom: 0, borderRadius: 12, borderWidth: 1, borderColor: "rgba(255,224,160,0.48)", overflow: "hidden", shadowColor: "#FFD98F", shadowOpacity: 0.24, shadowRadius: 12, elevation: 0 },
  handLightRail: { position: "absolute", left: "16%", right: "16%", top: 0, height: 2, backgroundColor: "#FFE7AE", borderRadius: 2 },
  handLabelActive: { backgroundColor: "#FFE3A0", borderColor: "#FFF0CC" },
  handLabelTextActive: { color: "#173328", fontSize: 10 },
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
