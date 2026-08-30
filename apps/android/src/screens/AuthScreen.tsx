import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useGoogleSignIn } from "@/hooks/useGoogleSignIn";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { useNativeAuthStore } from "@/store/authStore";
import { colors, glassPanel, spacing, type } from "@/theme/tokens";

const avatars = ["avatar_01", "avatar_02", "avatar_03", "avatar_04", "avatar_05"];

export function AuthScreen() {
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState(0);
  const { width, height } = useWindowDimensions();
  const compact = width < 780;
  const shortLandscape = width > height && height < 700;
  const continueAsGuest = useNativeAuthStore((state) => state.continueAsGuest);
  const loading = useNativeAuthStore((state) => state.loading);
  const error = useNativeAuthStore((state) => state.error);
  const google = useGoogleSignIn();
  const status = useNativeAuthStore((state) => state.status);

  useEffect(() => {
    if (status === "guest" || status === "registered") router.replace((next || "/(tabs)") as never);
  }, [next, router, status]);

  const guest = async () => {
    if (await continueAsGuest(name, avatars[avatar])) router.replace((next || "/(tabs)") as never);
  };

  return (
    <LinearGradient colors={["#020806", "#073425", "#020806"]} style={styles.screen}>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={[styles.layout, compact && styles.layoutCompact]}>
          {!shortLandscape && <View style={[styles.hero, compact && styles.heroCompact]}>
            <Image accessibilityIgnoresInvertColors resizeMode="cover" source={require("../../assets/bt-premium-logo.png")} style={styles.logo} />
            <Text style={styles.kicker}>BHABHI THULLA PLAYER NETWORK</Text>
            <Text style={[styles.heroTitle, compact && styles.heroTitleCompact]}>Your table. <Text style={styles.gold}>Your identity.</Text></Text>
            {!compact && <Text style={styles.heroBody}>Play immediately as a guest, or keep your profile, rewards and rank across devices.</Text>}
            {!compact && <View style={styles.proofRow}>
              <Proof icon="shield-check-outline" label="Server verified" />
              <Proof icon="account-group-outline" label="Cross-device" />
              <Proof icon="trophy-outline" label="Career profile" />
            </View>}
          </View>}
          <View style={[styles.card, glassPanel, compact && styles.cardCompact]}>
            <Text style={styles.eyebrow}>CHOOSE YOUR SEAT</Text>
            <Text style={styles.title}>Enter the arena</Text>
            <Text style={styles.label}>Guest display name</Text>
            <TextInput accessibilityLabel="Guest display name" autoCapitalize="words" maxLength={24} onChangeText={setName} placeholder="Enter your table name" placeholderTextColor="#718078" style={styles.input} value={name} />
            <View style={styles.avatarRow}>
              {avatars.map((avatarId, index) => (
                <Pressable accessibilityLabel={`Choose avatar ${index + 1}`} key={avatarId} onPress={() => setAvatar(index)} style={[styles.avatar, avatar === index && styles.avatarSelected]}><PlayerAvatar name={`Avatar ${index + 1}`} avatarId={avatarId} size={39} /></Pressable>
              ))}
            </View>
            <Pressable onPress={guest} style={styles.guestButton}>
              <MaterialCommunityIcons name="account-outline" size={23} color={colors.ink} />
              <Text style={styles.guestText}>Play as Guest</Text>
            </Pressable>
            <View style={styles.divider}><View style={styles.line} /><Text style={styles.or}>OR SAVE YOUR CAREER</Text><View style={styles.line} /></View>
            <Pressable disabled={!google.configured || !google.ready || loading || google.busy} onPress={() => void google.signIn()} style={[styles.googleButton, (!google.configured || !google.ready) && styles.disabled]}>
              {loading || google.busy ? <ActivityIndicator color={colors.ink} /> : <MaterialCommunityIcons name="google" size={22} color="#1a1f1d" />}
              <Text style={styles.googleText}>{google.configured ? "Continue with Google" : "Google setup required for this build"}</Text>
            </Pressable>
            {(error || google.error) && <Text style={styles.error}>{error ?? google.error}</Text>}
            <Text style={styles.note}>Guest progress stays on this device. Google profiles sync rankings, rewards and preferences.</Text>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

function Proof({ icon, label }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string }) {
  return <View style={styles.proof}><MaterialCommunityIcons name={icon} color={colors.gold} size={20} /><Text style={styles.proofText}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 }, safe: { flex: 1 }, layout: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", padding: spacing.lg, gap: spacing.xl }, layoutCompact: { flexDirection: "column", padding: spacing.md, gap: spacing.md },
  hero: { flex: 1, maxWidth: 650 }, heroCompact: { flex: 0, width: "100%" }, logo: { width: 82, height: 82, borderRadius: 20, borderWidth: 1, borderColor: colors.goldBright },
  kicker: { ...type.label, color: colors.emerald, marginTop: 28 }, heroTitle: { color: colors.ivory, fontSize: 58, lineHeight: 60, fontWeight: "900", marginTop: 15 }, heroTitleCompact: { fontSize: 29, lineHeight: 33, marginTop: 8 }, gold: { color: colors.goldBright }, heroBody: { color: colors.ivoryMuted, fontSize: 17, lineHeight: 26, maxWidth: 570, marginTop: 20 },
  proofRow: { flexDirection: "row", gap: 10, marginTop: 28 }, proof: { flex: 1, minHeight: 68, borderWidth: 1, borderColor: colors.whiteLine, borderRadius: 15, padding: 13, justifyContent: "center", gap: 6 }, proofText: { color: colors.ivoryMuted, fontSize: 11, fontWeight: "800" },
  card: { width: 520, borderRadius: 24, padding: 30 }, cardCompact: { width: "100%", padding: 20 }, eyebrow: { ...type.label, color: colors.gold }, title: { color: colors.ivory, fontSize: 32, fontWeight: "900", marginTop: 5, marginBottom: 25 }, label: { color: colors.ivoryMuted, fontSize: 12, fontWeight: "800", marginBottom: 8 }, input: { height: 58, borderRadius: 16, borderWidth: 1, borderColor: colors.whiteLine, backgroundColor: "rgba(255,255,255,0.055)", color: colors.ivory, paddingHorizontal: 18, fontSize: 16, fontWeight: "700" },
  avatarRow: { flexDirection: "row", gap: 9, marginVertical: 14 }, avatar: { width: 51, height: 51, borderRadius: 26, borderWidth: 1, borderColor: "transparent", alignItems: "center", justifyContent: "center" }, avatarSelected: { borderColor: colors.gold, backgroundColor: "rgba(232,196,90,0.12)" },
  guestButton: { height: 60, borderRadius: 16, backgroundColor: colors.emerald, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }, guestText: { color: colors.ink, fontSize: 17, fontWeight: "900" }, divider: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 17 }, line: { flex: 1, height: 1, backgroundColor: colors.whiteLine }, or: { color: colors.ivoryMuted, fontSize: 9, fontWeight: "900", letterSpacing: 1.1 }, googleButton: { height: 58, borderRadius: 16, backgroundColor: colors.ivory, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }, googleText: { color: "#1a1f1d", fontSize: 15, fontWeight: "900" }, disabled: { opacity: 0.45 }, error: { color: colors.danger, fontSize: 12, marginTop: 12 }, note: { color: colors.ivoryMuted, fontSize: 10, lineHeight: 15, marginTop: 16 },
});
