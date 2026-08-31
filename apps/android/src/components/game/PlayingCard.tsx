import type { Card, Rank, Suit } from "@getaway-cards/shared";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect, useRef } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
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

const COURT_ROYALS = require("../../../assets/court-royals-v1.png");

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

type PipRank = Exclude<Rank, "A" | "J" | "Q" | "K">;

interface PipPosition {
  x: number;
  y: number;
  rotation?: 0 | 180;
}

// Conventional, deterministic deck geometry. Coordinates are percentages of the
// safe central field, leaving both corner indices unobstructed.
export const PIP_LAYOUTS: Record<PipRank, readonly PipPosition[]> = {
  "2": [
    { x: 50, y: 20 },
    { x: 50, y: 80, rotation: 180 }
  ],
  "3": [
    { x: 50, y: 18 },
    { x: 50, y: 50 },
    { x: 50, y: 82, rotation: 180 }
  ],
  "4": [
    { x: 29, y: 22 }, { x: 71, y: 22 },
    { x: 29, y: 78, rotation: 180 }, { x: 71, y: 78, rotation: 180 }
  ],
  "5": [
    { x: 29, y: 19 }, { x: 71, y: 19 },
    { x: 50, y: 50 },
    { x: 29, y: 81, rotation: 180 }, { x: 71, y: 81, rotation: 180 }
  ],
  "6": [
    { x: 29, y: 17 }, { x: 71, y: 17 },
    { x: 29, y: 50 }, { x: 71, y: 50 },
    { x: 29, y: 83, rotation: 180 }, { x: 71, y: 83, rotation: 180 }
  ],
  "7": [
    { x: 29, y: 15 }, { x: 71, y: 15 },
    { x: 50, y: 34 },
    { x: 29, y: 50 }, { x: 71, y: 50 },
    { x: 29, y: 85, rotation: 180 }, { x: 71, y: 85, rotation: 180 }
  ],
  "8": [
    { x: 29, y: 14 }, { x: 71, y: 14 },
    { x: 50, y: 33 },
    { x: 29, y: 50 }, { x: 71, y: 50 },
    { x: 50, y: 67, rotation: 180 },
    { x: 29, y: 86, rotation: 180 }, { x: 71, y: 86, rotation: 180 }
  ],
  "9": [
    { x: 29, y: 12 }, { x: 71, y: 12 },
    { x: 29, y: 37 }, { x: 71, y: 37 },
    { x: 50, y: 50 },
    { x: 29, y: 63, rotation: 180 }, { x: 71, y: 63, rotation: 180 },
    { x: 29, y: 88, rotation: 180 }, { x: 71, y: 88, rotation: 180 }
  ],
  "10": [
    { x: 29, y: 11 }, { x: 71, y: 11 },
    { x: 50, y: 27 },
    { x: 29, y: 37 }, { x: 71, y: 37 },
    { x: 29, y: 63, rotation: 180 }, { x: 71, y: 63, rotation: 180 },
    { x: 50, y: 73, rotation: 180 },
    { x: 29, y: 89, rotation: 180 }, { x: 71, y: 89, rotation: 180 }
  ]
};

const PIP_SCALE: Record<PipRank, number> = {
  "2": 0.27,
  "3": 0.25,
  "4": 0.225,
  "5": 0.215,
  "6": 0.195,
  "7": 0.182,
  "8": 0.17,
  "9": 0.157,
  "10": 0.148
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
  const interactivePlayable = playable && Boolean(onPress) && !disabled;

  useEffect(() => {
    selection.value = withSpring(selected ? 1 : 0, { damping: 15, stiffness: 240 });
  }, [selected, selection]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(selection.value, [0, 1], [0, -Math.max(8, width * 0.14)]) },
      { scale: interpolate(selection.value, [0, 1], [1, 1.03]) - pressed.value * 0.025 },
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
        { width, height, opacity: playable || disabled ? 1 : 0.78 },
        selected && { shadowColor: palette.accent, shadowOpacity: 0.6, shadowRadius: 12, elevation: 12 },
        winning && styles.winningShadow,
        animatedStyle
      ]}
    >
      <View pointerEvents="none" style={[styles.contactShadow, { borderRadius: Math.max(radius.sm, width * 0.1) }]} />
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
          locations={[0, 0.64, 1]}
          style={[
            styles.face,
            {
              borderRadius: Math.max(radius.sm, width * 0.1),
              borderColor: selected
                ? palette.accent
                : interactivePlayable
                  ? "rgba(46, 183, 126, 0.42)"
                  : palette.border,
              borderWidth: selected ? 2 : 1
            },
            winning && styles.winning
          ]}
        >
          <CardStockTexture palette={palette} width={width} />
          <View pointerEvents="none" style={[styles.edgeInset, { borderColor: palette.accent }]} />
          <CardCornerIndex card={card} color={suitColor} width={width} scale={palette.indexScale} />
          <CardFaceContent card={card} color={suitColor} palette={palette} width={width} />
          <CardCornerIndex card={card} color={suitColor} width={width} scale={palette.indexScale} mirrored />
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

export const PlayingCard = memo(PlayingCardComponent);

function CardCornerIndex({
  card,
  color,
  width,
  scale,
  mirrored = false
}: {
  card: Card;
  color: string;
  width: number;
  scale: number;
  mirrored?: boolean;
}) {
  const rankSize = width * (card.rank === "10" ? 0.205 : 0.235) * scale;
  const suitSize = width * 0.16 * scale;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.corner,
        mirrored
          ? { right: width * 0.065, bottom: width * 0.055, transform: [{ rotate: "180deg" }] }
          : { left: width * 0.065, top: width * 0.055 }
      ]}
    >
      <Text style={[styles.rank, { color, fontSize: rankSize, lineHeight: rankSize * 0.9 }]}>{card.rank}</Text>
      <Text style={[styles.cornerSuit, { color, fontSize: suitSize, lineHeight: suitSize * 0.9 }]}>{SUIT_SYMBOL[card.suit]}</Text>
    </View>
  );
}

function CardFaceContent({ card, color, palette, width }: { card: Card; color: string; palette: MobileCardTheme; width: number }) {
  if (card.rank === "J" || card.rank === "Q" || card.rank === "K") {
    return <FaceCardArtwork rank={card.rank} suit={SUIT_SYMBOL[card.suit]} suitColor={color} palette={palette} width={width} />;
  }
  if (card.rank === "A") {
    return <AceLayout suit={SUIT_SYMBOL[card.suit]} color={color} width={width} scale={palette.pipScale} />;
  }
  return <PipLayout rank={card.rank} suit={SUIT_SYMBOL[card.suit]} color={color} width={width} scale={palette.pipScale} />;
}

function AceLayout({ suit, color, width, scale }: { suit: string; color: string; width: number; scale: number }) {
  return (
    <View pointerEvents="none" style={styles.aceField}>
      <Text style={[styles.aceSuit, { color, fontSize: width * 0.58 * scale, lineHeight: width * 0.64 * scale }]}>{suit}</Text>
    </View>
  );
}

function PipLayout({ rank, suit, color, width, scale }: { rank: PipRank; suit: string; color: string; width: number; scale: number }) {
  const positions = PIP_LAYOUTS[rank];
  const size = Math.max(7, width * PIP_SCALE[rank] * scale);
  return (
    <View pointerEvents="none" style={styles.pipField}>
      {positions.map((position, index) => (
        <Text
          key={`${rank}-${index}`}
          style={[
            styles.pip,
            {
              color,
              fontSize: size,
              lineHeight: size,
              left: `${position.x}%`,
              top: `${position.y}%`,
              width: size * 1.16,
              height: size * 1.12,
              transform: [
                { translateX: -size * 0.58 },
                { translateY: -size * 0.56 },
                { rotate: `${position.rotation ?? 0}deg` }
              ]
            }
          ]}
        >
          {suit}
        </Text>
      ))}
    </View>
  );
}

function FaceCardArtwork({
  rank,
  suit,
  suitColor,
  palette,
  width
}: {
  rank: "J" | "Q" | "K";
  suit: string;
  suitColor: string;
  palette: MobileCardTheme;
  width: number;
}) {
  const panel = rank === "K" ? 0 : rank === "Q" ? 1 : 2;
  const darkTheme = palette.ornament === "prestige" || palette.ornament === "digital" || palette.ornament === "galaxy";
  return (
    <View pointerEvents="none" style={[styles.court, { borderColor: palette.border, backgroundColor: palette.face[1] }]}>
      <CourtPortraitHalf panel={panel} width={width} />
      <View style={styles.courtBottomHalf}>
        <CourtPortraitHalf panel={panel} width={width} fill />
      </View>
      <View style={[styles.courtThemeWash, { backgroundColor: palette.court, opacity: darkTheme ? 0.4 : 0.05 }]} />
      <View style={[styles.courtSeam, { backgroundColor: palette.accent }]} />
      <View style={[styles.courtSuitBadge, { borderColor: palette.accent, backgroundColor: palette.face[1] }]}>
        <Text style={[styles.courtSuit, { color: suitColor, fontSize: width * 0.095 }]}>{suit}</Text>
      </View>
    </View>
  );
}

function CourtPortraitHalf({ panel, width, fill = false }: { panel: number; width: number; fill?: boolean }) {
  const artWidth = width * 0.72;
  return (
    <View style={[styles.courtHalfClip, fill && styles.courtHalfFill]}>
      <Image
        source={COURT_ROYALS}
        resizeMode="stretch"
        style={[
          styles.courtSprite,
          {
            width: artWidth * 3,
            height: artWidth * 2,
            left: -panel * artWidth,
            top: -width * 0.08
          }
        ]}
      />
    </View>
  );
}

function CardStockTexture({ palette, width }: { palette: MobileCardTheme; width: number }) {
  const dark = palette.ornament === "prestige" || palette.ornament === "digital" || palette.ornament === "galaxy";
  const grain = dark ? "rgba(255,255,255,0.055)" : "rgba(82,61,30,0.045)";
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={["rgba(255,255,255,0.24)", "rgba(255,255,255,0.025)", dark ? "rgba(0,0,0,0.12)" : "rgba(79,57,26,0.055)"]} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={["rgba(71,50,24,0.035)", "rgba(255,255,255,0)", "rgba(71,50,24,0.045)"]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
      {[0.18, 0.42, 0.68, 0.84].map((left, index) => (
        <View key={left} style={[styles.paperGrain, { left: width * left, top: width * (0.24 + index * 0.27), backgroundColor: grain }]} />
      ))}
      <View style={styles.topEdgeHighlight} />
    </View>
  );
}

const styles = StyleSheet.create({
  cardShadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.3,
    shadowRadius: 9,
    elevation: 8
  },
  contactShadow: {
    position: "absolute",
    left: 1,
    right: 1,
    top: 3,
    bottom: -2,
    backgroundColor: "rgba(0,0,0,0.3)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 2,
    elevation: 2
  },
  winningShadow: {
    shadowColor: colors.goldBright,
    shadowOpacity: 0.66,
    shadowRadius: 13,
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
    minWidth: "21%",
    alignItems: "center",
    zIndex: 8
  },
  rank: {
    fontFamily: Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, 'Times New Roman', serif" }),
    fontWeight: "900",
    textAlign: "center"
  },
  cornerSuit: {
    fontFamily: Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, 'Times New Roman', serif" }),
    fontWeight: "900",
    marginTop: 1,
    textAlign: "center"
  },
  edgeInset: {
    ...StyleSheet.absoluteFill,
    margin: 3,
    borderRadius: 6,
    borderWidth: 0.55,
    opacity: 0.25
  },
  aceField: {
    position: "absolute",
    left: "22%",
    top: "22%",
    width: "56%",
    height: "56%",
    alignItems: "center",
    justifyContent: "center"
  },
  aceSuit: {
    fontFamily: Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, 'Times New Roman', serif" }),
    fontWeight: "700",
    textAlign: "center"
  },
  pipField: {
    position: "absolute",
    left: "19%",
    top: "15%",
    width: "62%",
    height: "70%"
  },
  pip: {
    position: "absolute",
    fontFamily: Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, 'Times New Roman', serif" }),
    fontWeight: "700",
    textAlign: "center"
  },
  court: {
    position: "absolute",
    alignSelf: "center",
    top: "13%",
    width: "72%",
    height: "74%",
    borderWidth: 0.7,
    borderRadius: 5,
    overflow: "hidden",
    zIndex: 3
  },
  courtHalfClip: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: "50%",
    overflow: "hidden"
  },
  courtHalfFill: { height: "100%" },
  courtBottomHalf: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "50%",
    overflow: "hidden",
    transform: [{ rotate: "180deg" }]
  },
  courtSprite: { position: "absolute" },
  courtThemeWash: { ...StyleSheet.absoluteFill },
  courtSeam: {
    position: "absolute",
    left: "8%",
    right: "8%",
    top: "50%",
    height: 1,
    opacity: 0.42
  },
  courtSuitBadge: {
    position: "absolute",
    left: "43%",
    top: "43%",
    width: "14%",
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 0.7,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5
  },
  courtSuit: {
    fontFamily: Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, 'Times New Roman', serif" }),
    fontWeight: "900"
  },
  paperGrain: { position: "absolute", width: 1.5, height: 1.5, borderRadius: 1 },
  topEdgeHighlight: { position: "absolute", left: "8%", right: "8%", top: 1, height: 1, backgroundColor: "rgba(255,255,255,0.38)" }
});
