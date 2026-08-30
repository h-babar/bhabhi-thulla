import type { Card } from "@getaway-cards/shared";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PlayingCard } from "@/components/game/PlayingCard";
import type { StartupPhase } from "@/hooks/useAppBootstrap";
import { colors, radius, touchTarget } from "@/theme/tokens";

const CARDS: Card[] = [
  { id: "startup-ace-spades", rank: "A", suit: "spades" },
  { id: "startup-king-spades", rank: "K", suit: "spades" },
  { id: "startup-queen-hearts", rank: "Q", suit: "hearts" },
  { id: "startup-jack-clubs", rank: "J", suit: "clubs" }
];

const ENTRY = [
  { x: -110, y: 22, rotation: -13 },
  { x: -50, y: -55, rotation: -5 },
  { x: 50, y: -55, rotation: 5 },
  { x: 110, y: 22, rotation: 13 }
];
const DEFAULT_ENTRY = { x: 0, y: 0, rotation: 0 };

interface StartupScreenProps {
  phase: StartupPhase;
  message: string;
  slow: boolean;
  stalled: boolean;
  error?: string;
  reducedMotion: boolean;
  onRetry: () => void;
  onContinueOffline: () => void;
}

export function StartupScreen(props: StartupScreenProps) {
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const compact = landscape && height < 430;
  const cardWidth = compact ? 48 : landscape ? Math.min(78, width * 0.065) : 62;
  const logoSize = compact ? 92 : landscape ? 148 : 132;
  const artworkHeight = compact ? 154 : landscape ? 250 : 236;
  const fanWidth = cardWidth * 4.3;
  const deal = useRef(CARDS.map(() => new Animated.Value(props.reducedMotion ? 1 : 0))).current;
  const logo = useRef(new Animated.Value(props.reducedMotion ? 1 : 0)).current;
  const [activeSuit, setActiveSuit] = useState(0);

  useEffect(() => {
    if (props.reducedMotion) {
      deal.forEach((value) => value.setValue(1));
      logo.setValue(1);
      return;
    }
    const animation = Animated.parallel([
      Animated.timing(logo, { toValue: 1, duration: 390, useNativeDriver: true }),
      Animated.stagger(70, deal.map((value) => Animated.spring(value, { toValue: 1, damping: 16, stiffness: 125, mass: 0.7, useNativeDriver: true })))
    ]);
    animation.start();
    return () => animation.stop();
  }, [deal, logo, props.reducedMotion]);

  useEffect(() => {
    if (props.reducedMotion) return;
    const timer = setInterval(() => setActiveSuit((current) => (current + 1) % 4), 260);
    return () => clearInterval(timer);
  }, [props.reducedMotion]);

  return (
    <View style={styles.root}>
      <LinearGradient colors={["#010403", "#052319", "#010504"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={styles.feltGlow} />
      <View pointerEvents="none" style={styles.warmLightLeft} />
      <View pointerEvents="none" style={styles.warmLightRight} />
      <SafeAreaView style={styles.safe}>
        <View style={[styles.frame, compact && styles.frameCompact]}>
          <View style={[styles.artwork, { height: artworkHeight }]}>
            <View pointerEvents="none" style={[styles.cardFan, { width: fanWidth, height: cardWidth * 1.7 }]}>
              {CARDS.map((card, index) => {
                const entry = ENTRY[index] ?? DEFAULT_ENTRY;
                const settledX = (index - 1.5) * cardWidth * 0.71;
                const settledY = Math.abs(index - 1.5) * cardWidth * 0.13;
                return (
                  <Animated.View
                    key={card.id}
                    style={[
                      styles.card,
                      {
                        left: fanWidth / 2 - cardWidth / 2,
                        opacity: deal[index],
                        transform: [
                          { translateX: deal[index]?.interpolate({ inputRange: [0, 1], outputRange: [entry.x, settledX] }) ?? settledX },
                          { translateY: deal[index]?.interpolate({ inputRange: [0, 1], outputRange: [entry.y, settledY] }) ?? settledY }
                        ]
                      }
                    ]}
                  >
                    <PlayingCard card={card} width={cardWidth} disabled rotation={entry.rotation} />
                  </Animated.View>
                );
              })}
            </View>
            <Animated.View style={[styles.logoWrap, { top: compact ? 55 : landscape ? 96 : 91, width: logoSize, height: logoSize, opacity: logo, transform: [{ scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] }]}>
              <Image accessibilityIgnoresInvertColors resizeMode="contain" source={require("../../../assets/bt-premium-logo.png")} style={styles.logo} />
            </Animated.View>
          </View>

          <Text style={[styles.title, compact && styles.titleCompact]}>BHABHI THULLA</Text>
          <Text style={[styles.arena, compact && styles.arenaCompact]}>ONLINE CARD ARENA</Text>

          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.suits, compact && styles.suitsCompact]}>
            {["♠", "♥", "♦", "♣"].map((suit, index) => (
              <Text key={suit} style={[styles.suit, index === 1 || index === 2 ? styles.redSuit : styles.blackSuit, (props.reducedMotion || index === activeSuit) && styles.suitActive]}>{suit}</Text>
            ))}
          </View>

          <Text
            accessibilityLabel={`Bhabhi Thulla loading. ${props.message}`}
            accessibilityLiveRegion="polite"
            style={[styles.message, compact && styles.messageCompact]}
          >
            {props.message}
          </Text>
          {props.slow && !props.error && <Text style={styles.detail}>Your profile is safe. The arena is taking a little longer than usual.</Text>}
          {props.error && <Text style={styles.error}>{props.error}</Text>}

          {props.stalled && (
            <View style={styles.actions}>
              <Pressable accessibilityLabel="Retry startup" onPress={props.onRetry} style={({ pressed }) => [styles.retry, pressed && styles.pressed]}><Text style={styles.retryText}>RETRY</Text></Pressable>
              <Pressable accessibilityLabel="Continue offline" onPress={props.onContinueOffline} style={({ pressed }) => [styles.offline, pressed && styles.pressed]}><Text style={styles.offlineText}>CONTINUE OFFLINE</Text></Pressable>
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ink, overflow: "hidden" },
  safe: { flex: 1, alignItems: "center", justifyContent: "center", padding: 10 },
  frame: { width: "100%", maxWidth: 980, minHeight: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, paddingVertical: 12, borderWidth: 1, borderColor: "rgba(232,196,90,0.34)", borderRadius: radius.lg, backgroundColor: "rgba(1,7,5,0.38)" },
  frameCompact: { paddingVertical: 6 },
  feltGlow: { position: "absolute", left: "18%", right: "18%", top: "10%", bottom: "5%", borderRadius: 999, backgroundColor: "rgba(8,115,79,0.16)", shadowColor: colors.emerald, shadowOpacity: 0.25, shadowRadius: 80 },
  warmLightLeft: { position: "absolute", left: "8%", top: "12%", width: 80, height: 80, borderRadius: 40, backgroundColor: "rgba(232,196,90,0.055)" },
  warmLightRight: { position: "absolute", right: "8%", top: "17%", width: 72, height: 72, borderRadius: 36, backgroundColor: "rgba(232,196,90,0.05)" },
  artwork: { width: "100%", maxWidth: 560, alignItems: "center" },
  cardFan: { position: "absolute", top: 5, alignSelf: "center" },
  card: { position: "absolute", top: 0 },
  logoWrap: { position: "absolute", zIndex: 10, alignSelf: "center", borderRadius: 30, shadowColor: colors.goldBright, shadowOpacity: 0.36, shadowRadius: 18, elevation: 15 },
  logo: { width: "100%", height: "100%", borderRadius: 30 },
  title: { color: colors.goldBright, fontFamily: "serif", fontSize: 47, lineHeight: 52, fontWeight: "900", textAlign: "center", textShadowColor: "rgba(0,0,0,0.8)", textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 9 },
  titleCompact: { fontSize: 29, lineHeight: 32 },
  arena: { color: colors.emerald, fontSize: 13, fontWeight: "900", letterSpacing: 5.2, marginTop: 1 },
  arenaCompact: { fontSize: 8, letterSpacing: 3.1 },
  suits: { minHeight: 40, marginTop: 13, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18 },
  suitsCompact: { minHeight: 29, marginTop: 4, gap: 12 },
  suit: { fontSize: 25, fontWeight: "900", opacity: 0.25, transform: [{ scale: 0.9 }] },
  blackSuit: { color: colors.emeraldSoft },
  redSuit: { color: "#f15f64" },
  suitActive: { opacity: 1, transform: [{ scale: 1.08 }], textShadowColor: colors.emerald, textShadowRadius: 10 },
  message: { color: colors.ivory, fontSize: 17, fontWeight: "700", marginTop: 2, textAlign: "center" },
  messageCompact: { fontSize: 11 },
  detail: { maxWidth: 520, color: colors.ivoryMuted, fontSize: 10, lineHeight: 14, marginTop: 6, textAlign: "center" },
  error: { maxWidth: 560, color: colors.danger, fontSize: 11, lineHeight: 15, marginTop: 7, textAlign: "center", fontWeight: "700" },
  actions: { minHeight: touchTarget, marginTop: 11, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 },
  retry: { minWidth: 108, minHeight: touchTarget, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.gold },
  retryText: { color: colors.ink, fontSize: 10, fontWeight: "900" },
  offline: { minWidth: 155, minHeight: touchTarget, borderRadius: 16, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.emerald },
  offlineText: { color: colors.emeraldSoft, fontSize: 9, fontWeight: "900" },
  pressed: { opacity: 0.78, transform: [{ scale: 0.985 }] }
});
