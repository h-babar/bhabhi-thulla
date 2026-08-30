import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { Alert, Pressable, Share, StyleSheet, Text, View } from "react-native";

import { AppScreen } from "@/components/ui/AppScreen";
import { GameButton } from "@/components/ui/GameButton";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { WEB_APP_URL } from "@/config/env";
import { useNativeGameStore } from "@/store/gameStore";
import { colors, glassPanel, type } from "@/theme/tokens";

export function LobbyScreen() {
  const router = useRouter();
  const state = useNativeGameStore((store) => store.roomState);
  const setReady = useNativeGameStore((store) => store.setReady);
  const addBot = useNativeGameStore((store) => store.addBot);
  const startGame = useNativeGameStore((store) => store.startGame);
  const quitMatch = useNativeGameStore((store) => store.quitMatch);
  if (!state) return <AppScreen title="Room unavailable" back><Text style={styles.empty}>This room is no longer active.</Text></AppScreen>;
  const self = state.players.find((player) => player.isYou);
  const isHost = self?.id === state.hostId;
  const share = async () => { await Share.share({ title: "Join my Bhabhi Thulla table", message: `Join room ${state.roomCode}: ${WEB_APP_URL}/join/${state.roomCode}`, url: `${WEB_APP_URL}/join/${state.roomCode}` }); };
  const leave = () => Alert.alert("Leave room?", "You can return with the room code while the lobby remains open.", [{ text: "Stay", style: "cancel" }, { text: "Leave", style: "destructive", onPress: () => void quitMatch(false).then(() => router.replace("/(tabs)/play")) }]);
  const start = async () => { if (await startGame()) router.replace("/match"); };
  return <AppScreen title="Room Lobby" eyebrow="PRIVATE TABLE" back right={<Pressable onPress={() => void share()} style={styles.share}><MaterialCommunityIcons name="share-variant-outline" size={21} color={colors.ivory} /></Pressable>}>
    <View style={[styles.codePanel, glassPanel]}><Text style={styles.codeLabel}>ROOM CODE</Text><Text style={styles.code}>{state.roomCode}</Text><Text style={styles.invite}>Share this code or invite link. The server protects every hand.</Text></View>
    <View style={[styles.panel, glassPanel]}><View style={styles.header}><View><Text style={styles.kicker}>PLAYERS</Text><Text style={styles.title}>{state.players.length}/{state.settings.maxPlayers} seated</Text></View><View style={styles.live}><View style={styles.dot} /><Text style={styles.liveText}>LIVE</Text></View></View>
      {state.players.map((player) => <View key={player.id} style={styles.player}><PlayerAvatar name={player.username} url={player.avatarUrl} avatarId={player.avatar} size={46} online={player.connected} /><View style={styles.grow}><Text style={styles.playerName}>{player.username}{player.id === state.hostId ? " · HOST" : ""}</Text><Text style={styles.playerMeta}>{player.isBot ? `${player.botDifficulty ?? "normal"} bot` : player.ready ? "Ready" : "Choosing settings"}</Text></View><MaterialCommunityIcons name={player.ready || player.isBot ? "check-circle" : "clock-outline"} size={23} color={player.ready || player.isBot ? colors.emerald : colors.ivoryMuted} /></View>)}
      {isHost && state.players.length < state.settings.maxPlayers && <Pressable onPress={() => void addBot("hard")} style={styles.addBot}><MaterialCommunityIcons name="robot-outline" size={20} color={colors.goldBright} /><Text style={styles.addBotText}>Add smart bot</Text></Pressable>}
    </View>
    <View style={[styles.rules, glassPanel]}><Info icon="timer-outline" label={`${state.settings.turnSeconds}s turns`} /><Info icon="account-eye-outline" label={state.settings.allowSpectators ? "Spectators on" : "Spectators off"} /><Info icon="microphone-outline" label={state.settings.voiceEnabled ? "Voice ready" : "Voice off"} /><Info icon="cards-outline" label={state.settings.funMode.toUpperCase()} /></View>
    {isHost ? <GameButton label="Start Game" hint="The server will shuffle and deal" icon="play" onPress={() => void start()} /> : <GameButton label={self?.ready ? "Ready" : "Mark Ready"} hint="The host starts when the table is ready" icon="check-circle-outline" secondary={Boolean(self?.ready)} onPress={() => void setReady(!self?.ready)} />}
    <Pressable onPress={leave} style={styles.leave}><Text style={styles.leaveText}>Leave room</Text></Pressable>
  </AppScreen>;
}

function Info({ icon, label }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string }) { return <View style={styles.info}><MaterialCommunityIcons name={icon} size={18} color={colors.gold} /><Text style={styles.infoText}>{label}</Text></View>; }
const styles = StyleSheet.create({
  share: { width: 46, height: 46, borderRadius: 23, backgroundColor: "rgba(255,255,255,0.07)", alignItems: "center", justifyContent: "center" }, codePanel: { borderRadius: 22, alignItems: "center", padding: 24 }, codeLabel: { ...type.label, color: colors.gold }, code: { color: colors.emerald, fontSize: 44, letterSpacing: 8, fontWeight: "900", marginVertical: 5 }, invite: { color: colors.ivoryMuted, fontSize: 11, textAlign: "center" }, panel: { borderRadius: 22, padding: 19, gap: 10 }, header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, kicker: { ...type.label, color: colors.gold, fontSize: 9 }, title: { color: colors.ivory, fontSize: 22, fontWeight: "900" }, live: { flexDirection: "row", gap: 6, alignItems: "center" }, dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.emerald }, liveText: { color: colors.emerald, fontSize: 10, fontWeight: "900" }, player: { minHeight: 68, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.045)", paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 12 }, grow: { flex: 1 }, playerName: { color: colors.ivory, fontSize: 14, fontWeight: "900" }, playerMeta: { color: colors.ivoryMuted, fontSize: 10, marginTop: 2 }, addBot: { minHeight: 52, borderRadius: 15, borderStyle: "dashed", borderWidth: 1, borderColor: colors.line, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }, addBotText: { color: colors.goldBright, fontWeight: "800" }, rules: { borderRadius: 19, padding: 15, flexDirection: "row", flexWrap: "wrap", gap: 10 }, info: { minWidth: "45%", flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }, infoText: { color: colors.ivoryMuted, fontSize: 11, fontWeight: "700" }, leave: { height: 48, alignItems: "center", justifyContent: "center" }, leaveText: { color: colors.danger, fontWeight: "800" }, empty: { color: colors.ivoryMuted, textAlign: "center", marginTop: 80 }
});
