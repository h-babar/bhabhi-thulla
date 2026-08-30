import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";

import { AppScreen } from "@/components/ui/AppScreen";
import { GameButton } from "@/components/ui/GameButton";
import { useNativeGameStore } from "@/store/gameStore";
import { colors, glassPanel, spacing, type } from "@/theme/tokens";

const defaultSettings = { maxPlayers: 4, handSize: 13, targetScore: 1, turnSeconds: 20, allowSpectators: true, voiceEnabled: true, funMode: "classic" as const };

export function PlayScreen() {
  const router = useRouter();
  const [roomCode, setRoomCode] = useState("");
  const [publicRoom, setPublicRoom] = useState(false);
  const [players, setPlayers] = useState(4);
  const [difficulty, setDifficulty] = useState<"easy" | "normal" | "hard">("hard");
  const rooms = useNativeGameStore((state) => state.rooms);
  const connectionState = useNativeGameStore((state) => state.connectionState);
  const error = useNativeGameStore((state) => state.error);
  const refreshRooms = useNativeGameStore((state) => state.refreshRooms);
  const quickPlay = useNativeGameStore((state) => state.quickPlay);
  const createRoom = useNativeGameStore((state) => state.createRoom);
  const joinRoom = useNativeGameStore((state) => state.joinRoom);
  const playWithBots = useNativeGameStore((state) => state.playWithBots);
  const busy = connectionState === "connecting" || connectionState === "matching";
  useEffect(() => { void refreshRooms(); }, [refreshRooms]);
  const enter = (ok: boolean, lobby = false) => { if (ok) router.push(lobby ? "/lobby" : "/match"); };
  const practice = () => {
    Alert.alert("Practice table", "Hints will guide you through following suit, Dhulla and escaping. The server still validates every move.", [
      { text: "Not now", style: "cancel" },
      { text: "Start tutorial", onPress: () => void playWithBots("easy", 1, { ...defaultSettings, maxPlayers: 2, turnSeconds: 30 }).then((ok) => { if (ok) router.push({ pathname: "/match", params: { practice: "1" } }); }) }
    ]);
  };

  return <AppScreen title="Play" eyebrow="CHOOSE YOUR TABLE">
    <View style={styles.heroRow}>
      <ModeCard icon="lightning-bolt" label="Quick Match" hint="Fastest route to a live hand" onPress={() => void quickPlay(difficulty).then((ok) => enter(ok))} />
      <ModeCard icon="robot-outline" label="Bot Table" hint="Adjustable tactical opponents" onPress={() => void playWithBots(difficulty, players - 1, { ...defaultSettings, maxPlayers: players }).then((ok) => enter(ok))} />
    </View>
    <View style={styles.heroRow}>
      <ModeCard icon="school-outline" label="Practice" hint="Interactive hints against an Easy bot" onPress={practice} />
      <ModeCard icon="book-open-variant" label="Rules" hint="Learn following suit, Dhulla and scoring" onPress={() => router.push("/rules" as never)} />
    </View>

    <View style={[styles.panel, glassPanel]}><Text style={styles.kicker}>PRIVATE OR PUBLIC ROOM</Text><Text style={styles.title}>Host your table</Text>
      <View style={styles.optionRow}><Text style={styles.optionLabel}>Public room listing</Text><Switch value={publicRoom} onValueChange={setPublicRoom} trackColor={{ true: colors.emerald }} /></View>
      <Text style={styles.smallLabel}>PLAYERS</Text><View style={styles.chips}>{[2,3,4,5,6].map((count) => <Choice key={count} active={players === count} label={String(count)} onPress={() => setPlayers(count)} />)}</View>
      <Text style={styles.smallLabel}>BOT DIFFICULTY</Text><View style={styles.chips}>{(["easy","normal","hard"] as const).map((item) => <Choice key={item} active={difficulty === item} label={item.toUpperCase()} onPress={() => setDifficulty(item)} />)}</View>
      <GameButton loading={busy} label="Create Room" hint={publicRoom ? "Visible in Live Rooms" : "Invite code required"} icon="plus-circle-outline" onPress={() => void createRoom({ ...defaultSettings, maxPlayers: players }, publicRoom ? "public" : "private").then((ok) => enter(ok, true))} />
    </View>

    <View style={[styles.panel, glassPanel]}><Text style={styles.kicker}>JOIN FRIENDS</Text><Text style={styles.title}>Enter room code</Text>
      <View style={styles.joinRow}><TextInput autoCapitalize="characters" maxLength={6} onChangeText={setRoomCode} placeholder="ABC123" placeholderTextColor="#728078" style={styles.input} value={roomCode} /><Pressable onPress={() => void joinRoom(roomCode).then((ok) => enter(ok, true))} style={styles.joinButton}><Text style={styles.joinText}>JOIN</Text></Pressable></View>
    </View>

    <View style={[styles.panel, glassPanel]}><View style={styles.liveHeader}><View><Text style={styles.kicker}>LIVE ROOMS</Text><Text style={styles.title}>Open tables</Text></View><Pressable onPress={() => void refreshRooms()}><MaterialCommunityIcons name="refresh" size={24} color={colors.emerald} /></Pressable></View>
      {rooms.length ? rooms.map((room) => <Pressable key={room.roomCode} onPress={() => void joinRoom(room.roomCode).then((ok) => enter(ok, true))} style={styles.room}><View><Text style={styles.roomCode}>{room.roomCode}</Text><Text style={styles.roomMeta}>{room.playerCount}/{room.maxPlayers} players · {room.spectatorCount} watching</Text></View><MaterialCommunityIcons name="login" size={22} color={colors.emerald} /></Pressable>) : <Text style={styles.empty}>No public rooms yet. Create the first table.</Text>}
    </View>
    {error && <Text style={styles.error}>{error}</Text>}
  </AppScreen>;
}

function ModeCard({ icon, label, hint, onPress }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; hint: string; onPress: () => void }) { return <Pressable onPress={onPress} style={[styles.mode, glassPanel]}><View style={styles.modeIcon}><MaterialCommunityIcons name={icon} size={28} color={colors.goldBright} /></View><Text style={styles.modeTitle}>{label}</Text><Text style={styles.modeHint}>{hint}</Text><MaterialCommunityIcons name="arrow-right" size={20} color={colors.emerald} /></Pressable>; }
function Choice({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) { return <Pressable onPress={onPress} style={[styles.choice, active && styles.choiceActive]}><Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text></Pressable>; }

const styles = StyleSheet.create({
  heroRow: { flexDirection: "row", gap: spacing.md }, mode: { flex: 1, minHeight: 150, borderRadius: 20, padding: 18 }, modeIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: "rgba(232,196,90,0.12)", alignItems: "center", justifyContent: "center" }, modeTitle: { color: colors.ivory, fontSize: 20, fontWeight: "900", marginTop: 12 }, modeHint: { color: colors.ivoryMuted, fontSize: 11, flex: 1, marginTop: 4 }, panel: { borderRadius: 20, padding: 19, gap: 12 }, kicker: { ...type.label, color: colors.gold, fontSize: 9 }, title: { color: colors.ivory, fontSize: 22, fontWeight: "900" }, optionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, optionLabel: { color: colors.ivory, fontWeight: "800" }, smallLabel: { ...type.label, color: colors.ivoryMuted, fontSize: 8, marginTop: 3 }, chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, choice: { minWidth: 48, height: 40, borderRadius: 20, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: colors.whiteLine }, choiceActive: { borderColor: colors.emerald, backgroundColor: "rgba(56,226,159,0.15)" }, choiceText: { color: colors.ivoryMuted, fontSize: 10, fontWeight: "900" }, choiceTextActive: { color: colors.emeraldSoft }, joinRow: { flexDirection: "row", gap: 10 }, input: { flex: 1, height: 56, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: colors.whiteLine, color: colors.ivory, paddingHorizontal: 18, fontSize: 18, fontWeight: "900", letterSpacing: 3 }, joinButton: { width: 92, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.emerald }, joinText: { color: colors.ink, fontWeight: "900" }, liveHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, room: { minHeight: 60, borderRadius: 15, backgroundColor: "rgba(255,255,255,0.045)", paddingHorizontal: 15, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, roomCode: { color: colors.ivory, fontSize: 16, fontWeight: "900", letterSpacing: 2 }, roomMeta: { color: colors.ivoryMuted, fontSize: 10, marginTop: 2 }, empty: { color: colors.ivoryMuted, paddingVertical: 15, textAlign: "center" }, error: { color: colors.danger, textAlign: "center" }
});
