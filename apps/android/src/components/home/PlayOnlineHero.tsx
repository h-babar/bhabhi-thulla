import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { Card } from "@getaway-cards/shared";
import { LinearGradient } from "expo-linear-gradient";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { PlayingCard } from "@/components/game/PlayingCard";
import { colors, radius } from "@/theme/tokens";

const HERO_CARDS: Card[] = [
  { id: "home-ace-spades", rank: "A", suit: "spades" },
  { id: "home-king-spades", rank: "K", suit: "spades" },
  { id: "home-three-hearts", rank: "3", suit: "hearts" },
  { id: "home-nine-clubs", rank: "9", suit: "clubs" }
];

interface PlayOnlineHeroProps {
  compact: boolean;
  activeRoomCode?: string;
  offline: boolean;
  matching: boolean;
  publicRooms: number;
  onPlay: () => void;
  onRejoin: () => void;
  onCancel: () => void;
  onInvite: () => void;
}

export function PlayOnlineHero(props: PlayOnlineHeroProps) {
  const primaryLabel = props.offline
    ? "OFFLINE"
    : props.activeRoomCode
      ? "REJOIN"
      : props.matching
        ? "FINDING A TABLE"
        : "PLAY";
  const cardWidth = props.compact ? 47 : 76;
  return (
    <View style={[styles.root, props.compact && styles.rootCompact]}>
      <LinearGradient colors={["#030806", "#082a1d", "#020504"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.lampLeft} /><View style={styles.lampRight} />
      <View style={[styles.table, props.compact && styles.tableCompact]}>
        <LinearGradient colors={["#0d8b5d", "#064832", "#02251b"]} style={StyleSheet.absoluteFill} />
        <View style={styles.tableRail} />
        <Text style={[styles.watermark, props.compact && styles.watermarkCompact]}>BT</Text>
      </View>
      <View style={[styles.copy, props.compact && styles.copyCompact]}>
        {props.activeRoomCode && <View style={styles.activeBadge}><MaterialCommunityIcons name="cards-playing-outline" size={14} color={colors.goldBright} /><Text style={styles.activeBadgeText}>ACTIVE MATCH · {props.activeRoomCode}</Text></View>}
        <Text style={[styles.title, props.compact && styles.titleCompact]}>PLAY <Text style={styles.gold}>ONLINE</Text></Text>
        {!props.compact && <Text style={styles.subtitle}>Find a table instantly{"\n"}and start playing!</Text>}
        <View style={styles.actions}>
          <Pressable accessibilityLabel={primaryLabel} disabled={props.offline} onPress={props.activeRoomCode ? props.onRejoin : props.onPlay} style={({ pressed }) => [styles.play, props.activeRoomCode && styles.playSplit, props.compact && styles.playCompact, props.activeRoomCode && props.compact && styles.playSplitCompact, props.offline && styles.playOffline, pressed && styles.pressed]}>
            {props.matching ? <ActivityIndicator color={colors.ink} /> : <MaterialCommunityIcons name={props.offline ? "wifi-off" : props.activeRoomCode ? "table-chair" : "play"} size={props.compact ? 19 : 25} color={colors.ink} />}
            <Text style={[styles.playText, props.compact && styles.playTextCompact]}>{primaryLabel}</Text>
          </Pressable>
          {props.activeRoomCode && (
            <Pressable accessibilityLabel="Start New Match" disabled={props.offline} onPress={props.onPlay} style={({ pressed }) => [styles.newMatch, props.compact && styles.newMatchCompact, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="plus" size={props.compact ? 17 : 20} color={colors.ivory} />
              <Text style={[styles.newMatchText, props.compact && styles.playTextCompact]}>NEW MATCH</Text>
            </Pressable>
          )}
        </View>
        {props.matching && <Pressable accessibilityLabel="Cancel Matchmaking" onPress={props.onCancel} style={styles.cancel}><Text style={styles.cancelText}>CANCEL</Text></Pressable>}
        <View style={styles.live}><View style={[styles.liveDot, props.offline && styles.offlineDot]} /><Text numberOfLines={1} style={styles.liveText}>{props.offline ? "No internet connection" : props.publicRooms > 0 ? `${props.publicRooms} public ${props.publicRooms === 1 ? "table" : "tables"} open` : "Ready to play"}</Text></View>
      </View>
      <View pointerEvents="none" style={[styles.deck, props.compact && styles.deckCompact]}>
        {HERO_CARDS.map((card, index) => (
          <View key={card.id} style={[styles.card, { left: index * cardWidth * 0.64, top: Math.abs(1.5 - index) * (props.compact ? 5 : 10), zIndex: index + 1 }]}>
            <PlayingCard card={card} width={cardWidth} disabled rotation={(index - 1.5) * 7} />
          </View>
        ))}
      </View>
      {!props.compact && (
        <Pressable accessibilityLabel="Invite Friends" onPress={props.onInvite} style={({ pressed }) => [styles.invite, pressed && styles.pressed]}>
          <MaterialCommunityIcons name="account-multiple-plus" size={19} color={colors.emerald} />
          <Text style={styles.inviteText}>INVITE FRIENDS</Text>
          <MaterialCommunityIcons name="chevron-right" size={18} color={colors.ivory} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 300, borderRadius: radius.lg, overflow: "hidden", borderWidth: 1, borderColor: "rgba(232,196,90,0.24)", shadowColor: "#000", shadowOpacity: 0.55, shadowRadius: 18, elevation: 10 },
  rootCompact: { minHeight: 205, borderRadius: 16 },
  lampLeft: { position: "absolute", left: "8%", top: -28, width: 105, height: 90, borderRadius: 60, backgroundColor: "rgba(232,196,90,0.08)" },
  lampRight: { position: "absolute", right: "8%", top: -18, width: 90, height: 70, borderRadius: 50, backgroundColor: "rgba(255,194,89,0.08)" },
  table: { position: "absolute", left: "22%", right: "-4%", top: "25%", bottom: "-20%", borderRadius: 999, overflow: "hidden", borderWidth: 12, borderColor: "#5d381d", transform: [{ rotate: "-2deg" }], shadowColor: "#000", shadowOpacity: 0.7, shadowRadius: 20, elevation: 12 },
  tableCompact: { left: "31%", top: "22%", bottom: "-27%", borderWidth: 8 },
  tableRail: { position: "absolute", top: 7, right: 7, bottom: 7, left: 7, borderRadius: 999, borderWidth: 2, borderColor: colors.gold },
  watermark: { position: "absolute", right: "25%", top: "38%", color: "rgba(232,196,90,0.18)", fontFamily: "serif", fontSize: 58, fontWeight: "900" },
  watermarkCompact: { fontSize: 34 },
  copy: { position: "absolute", zIndex: 10, left: 27, top: 29, width: "43%" },
  copyCompact: { left: 17, top: 18, width: "48%" },
  activeBadge: { alignSelf: "flex-start", minHeight: 27, borderRadius: 14, paddingHorizontal: 9, flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(232,196,90,0.12)", borderWidth: 1, borderColor: "rgba(232,196,90,0.28)", marginBottom: 5 },
  activeBadgeText: { color: colors.goldBright, fontSize: 7, fontWeight: "900", letterSpacing: 0.7 },
  title: { color: colors.ivory, fontSize: 38, lineHeight: 42, fontWeight: "900" },
  titleCompact: { fontSize: 24, lineHeight: 27 },
  gold: { color: colors.goldBright },
  subtitle: { color: colors.ivory, fontSize: 14, lineHeight: 20, fontWeight: "600", marginTop: 4 },
  play: { alignSelf: "flex-start", minWidth: 265, height: 60, borderRadius: 20, marginTop: 15, paddingHorizontal: 25, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: colors.gold, borderWidth: 1, borderColor: colors.goldBright, shadowColor: colors.gold, shadowOpacity: 0.42, shadowRadius: 13, elevation: 10 },
  playCompact: { minWidth: 186, height: 47, borderRadius: 16, paddingHorizontal: 14, marginTop: 12 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  playSplit: { minWidth: 148, paddingHorizontal: 17 },
  playSplitCompact: { minWidth: 86, paddingHorizontal: 9 },
  newMatch: { minWidth: 126, height: 60, borderRadius: 20, marginTop: 15, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, backgroundColor: "rgba(2,10,7,0.92)", borderWidth: 1, borderColor: "rgba(232,196,90,0.42)" },
  newMatchCompact: { minWidth: 88, height: 47, borderRadius: 16, marginTop: 12, paddingHorizontal: 8 },
  newMatchText: { color: colors.ivory, fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },
  playOffline: { backgroundColor: "#65726c", borderColor: colors.whiteLine, opacity: 0.62 },
  playText: { color: colors.ink, fontSize: 17, fontWeight: "900", letterSpacing: 0.7 },
  playTextCompact: { fontSize: 11 },
  cancel: { position: "absolute", left: 275, top: 143, height: 36, borderRadius: 18, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: colors.whiteLine },
  cancelText: { color: colors.ivory, fontSize: 8, fontWeight: "900" },
  live: { alignSelf: "flex-start", maxWidth: 280, height: 34, borderRadius: 17, marginTop: 10, paddingHorizontal: 11, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "rgba(2,8,6,0.86)", borderWidth: 1, borderColor: "rgba(255,255,255,0.11)" },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.emerald },
  offlineDot: { backgroundColor: colors.danger },
  liveText: { flexShrink: 1, color: colors.ivory, fontSize: 8, fontWeight: "800" },
  deck: { position: "absolute", zIndex: 8, left: "54%", top: "19%", width: 290, height: 170 },
  deckCompact: { left: "60%", top: "24%", width: 150, height: 100 },
  card: { position: "absolute" },
  invite: { position: "absolute", right: 18, bottom: 16, zIndex: 12, height: 46, borderRadius: 23, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(2,9,7,0.9)", borderWidth: 1, borderColor: "rgba(56,226,159,0.34)" },
  inviteText: { color: colors.emerald, fontSize: 9, fontWeight: "900" },
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] }
});
