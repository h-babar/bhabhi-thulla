import type { Suit } from "@getaway-cards/shared";
import { memo } from "react";
import { Image } from "react-native";

const SUIT_ART = {
  spades: require("../../../assets/card-suits/spades.png"),
  hearts: require("../../../assets/card-suits/hearts.png"),
  diamonds: require("../../../assets/card-suits/diamonds.png"),
  clubs: require("../../../assets/card-suits/clubs.png")
} as const;

/** Original, padded suit silhouettes: no device-font baseline or bearing crop. */
export const SuitMark = memo(function SuitMark({ suit, size, color }: { suit: Suit; size: number; color: string }) {
  return <Image accessibilityElementsHidden importantForAccessibility="no" source={SUIT_ART[suit]} fadeDuration={0} resizeMode="contain" style={{ width: size, height: size, tintColor: color }} />;
});
