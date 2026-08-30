import { DEFAULT_PLAYER_AUDIO_PREFERENCES, type PlayerPreferences } from "@getaway-cards/shared";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { AppScreen } from "@/components/ui/AppScreen";
import { useNativeAuthStore } from "@/store/authStore";
import { colors, glassPanel, type } from "@/theme/tokens";
import { enablePushNotifications } from "@/services/notifications";

export function SettingsScreen() {
  const router = useRouter();
  const profile = useNativeAuthStore((state) => state.profile);
  const guest = useNativeAuthStore((state) => state.guest);
  const updateProfile = useNativeAuthStore((state) => state.updateProfile);
  const updateGuest = useNativeAuthStore((state) => state.updateGuestPreferences);
  const loading = useNativeAuthStore((state) => state.loading);
  const authToken = useNativeAuthStore((state) => state.authToken);
  const [notificationMessage, setNotificationMessage] = useState<string>();
  const [prefs, setPrefs] = useState<PlayerPreferences>(profile?.preferences ?? guest?.preferences ?? {
    tableTheme: "casino",
    cardBack: "classic",
    ...DEFAULT_PLAYER_AUDIO_PREFERENCES,
    reducedMotion: false,
    highContrast: false,
    language: "en",
    activityVisibility: "friends",
    friendOnlineNotifications: false,
    shareAvatarInResults: true,
    shareUsernameInResults: true
  });
  const patch = (value: Partial<PlayerPreferences>) => setPrefs((current) => ({ ...current, ...value }));
  const save = async () => {
    if (profile) await updateProfile({ preferences: prefs }); else updateGuest(prefs);
    if (prefs.friendOnlineNotifications && authToken) {
      const result = await enablePushNotifications(authToken);
      if (!result.ok) { setNotificationMessage(result.error); return; }
    }
    router.back();
  };
  return <AppScreen title="Settings" eyebrow="TABLE PREFERENCES" back>
    <View style={[styles.panel, glassPanel]}><Text style={styles.section}>APPEARANCE</Text><Text style={styles.title}>Table theme</Text><View style={styles.chips}>{["casino","emerald","royal","midnight","festival"].map((item) => <Chip key={item} label={item} active={prefs.tableTheme === item} onPress={() => patch({ tableTheme: item })} />)}</View><Text style={styles.title}>Card style</Text><View style={styles.chips}>{["classic","midnight","royal","minimal"].map((item) => <Chip key={item} label={item} active={prefs.cardBack === item} onPress={() => patch({ cardBack: item })} />)}</View></View>
    <View style={[styles.panel, glassPanel]}><Text style={styles.section}>AUDIO & FEEDBACK</Text><Toggle label="Master sound" value={prefs.soundEnabled} onChange={(value) => patch({ soundEnabled: value })} /><VolumeControl label="Master volume" value={prefs.masterVolume} onChange={(value) => patch({ masterVolume: value })} /><Toggle label="Dynamic music" value={prefs.musicEnabled} onChange={(value) => patch({ musicEnabled: value })} /><VolumeControl label="Music volume" value={prefs.musicVolume} onChange={(value) => patch({ musicVolume: value })} /><Toggle label="Gameplay sounds" value={prefs.gameplaySoundsEnabled} onChange={(value) => patch({ gameplaySoundsEnabled: value })} /><VolumeControl label="Gameplay volume" value={prefs.gameplaySoundsVolume} onChange={(value) => patch({ gameplaySoundsVolume: value })} /><Toggle label="UI sounds" value={prefs.uiSoundsEnabled} onChange={(value) => patch({ uiSoundsEnabled: value })} /><Toggle label="Voice chat" value={prefs.voiceEnabled} onChange={(value) => patch({ voiceEnabled: value })} /><VolumeControl label="Voice volume" value={prefs.voiceVolume} onChange={(value) => patch({ voiceVolume: value })} /><Toggle label="Vibration" value={prefs.vibrationEnabled} onChange={(value) => patch({ vibrationEnabled: value })} /></View>
    <View style={[styles.panel, glassPanel]}><Text style={styles.section}>ACCESSIBILITY & PRIVACY</Text><Toggle label="Reduced motion" value={prefs.reducedMotion} onChange={(value) => patch({ reducedMotion: value })} /><Toggle label="High contrast cards" value={prefs.highContrast} onChange={(value) => patch({ highContrast: value })} /><Toggle label="Friend online notifications" value={prefs.friendOnlineNotifications} onChange={(value) => patch({ friendOnlineNotifications: value })} /><Toggle label="Share username in results" value={prefs.shareUsernameInResults} onChange={(value) => patch({ shareUsernameInResults: value })} /><Toggle label="Share avatar in results" value={prefs.shareAvatarInResults} onChange={(value) => patch({ shareAvatarInResults: value })} /></View>
    {notificationMessage && <View style={[styles.notice, glassPanel]}><Text style={styles.noticeText}>{notificationMessage}</Text></View>}
    <View style={styles.footerActions}><Pressable disabled={loading} onPress={() => void save()} style={styles.save}><Text style={styles.saveText}>{loading ? "SAVING..." : "SAVE SETTINGS"}</Text></Pressable><Pressable onPress={() => router.back()} style={styles.close}><Text style={styles.closeText}>CLOSE</Text></Pressable></View>
  </AppScreen>;
}
function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) { return <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}><Text style={[styles.chipText, active && styles.chipTextActive]}>{label.toUpperCase()}</Text></Pressable>; }
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) { return <View style={styles.toggle}><Text style={styles.toggleLabel}>{label}</Text><Switch value={value} onValueChange={onChange} trackColor={{ true: colors.emerald }} /></View>; }
function VolumeControl({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) { const change = (amount: number) => onChange(Math.max(0, Math.min(1, Math.round((value + amount) * 10) / 10))); return <View style={styles.volume}><Text style={styles.toggleLabel}>{label}</Text><View style={styles.volumeButtons}><Pressable accessibilityLabel={`Lower ${label}`} onPress={() => change(-0.1)} style={styles.volumeButton}><Text style={styles.volumeSymbol}>−</Text></Pressable><Text style={styles.volumeValue}>{Math.round(value * 100)}%</Text><Pressable accessibilityLabel={`Raise ${label}`} onPress={() => change(0.1)} style={styles.volumeButton}><Text style={styles.volumeSymbol}>+</Text></Pressable></View></View>; }
const styles = StyleSheet.create({
  panel: { borderRadius: 20, padding: 18, gap: 13 }, section: { ...type.label, color: colors.gold, fontSize: 9 }, title: { color: colors.ivory, fontSize: 14, fontWeight: "900" }, chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, chip: { height: 42, borderRadius: 21, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.whiteLine, backgroundColor: "rgba(255,255,255,0.05)", alignItems: "center", justifyContent: "center" }, chipActive: { borderColor: colors.emerald, backgroundColor: "rgba(56,226,159,0.14)" }, chipText: { color: colors.ivoryMuted, fontSize: 9, fontWeight: "900" }, chipTextActive: { color: colors.emeraldSoft }, toggle: { minHeight: 48, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, toggleLabel: { color: colors.ivory, fontSize: 13, fontWeight: "700" }, volume: { minHeight: 48, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, volumeButtons: { flexDirection: "row", alignItems: "center", gap: 8 }, volumeButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.07)", borderWidth: 1, borderColor: colors.whiteLine, alignItems: "center", justifyContent: "center" }, volumeSymbol: { color: colors.ivory, fontSize: 20, fontWeight: "800" }, volumeValue: { width: 48, color: colors.emerald, textAlign: "center", fontSize: 11, fontWeight: "900" }, footerActions: { flexDirection: "row", gap: 10 }, save: { flex: 1, height: 58, borderRadius: 18, backgroundColor: colors.emerald, alignItems: "center", justifyContent: "center" }, saveText: { color: colors.ink, fontSize: 14, fontWeight: "900", letterSpacing: 1 }, close: { width: 120, height: 58, borderRadius: 18, borderWidth: 1, borderColor: colors.whiteLine, backgroundColor: "rgba(255,255,255,0.05)", alignItems: "center", justifyContent: "center" }, closeText: { color: colors.ivory, fontSize: 12, fontWeight: "900" },
  notice: { borderRadius: 16, padding: 14 },
  noticeText: { color: colors.goldBright, fontSize: 11, fontWeight: "700" }
});
