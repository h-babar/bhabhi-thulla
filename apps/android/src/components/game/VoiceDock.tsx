import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius } from "@/theme/tokens";

interface VoiceDockProps {
  status: string;
  enabled: boolean;
  onVoice: () => void;
  onMuteAll: () => void;
  onChat: () => void;
  onSettings: () => void;
}

export function VoiceDock({ status, enabled, onVoice, onMuteAll, onChat, onSettings }: VoiceDockProps) {
  return (
    <View style={styles.root}>
      {enabled && <DockButton icon={status === "muted" ? "microphone-off" : "microphone"} label="VOICE" active={status === "connected"} onPress={onVoice} />}
      {enabled && <DockButton icon="volume-mute" label="MUTE ALL" onPress={onMuteAll} />}
      <DockButton icon="message-text-outline" label="CHAT" onPress={onChat} />
      <DockButton icon="cog-outline" label="SETTINGS" onPress={onSettings} />
    </View>
  );
}

function DockButton({ icon, label, active = false, onPress }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; active?: boolean; onPress: () => void }) {
  return <Pressable accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.button, active && styles.active, pressed && styles.pressed]}><MaterialCommunityIcons name={icon} size={21} color={active ? colors.emerald : colors.ivory} /><Text style={[styles.label, active && styles.labelActive]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 74, right: 12, bottom: 16, height: 70, borderRadius: radius.lg, paddingHorizontal: 7, flexDirection: "row", alignItems: "center", backgroundColor: "rgba(2,8,7,0.92)", borderWidth: 1, borderColor: "rgba(232,196,90,0.22)" },
  button: { width: 68, height: 56, borderRightWidth: 1, borderRightColor: "rgba(255,255,255,0.07)", alignItems: "center", justifyContent: "center", gap: 4 },
  active: { backgroundColor: "rgba(56,226,159,0.07)" },
  label: { color: colors.ivoryMuted, fontSize: 7, fontWeight: "900" },
  labelActive: { color: colors.emerald },
  pressed: { opacity: 0.72 }
});
