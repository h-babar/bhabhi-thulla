import { BUILT_IN_AVATARS } from "@getaway-cards/shared";
import { LinearGradient } from "expo-linear-gradient";
import { Image, StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/tokens";

export function PlayerAvatar({ name, url, avatarId, size = 50, online = false }: { name: string; url?: string; avatarId?: string; size?: number; online?: boolean }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "BT";
  const avatar = BUILT_IN_AVATARS.find((candidate) => candidate.id === avatarId);
  const column = avatar ? avatar.spriteIndex % 4 : 0;
  const row = avatar ? Math.floor(avatar.spriteIndex / 4) : 0;
  return (
    <LinearGradient colors={[colors.emerald, colors.gold]} style={[styles.ring, { width: size + 6, height: size + 6, borderRadius: (size + 6) / 2 }]}>
      {url ? <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} /> : (
        <View style={[styles.fallback, { width: size, height: size, borderRadius: size / 2 }]}>
          {avatar ? <Image source={require("../../../assets/premium-avatar-sprite.png")} resizeMode="stretch" style={{ position: "absolute", width: size * 4, height: size * 4, left: -column * size, top: -row * size }} /> : <Text style={[styles.initials, { fontSize: size * 0.34 }]}>{initials}</Text>}
        </View>
      )}
      {online && <View style={styles.online} />}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  ring: { alignItems: "center", justifyContent: "center" },
  fallback: { alignItems: "center", justifyContent: "center", backgroundColor: "#12352b", overflow: "hidden" },
  initials: { color: colors.ivory, fontWeight: "900" },
  online: { position: "absolute", width: 12, height: 12, borderRadius: 6, right: 1, bottom: 1, backgroundColor: colors.emerald, borderWidth: 2, borderColor: colors.ink }
});
