import {useTableAccess} from "@/store/useTableAccess";
import {Phrase} from "@/store/language";
import {useT} from "@/store/language";
import { OnlineBadge } from "./OnlineBadge";
import { HomeTableArt } from "./HomeTableArt";
import { useAppearanceStore } from "@/store/appearanceStore";
import { getTableAtmosphere } from "@/theme/tableAtmosphere";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";

interface PlayOnlineHeroProps {
  compact: boolean; activeRoomCode?: string; offline: boolean; matching: boolean; publicRooms: number;
  onPlay: () => void; onOffline: () => void; onRejoin: () => void; onCancel: () => void; onInvite: () => void;
}
export function PlayOnlineHero(props: PlayOnlineHeroProps) {
  const t=useT();
  const { width, height } = useWindowDimensions();
  const portrait = width <= height;
  const short = !portrait && height < 430;
  const reducedMotion = useReducedMotion();
  const table = getTableAtmosphere(useTableAccess().id).name;
  const active = Boolean(props.activeRoomCode && !props.offline);
  return <Animated.View entering={reducedMotion ? undefined : FadeIn.duration(420)} style={[styles.root, props.compact && styles.compact, short && styles.short, portrait && styles.portrait]}>
    <HomeTableArt compact={props.compact} portrait={portrait} />
    <View pointerEvents="none" style={styles.innerFrame} />
    <View style={[styles.copy, props.compact && styles.copyCompact, portrait && styles.copyPortrait]}>
      <View style={styles.eyebrowRow}><MaterialCommunityIcons name="cards-spade" size={13} color="#EDBF78" /><Text style={styles.eyebrow}>{active ? `YOUR TABLE · ${props.activeRoomCode}` : table.toUpperCase()}</Text></View>
      <Text style={[styles.title, props.compact && styles.titleCompact, short && styles.titleShort]}>{active ? "YOUR SEAT\nIS SAVED." : "BHABHI\nTHULLA"}</Text>
      <Text style={[styles.description, props.compact && styles.descriptionCompact]}>{active ? "A bot is playing for you. Take your seat." : props.compact ? "Play online or practise against bots." : "Play real-time tables or sharpen your game offline. Your next great hand starts here."}</Text>
      {!props.compact && <View style={styles.meta}><MaterialCommunityIcons name="account-multiple-outline" size={15} color="#A9C9BB" /><Text style={styles.metaText}>4 seats</Text><View style={styles.metaDot} /><Text style={styles.metaText}><Phrase label={"Live tables"}/></Text><View style={styles.metaDot} /><Text style={styles.metaText}>Classic Thulla</Text></View>}
    </View>
    <View style={[styles.actions, props.compact && styles.actionsCompact, portrait && styles.actionsPortrait]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Play Online" disabled={props.matching} onPress={props.onPlay} style={({ pressed }) => [styles.primary, props.compact && styles.primaryCompact, pressed && styles.pressed]}>
        <LinearGradient colors={["#FFDE9B", "#E8AC4B", "#F4C77D"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.buttonSheen} />
        {props.matching ? <ActivityIndicator color="#302419" /> : <OnlineBadge/>}
        <Text style={styles.primaryText}>{t("Play online")}</Text><MaterialCommunityIcons name="arrow-right" size={18} color="#5C4227" />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Offline Quick Match" onPress={props.onOffline} style={({ pressed }) => [styles.offline, props.compact && styles.offlineCompact, pressed && styles.pressed]}><LinearGradient pointerEvents="none" colors={["#197565", "#0A473F"]} style={StyleSheet.absoluteFill} /><MaterialCommunityIcons name="cards-playing-outline" size={19} color="#FFE5AE" /><View style={styles.offlineCopy}><Text style={styles.offlineText}><Phrase label={"Quick Match"}/></Text><Text style={styles.offlineCaption}><Phrase label={"OFFLINE"}/></Text></View></Pressable>
      {!props.compact && <Pressable accessibilityRole="button" accessibilityLabel="Invite friends" onPress={props.onInvite} style={styles.invite}><MaterialCommunityIcons name="account-plus-outline" size={18} color="#DBE8DE" /><Text style={styles.inviteText}><Phrase label={"Invite friends"}/></Text></Pressable>}
    </View>
    {props.matching && <Pressable accessibilityRole="button" onPress={props.onCancel} style={styles.cancel}><Text style={styles.cancelText}><Phrase label={"Cancel search"}/></Text></Pressable>}
  </Animated.View>;
}
const styles = StyleSheet.create({
  root: { minHeight: 378, borderRadius: 18, overflow: "hidden", backgroundColor: "#061A24", borderWidth: 1, borderColor: "#BA985B", shadowColor: "#123D4C", shadowOpacity: 0.3, shadowRadius: 22, shadowOffset: { width: 0, height: 8 }, elevation: 7 },
  compact: { minHeight: 244, borderRadius: 15 }, short: { minHeight: 220 }, portrait: { minHeight: 435 },
  innerFrame: { position: "absolute", left: 6, right: 6, top: 6, bottom: 6, borderWidth: 1, borderColor: "rgba(237,191,120,0.18)", borderRadius: 12 },
  copy: { zIndex: 5, width: "57%", padding: 32, paddingBottom: 100 }, copyCompact: { width: "58%", padding: 21, paddingTop: 19, paddingBottom: 80 }, copyPortrait: { width: "100%", padding: 24, paddingBottom: 220 },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 7 }, eyebrow: { color: "#EDBF78", fontSize: 9, fontWeight: "800", letterSpacing: 1.8 },
  title: { color: "#FFF8EB", fontSize: 53, lineHeight: 54, fontWeight: "900", letterSpacing: -1.3, marginTop: 16, textShadowColor: "rgba(0,0,0,0.4)", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 8 }, titleCompact: { fontSize: 35, lineHeight: 36, letterSpacing: -0.8, marginTop: 10 }, titleShort: { fontSize: 31, lineHeight: 32, marginTop: 8 },
  description: { color: "#D8F0ED", fontSize: 14, lineHeight: 21, maxWidth: 330, marginTop: 13 }, descriptionCompact: { fontSize: 12, lineHeight: 17, marginTop: 8, maxWidth: 245 },
  meta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 18 }, metaText: { color: "#A9C9BB", fontSize: 11, fontWeight: "500" }, metaDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: "#6A8C7C" },
  actions: { position: "absolute", zIndex: 10, left: 32, bottom: 28, flexDirection: "row", alignItems: "center", gap: 11 }, actionsCompact: { left: 21, bottom: 19, gap: 9 }, actionsPortrait: { left: 24, bottom: 24, right: 24, flexWrap: "wrap" },
  primary: { minHeight: 54, minWidth: 188, paddingHorizontal: 20, borderRadius: 8, overflow: "hidden", borderWidth: 1, borderColor: "#FFE1A4", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 6 }, primaryCompact: { minHeight: 46, minWidth: 163, paddingHorizontal: 14, gap: 7 },
  buttonSheen: { position: "absolute", top: 1, left: 8, right: 8, height: 1, backgroundColor: "rgba(255,255,255,0.65)" }, primaryText: { color: "#26251E", fontSize: 14, fontWeight: "900", letterSpacing: 0.8 },
  offline: { minHeight: 54, paddingHorizontal: 18, borderRadius: 8, overflow: "hidden", backgroundColor: "#286A7B", borderWidth: 1, borderBottomWidth: 3, borderColor: "#9EDDD7", borderBottomColor: "#184B61", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }, offlineCompact: { minHeight: 46, paddingHorizontal: 13, gap: 7 }, offlineCopy: { alignItems: "flex-start", justifyContent: "center", paddingVertical: 4 }, offlineText: { fontSize: 13, lineHeight: 16, color: "#F0FFFA", fontWeight: "800" }, offlineCaption: { fontSize: 8, lineHeight: 10, letterSpacing: 1.6, fontWeight: "800", color: "#D0EEE3", marginTop: 1 },
  invite: { minHeight: 48, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8 }, inviteText: { color: "#DBE8DE", fontSize: 12, fontWeight: "600" },
  artCaption: { position: "absolute", right: 30, bottom: 30, flexDirection: "row", alignItems: "center", gap: 10 }, captionRule: { width: 26, height: 1, backgroundColor: "#C8A569" }, captionText: { color: "#CCB88D", fontSize: 8, letterSpacing: 2.3, fontWeight: "700" }, cancel: { position: "absolute", right: 20, top: 20, zIndex: 15, minHeight: 44, paddingHorizontal: 12, justifyContent: "center" }, cancelText: { color: "#F4EAD7", fontSize: 12, fontWeight: "600" },
  pressed: { opacity: 0.88, transform: [{ scale: 0.985 }] }
});
