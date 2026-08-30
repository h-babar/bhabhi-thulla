import type { Card, Rank, Suit } from "@getaway-cards/shared";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect, useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring
} from "react-native-reanimated";

import { colors, radius } from "@/theme/tokens";

const SUIT_SYMBOL: Record<Suit, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣"
};

const SUIT_NAME: Record<Suit, string> = {
  spades: "Spades",
  hearts: "Hearts",
  diamonds: "Diamonds",
  clubs: "Clubs"
};

const RANK_NAME: Record<Rank, string> = {
  A: "Ace",
  "2": "2",
  "3": "3",
  "4": "4",
  "5": "5",
  "6": "6",
  "7": "7",
  "8": "8",
  "9": "9",
  "10": "10",
  J: "Jack",
  Q: "Queen",
  K: "King"
};

interface PlayingCardProps {
  card: Card;
  width: number;
  styleId?: string;
  selected?: boolean;
  playable?: boolean;
  winning?: boolean;
  disabled?: boolean;
  rotation?: number;
  onPress?: () => void;
  onDoublePress?: () => void;
}

function PlayingCardComponent({
  card,
  width,
  styleId = "classic",
  selected = false,
  playable = true,
  winning = false,
  disabled = false,
  rotation = 0,
  onPress,
  onDoublePress
}: PlayingCardProps) {
  const selection = useSharedValue(selected ? 1 : 0);
  const pressed = useSharedValue(0);
  const lastTap = useRef(0);
  const height = width * 1.42;
  const red = card.suit === "hearts" || card.suit === "diamonds";
  const palette = CARD_STYLES[styleId] ?? CARD_STYLES.classic!;
  const suitColor = red ? palette.red : palette.black;
  const isFace = card.rank === "J" || card.rank === "Q" || card.rank === "K";
  const minimal = styleId === "minimal";

  useEffect(() => {
    selection.value = withSpring(selected ? 1 : 0, { damping: 15, stiffness: 240 });
  }, [selected, selection]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(selection.value, [0, 1], [0, -Math.max(8, width * 0.14)]) },
      { scale: 1 - pressed.value * 0.025 },
      { rotate: `${rotation}deg` }
    ]
  }));

  const handlePress = () => {
    if (disabled || !onPress) return;
    void Haptics.selectionAsync();
    const now = Date.now();
    if (onDoublePress && now - lastTap.current < 330) {
      lastTap.current = 0;
      onDoublePress();
      return;
    }
    lastTap.current = now;
    onPress();
  };

  return (
    <Animated.View
      style={[
        styles.cardShadow,
        { width, height, opacity: playable ? 1 : 0.54 },
        winning && styles.winningShadow,
        animatedStyle
      ]}
    >
      <Pressable
        accessibilityLabel={`${RANK_NAME[card.rank]} of ${SUIT_NAME[card.suit]}${playable ? "" : ", not playable"}`}
        accessibilityRole="button"
        accessibilityState={{ selected, disabled: disabled || !playable }}
        disabled={disabled}
        onPress={handlePress}
        onPressIn={() => {
          pressed.value = withSpring(1, { damping: 18, stiffness: 320 });
        }}
        onPressOut={() => {
          pressed.value = withSpring(0, { damping: 18, stiffness: 320 });
        }}
        style={styles.pressable}
      >
        <LinearGradient
          colors={palette.face}
          locations={[0, 0.72, 1]}
          style={[
            styles.face,
            { borderRadius: Math.max(radius.sm, width * 0.11), borderColor: palette.border },
            selected && styles.selected,
            winning && styles.winning
          ]}
        >
          <View style={[styles.corner, { left: width * 0.1, top: width * 0.08 }]}>
            <Text style={[styles.rank, { color: suitColor, fontSize: width * 0.25 }]}>{card.rank}</Text>
            <Text style={[styles.cornerSuit, { color: suitColor, fontSize: width * 0.2 }]}>{SUIT_SYMBOL[card.suit]}</Text>
          </View>

          {isFace ? (
            <View style={[styles.court, { borderColor: palette.courtBorder, backgroundColor: palette.court }]}>
              {!minimal && <Text style={[styles.courtCrown, { color: palette.accent }]}>♛</Text>}
              <Text style={[styles.courtRank, { color: suitColor, fontSize: width * 0.35 }]}>{card.rank}</Text>
              <Text style={[styles.courtSuit, { color: suitColor, fontSize: width * 0.34 }]}>{SUIT_SYMBOL[card.suit]}</Text>
            </View>
          ) : (
            <Text style={[styles.centerSuit, { color: suitColor, fontSize: width * 0.62 }]}>
              {SUIT_SYMBOL[card.suit]}
            </Text>
          )}

          {!minimal && (
            <View
              style={[
                styles.corner,
                styles.cornerBottom,
                { right: width * 0.1, bottom: width * 0.08, transform: [{ rotate: "180deg" }] }
              ]}
            >
              <Text style={[styles.rank, { color: suitColor, fontSize: width * 0.25 }]}>{card.rank}</Text>
              <Text style={[styles.cornerSuit, { color: suitColor, fontSize: width * 0.2 }]}>{SUIT_SYMBOL[card.suit]}</Text>
            </View>
          )}
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

export const PlayingCard = memo(PlayingCardComponent);

const CARD_STYLES: Record<string, {
  face: [string, string, string];
  red: string;
  black: string;
  border: string;
  court: string;
  courtBorder: string;
  accent: string;
}> = {
  classic: {
    face: ["#ffffff", colors.ivory, "#eee8db"],
    red: colors.red,
    black: colors.blackSuit,
    border: "rgba(25, 35, 42, 0.2)",
    court: "transparent",
    courtBorder: "transparent",
    accent: colors.gold
  },
  midnight: {
    face: ["#17243a", "#0a1426", "#040914"],
    red: "#ff8992",
    black: "#dce9ff",
    border: "rgba(137, 190, 255, 0.68)",
    court: "rgba(112, 164, 230, 0.13)",
    courtBorder: "rgba(150, 205, 255, 0.35)",
    accent: "#9edfff"
  },
  royal: {
    face: ["#fff6d5", "#ead18c", "#bd8f3f"],
    red: "#8e1f2d",
    black: "#24180c",
    border: "rgba(111, 65, 12, 0.72)",
    court: "rgba(255, 247, 211, 0.3)",
    courtBorder: "rgba(106, 61, 10, 0.38)",
    accent: "#8a5510"
  },
  minimal: {
    face: ["#ffffff", "#f5f7f5", "#e7ece9"],
    red: "#c82f36",
    black: "#111916",
    border: "rgba(17, 25, 22, 0.24)",
    court: "transparent",
    courtBorder: "transparent",
    accent: "#6f7b75"
  }
};

const styles = StyleSheet.create({
  cardShadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.34,
    shadowRadius: 8,
    elevation: 8
  },
  winningShadow: {
    shadowColor: colors.goldBright,
    shadowOpacity: 0.72,
    shadowRadius: 14,
    elevation: 14
  },
  pressable: { flex: 1 },
  face: {
    flex: 1,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(25, 35, 42, 0.2)"
  },
  selected: {
    borderColor: colors.emerald,
    borderWidth: 2
  },
  winning: {
    borderColor: colors.goldBright,
    borderWidth: 2.5
  },
  corner: {
    position: "absolute",
    alignItems: "center",
    zIndex: 2
  },
  cornerBottom: {
    left: undefined,
    top: undefined
  },
  rank: {
    fontWeight: "900",
    lineHeight: undefined
  },
  cornerSuit: {
    fontWeight: "900",
    marginTop: -5
  },
  centerSuit: {
    position: "absolute",
    alignSelf: "center",
    top: "29%",
    fontWeight: "800"
  },
  court: {
    position: "absolute",
    alignSelf: "center",
    top: "25%",
    width: "54%",
    height: "48%",
    borderWidth: 0,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent"
  },
  courtCrown: {
    position: "absolute",
    top: -8,
    fontSize: 14
  },
  courtRank: {
    fontWeight: "900",
    lineHeight: undefined
  },
  courtSuit: {
    fontWeight: "900",
    marginTop: -8
  }
});
