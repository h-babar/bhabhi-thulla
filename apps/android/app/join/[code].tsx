import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { useNativeAuthStore } from "@/store/authStore";
import { useNativeGameStore } from "@/store/gameStore";
import { colors } from "@/theme/tokens";

export default function JoinRoomRoute() {
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code: string }>();
  const initialized = useNativeAuthStore((state) => state.initialized);
  const authStatus = useNativeAuthStore((state) => state.status);
  const initializeAuth = useNativeAuthStore((state) => state.initialize);
  const initializeRealtime = useNativeGameStore((state) => state.initializeRealtime);
  const joinRoom = useNativeGameStore((state) => state.joinRoom);
  const error = useNativeGameStore((state) => state.error);
  const [joining, setJoining] = useState(false);
  const roomCode = String(code ?? "").replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 6);

  useEffect(() => { if (!initialized) void initializeAuth().then(initializeRealtime); }, [initializeAuth, initializeRealtime, initialized]);
  useEffect(() => {
    if (!initialized || authStatus === "choice" || roomCode.length !== 6 || joining) return;
    setJoining(true);
    void joinRoom(roomCode).then((ok) => router.replace(ok ? "/lobby" : "/(tabs)/play"));
  }, [authStatus, initialized, joinRoom, joining, roomCode, router]);

  if (initialized && authStatus === "choice") return <Redirect href={{ pathname: "/auth", params: { next: `/join/${roomCode}` } }} />;
  return (
    <View style={styles.screen}>
      <ActivityIndicator size="large" color={colors.emerald} />
      <Text style={styles.title}>{roomCode.length === 6 ? `Joining room ${roomCode}` : "Invalid invite link"}</Text>
      <Text style={styles.body}>{error ?? "Securing your seat and synchronising the table..."}</Text>
      {error && <Pressable onPress={() => router.replace("/(tabs)/play")} style={styles.button}><Text style={styles.buttonText}>OPEN PLAY MENU</Text></Pressable>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28, backgroundColor: colors.ink },
  title: { color: colors.ivory, fontSize: 22, fontWeight: "900", marginTop: 18 },
  body: { color: colors.ivoryMuted, textAlign: "center", marginTop: 7 },
  button: { marginTop: 20, height: 48, paddingHorizontal: 20, borderRadius: 24, backgroundColor: colors.emerald, alignItems: "center", justifyContent: "center" },
  buttonText: { color: colors.ink, fontWeight: "900" }
});
