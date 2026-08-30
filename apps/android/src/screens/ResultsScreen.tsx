import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { captureRef } from "react-native-view-shot";

import { AppScreen } from "@/components/ui/AppScreen";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { WEB_APP_URL } from "@/config/env";
import { useNativeGameStore } from "@/store/gameStore";
import { colors, glassPanel, type } from "@/theme/tokens";

export function ResultsScreen() {
  const router = useRouter();
  const state = useNativeGameStore((store) => store.roomState ?? store.lastCompletedState);
  const rematch = useNativeGameStore((store) => store.rematch);
  const clearRoom = useNativeGameStore((store) => store.clearRoom);
  const cardRef = useRef<View>(null);
  const [sharing, setSharing] = useState(false);
  const [rematchAccepted, setRematchAccepted] = useState(false);
  const placements = useMemo(() => {
    if (!state) return [];
    const escaped = state.escapeOrder.map((id) => state.players.find((player) => player.id === id)).filter(Boolean);
    return [...escaped, ...state.players.filter((player) => !state.escapeOrder.includes(player.id))];
  }, [state]);
  useEffect(() => {
    if (state && state.status !== "game_over" && state.status !== "lobby") router.replace("/match");
  }, [router, state]);
  if (!state) return <AppScreen title="Result unavailable" back><Text style={styles.muted}>This completed match is no longer available.</Text></AppScreen>;
  const self = state.players.find((player) => player.isYou);
  const won = self?.id !== state.bhabhiId;
  const acceptedBySelf = Boolean(self && state.rematch?.acceptedPlayerIds.includes(self.id));
  const acceptedCount = state.rematch?.acceptedPlayerIds.length ?? (rematchAccepted ? 1 : 0);
  const requiredCount = state.rematch?.requiredPlayerIds.length ?? state.players.filter((player) => !player.isBot).length;
  const share = async () => {
    try { setSharing(true); const uri = await captureRef(cardRef, { format: "png", quality: 1, result: "tmpfile" }); if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Share match result" }); else Alert.alert("Share result", `${won ? "Escaped" : "Became Bhabhi"} in room ${state.roomCode}. ${WEB_APP_URL}`); } catch { Alert.alert("Share unavailable", "The result image could not be created."); } finally { setSharing(false); }
  };
  const replay = async () => { if (await rematch()) setRematchAccepted(true); };
  return <AppScreen title="Match Complete" eyebrow="FINAL TABLE RESULT">
    <View ref={cardRef} collapsable={false} style={styles.capture}><View style={styles.captureHead}><View style={styles.brand}><Text style={styles.bt}>BT</Text></View><View style={styles.grow}><Text style={styles.kicker}>BHABHI THULLA</Text><Text style={styles.arena}>ONLINE CARD ARENA</Text></View><Text style={styles.resultId}>#{state.matchId.slice(-6).toUpperCase()}</Text></View><Text style={styles.complete}>MATCH COMPLETE</Text><Text style={styles.final}>FINAL TABLE RESULT</Text><Text style={styles.subtitle}>{state.settings.funMode.toUpperCase()} · {state.players.length} PLAYERS</Text>
      <View style={styles.placements}>{placements.map((player, index) => player && <View key={player.id} style={[styles.place, player.id === state.bhabhiId && styles.bhabhi]}><PlayerAvatar name={player.username} url={player.avatarUrl} avatarId={player.avatar} size={43} /><View style={styles.grow}><Text style={styles.player}>{player.username}</Text><Text style={[styles.status, player.id === state.bhabhiId && styles.bhabhiText]}>{player.id === state.bhabhiId ? "BECAME BHABHI" : index === 0 ? "ESCAPED FIRST" : "ESCAPED"}</Text></View><Text style={[styles.position, player.id === state.bhabhiId && styles.bhabhiText]}>{player.id === state.bhabhiId ? "BHABHI" : ordinal(index + 1)}</Text></View>)}</View>
      <Text style={styles.footer}>Play at {WEB_APP_URL.replace("https://", "")}</Text>
    </View>
    <View style={[styles.reward, glassPanel]}><MaterialCommunityIcons name={won ? "trophy-outline" : "cards-outline"} size={32} color={won ? colors.goldBright : colors.danger} /><View style={styles.grow}><Text style={styles.rewardTitle}>{won ? "You escaped the table" : "Rematch ready"}</Text><Text style={styles.muted}>{won ? "+120 coins · match completed" : "A sharper comeback starts now"}</Text></View></View>
    {(state.rematch || rematchAccepted) && <View style={[styles.rematchStatus, glassPanel]}><MaterialCommunityIcons name="account-multiple-check-outline" size={22} color={colors.emerald} /><View style={styles.grow}><Text style={styles.rewardTitle}>Rematch invitation sent</Text><Text style={styles.muted}>{acceptedCount}/{requiredCount} players accepted · the same room restarts when everyone agrees</Text></View></View>}
    <View style={styles.actions}><Pressable disabled={sharing} onPress={() => void share()} style={styles.share}><MaterialCommunityIcons name="share-variant-outline" size={21} color={colors.ink} /><Text style={styles.shareText}>{sharing ? "CREATING..." : "SHARE RESULT"}</Text></Pressable><Pressable disabled={rematchAccepted || acceptedBySelf} onPress={() => void replay()} style={[styles.rematch, (rematchAccepted || acceptedBySelf) && styles.rematchDisabled]}><MaterialCommunityIcons name="refresh" size={21} color={colors.emerald} /><Text style={styles.rematchText}>{rematchAccepted || acceptedBySelf ? "ACCEPTED" : "REMATCH"}</Text></Pressable></View>
    <Pressable onPress={() => { clearRoom(); router.replace("/(tabs)"); }} style={styles.home}><Text style={styles.homeText}>RETURN HOME</Text></Pressable>
  </AppScreen>;
}
function ordinal(value: number) { return value === 1 ? "1ST" : value === 2 ? "2ND" : value === 3 ? "3RD" : `${value}TH`; }
const styles = StyleSheet.create({
  capture: { borderRadius: 24, padding: 24, backgroundColor: "#063322", borderWidth: 2, borderColor: colors.line }, captureHead: { flexDirection: "row", alignItems: "center", gap: 11 }, brand: { width: 52, height: 52, borderRadius: 15, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" }, bt: { color: colors.ink, fontSize: 19, fontWeight: "900" }, grow: { flex: 1 }, kicker: { ...type.label, color: colors.ivory, fontSize: 10 }, arena: { color: colors.emerald, fontSize: 8, fontWeight: "900", letterSpacing: 1.4 }, resultId: { color: colors.goldBright, fontWeight: "900" }, complete: { ...type.label, color: colors.goldBright, textAlign: "center", marginTop: 25 }, final: { color: colors.ivory, fontSize: 28, fontWeight: "900", textAlign: "center", marginTop: 6 }, subtitle: { color: colors.ivoryMuted, fontSize: 9, fontWeight: "800", textAlign: "center", marginTop: 4 }, placements: { gap: 8, marginTop: 22 }, place: { minHeight: 65, borderRadius: 17, paddingHorizontal: 12, backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", flexDirection: "row", alignItems: "center", gap: 11 }, bhabhi: { borderColor: colors.danger, backgroundColor: "rgba(239,108,132,0.11)" }, player: { color: colors.ivory, fontSize: 14, fontWeight: "900" }, status: { color: colors.emerald, fontSize: 8, fontWeight: "900" }, bhabhiText: { color: colors.danger }, position: { color: colors.ivory, fontSize: 18, fontWeight: "900" }, footer: { color: colors.emerald, textAlign: "center", fontSize: 10, fontWeight: "900", marginTop: 18 }, reward: { borderRadius: 20, padding: 17, flexDirection: "row", gap: 12, alignItems: "center" }, rewardTitle: { color: colors.ivory, fontSize: 16, fontWeight: "900" }, muted: { color: colors.ivoryMuted, fontSize: 10, marginTop: 3 }, rematchStatus: { borderRadius: 18, padding: 15, flexDirection: "row", alignItems: "center", gap: 11 }, actions: { flexDirection: "row", gap: 10 }, share: { flex: 1, height: 56, borderRadius: 18, backgroundColor: colors.gold, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }, shareText: { color: colors.ink, fontSize: 11, fontWeight: "900" }, rematch: { flex: 1, height: 56, borderRadius: 18, backgroundColor: "rgba(56,226,159,0.09)", borderWidth: 1, borderColor: colors.emerald, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }, rematchDisabled: { opacity: 0.55 }, rematchText: { color: colors.emerald, fontSize: 11, fontWeight: "900" }, home: { height: 48, alignItems: "center", justifyContent: "center" }, homeText: { color: colors.ivoryMuted, fontSize: 10, fontWeight: "900" }
});
