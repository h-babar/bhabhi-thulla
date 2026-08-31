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

import { getCardTheme, type MobileCardTheme } from "@/theme/gameAppearance";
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
  const height = width * 1.4;
  const red = card.suit === "hearts" || card.suit === "diamonds";
  const palette = getCardTheme(styleId);
  const suitColor = red ? palette.red : palette.black;
  const isFace = card.rank === "J" || card.rank === "Q" || card.rank === "K";
  const minimal = palette.ornament === "minimal";

  useEffect(() => {
    selection.value = withSpring(selected ? 1 : 0, { damping: 15, stiffness: 240 });
  }, [selected, selection]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(selection.value, [0, 1], [0, -Math.max(8, width * 0.14)]) },
      { scale: interpolate(selection.value, [0, 1], [1, 1.035]) - pressed.value * 0.025 },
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
        { width, height, opacity: playable ? 1 : 0.72 },
        selected && { shadowColor: palette.accent, shadowOpacity: 0.62, shadowRadius: 12, elevation: 12 },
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
            {
              borderRadius: Math.max(radius.sm, width * 0.1),
              borderColor: selected ? palette.accent : palette.border,
              borderWidth: selected ? 2 : 1
            },
            winning && styles.winning
          ]}
        >
          <CardStockTexture palette={palette} width={width} />
          {palette.ornament !== "minimal" && <View pointerEvents="none" style={[styles.edgeInset, { borderColor: palette.accent }]} />}
          <View style={[styles.corner, { left: width * 0.1, top: width * 0.08 }]}>
            <Text style={[styles.rank, { color: suitColor, fontSize: width * 0.25 * palette.indexScale }]}>{card.rank}</Text>
            <Text style={[styles.cornerSuit, { color: suitColor, fontSize: width * 0.19 * palette.indexScale }]}>{SUIT_SYMBOL[card.suit]}</Text>
          </View>

          {isFace ? (
            <CourtArtwork rank={card.rank} suit={SUIT_SYMBOL[card.suit]} suitColor={suitColor} palette={palette} width={width} />
          ) : card.rank === "A" ? (
            <View style={styles.aceField}>
              <Text style={[styles.aceSuit, { color: suitColor, fontSize: width * 0.62 * palette.pipScale }]}>{SUIT_SYMBOL[card.suit]}</Text>
              {!minimal && <Text style={[styles.aceDetail, { color: palette.accent }]}>BT</Text>}
            </View>
          ) : (
            <PipLayout rank={card.rank} suit={SUIT_SYMBOL[card.suit]} color={suitColor} width={width} scale={palette.pipScale} />
          )}

          {palette.doubleIndex && !minimal && (
            <View
              style={[
                styles.corner,
                styles.cornerBottom,
                { right: width * 0.1, bottom: width * 0.08, transform: [{ rotate: "180deg" }] }
              ]}
            >
              <Text style={[styles.rank, { color: suitColor, fontSize: width * 0.25 * palette.indexScale }]}>{card.rank}</Text>
              <Text style={[styles.cornerSuit, { color: suitColor, fontSize: width * 0.19 * palette.indexScale }]}>{SUIT_SYMBOL[card.suit]}</Text>
            </View>
          )}
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

export const PlayingCard = memo(PlayingCardComponent);

const PIP_ROWS: Partial<Record<Rank, number[]>> = {
  "2": [1, 1],
  "3": [1, 1, 1],
  "4": [2, 2],
  "5": [2, 1, 2],
  "6": [2, 2, 2],
  "7": [2, 2, 1, 2],
  "8": [2, 2, 2, 2],
  "9": [2, 2, 1, 2, 2],
  "10": [2, 2, 2, 2, 2]
};

function PipLayout({ rank, suit, color, width, scale }: { rank: Rank; suit: string; color: string; width: number; scale: number }) {
  const rows = PIP_ROWS[rank] ?? [1];
  const size = Math.max(7, width * (rows.length >= 5 ? 0.12 : rows.length >= 4 ? 0.145 : 0.17) * scale);
  return (
    <View pointerEvents="none" style={styles.pipField}>
      {rows.map((count, rowIndex) => (
        <View key={`${rank}-${rowIndex}`} style={styles.pipRow}>
          {Array.from({ length: count }, (_, index) => <Text key={index} style={{ color, fontSize: size, fontWeight: "800", lineHeight: size * 1.08 }}>{suit}</Text>)}
        </View>
      ))}
    </View>
  );
}

function CourtArtwork({ rank, suit, suitColor, palette, width }: { rank: Rank; suit: string; suitColor: string; palette: MobileCardTheme; width: number }) {
  const minimal = palette.ornament === "minimal";
  return (
    <View pointerEvents="none" style={[styles.court, { borderColor: palette.accent, backgroundColor: palette.court }]}>
      <View style={[styles.courtBand, { backgroundColor: palette.accent }]} />
      <View style={styles.courtHalf}>
        {!minimal && <Text style={[styles.courtCrown, { color: palette.accent, fontSize: width * 0.14 }]}>♛</Text>}
        <View style={[styles.courtPortrait, { borderColor: palette.accent }]}>
          <View style={[styles.courtHead, { borderColor: palette.courtInk }]} />
          <View style={[styles.courtShoulders, { borderColor: palette.courtInk }]} />
        </View>
        <Text style={[styles.courtRank, { color: palette.courtInk, fontSize: width * 0.2 }]}>{rank}</Text>
      </View>
      <View style={[styles.courtMedallion, { borderColor: palette.accent, backgroundColor: palette.court }]}>
        <Text style={[styles.courtSuit, { color: suitColor, fontSize: width * 0.2 }]}>{suit}</Text>
      </View>
      <View style={[styles.courtHalf, styles.courtHalfBottom]}>
        {!minimal && <Text style={[styles.courtCrown, { color: palette.accent, fontSize: width * 0.14 }]}>♛</Text>}
        <View style={[styles.courtPortrait, { borderColor: palette.accent }]}>
          <View style={[styles.courtHead, { borderColor: palette.courtInk }]} />
          <View style={[styles.courtShoulders, { borderColor: palette.courtInk }]} />
        </View>
        <Text style={[styles.courtRank, { color: palette.courtInk, fontSize: width * 0.2 }]}>{rank}</Text>
      </View>
    </View>
  );
}

function CardStockTexture({ palette, width }: { palette: MobileCardTheme; width: number }) {
  const dark = palette.ornament === "prestige" || palette.ornament === "digital" || palette.ornament === "galaxy";
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={["rgba(255,255,255,0.18)", "rgba(255,255,255,0)", dark ? "rgba(255,255,255,0.025)" : "rgba(91,67,31,0.04)"]} style={StyleSheet.absoluteFill} />
      {[0.22, 0.53, 0.79].map((left, index) => <View key={left} style={[styles.paperGrain, { left: width * left, top: width * (0.28 + index * 0.34), backgroundColor: dark ? "rgba(255,255,255,0.08)" : "rgba(76,55,24,0.07)" }]} />)}
    </View>
  );
}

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
  edgeInset: { ...StyleSheet.absoluteFill, margin: 3, borderRadius: 6, borderWidth: 0.6, opacity: 0.28 },
  aceField: { position: "absolute", left: "24%", top: "26%", width: "52%", height: "50%", alignItems: "center", justifyContent: "center" },
  aceSuit: { fontWeight: "800" },
  aceDetail: { position: "absolute", bottom: 1, fontSize: 6, fontWeight: "900", letterSpacing: 1.5, opacity: 0.68 },
  pipField: { position: "absolute", left: "24%", top: "18%", width: "52%", height: "64%", justifyContent: "space-evenly" },
  pipRow: { minHeight: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  court: {
    position: "absolute",
    alignSelf: "center",
    top: "21%",
    width: "57%",
    height: "58%",
    borderWidth: 1,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden"
  },
  courtBand: { position: "absolute", left: "44%", top: 0, bottom: 0, width: "12%", opacity: 0.24 },
  courtHalf: { position: "absolute", left: 2, right: 2, top: 1, height: "43%", flexDirection: "row", alignItems: "center", justifyContent: "space-around" },
  courtHalfBottom: { top: undefined, bottom: 1, transform: [{ rotate: "180deg" }] },
  courtCrown: { fontWeight: "900" },
  courtPortrait: { width: "29%", aspectRatio: 0.72, borderWidth: 1, borderRadius: 999, alignItems: "center", justifyContent: "flex-end" },
  courtHead: { width: "42%", aspectRatio: 1, borderRadius: 999, borderWidth: 1, marginBottom: 1 },
  courtShoulders: { width: "74%", height: "23%", borderTopLeftRadius: 999, borderTopRightRadius: 999, borderWidth: 1, borderBottomWidth: 0 },
  courtMedallion: { position: "absolute", width: "35%", aspectRatio: 1, borderRadius: 999, borderWidth: 1, alignItems: "center", justifyContent: "center", zIndex: 4 },
  courtRank: {
    fontWeight: "900"
  },
  courtSuit: {
    fontWeight: "900"
  },
  paperGrain: { position: "absolute", width: 2, height: 2, borderRadius: 1 }
});
