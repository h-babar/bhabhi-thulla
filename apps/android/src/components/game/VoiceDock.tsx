import { useVoiceOptions } from "@/store/voiceOptions";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius } from "@/theme/tokens";
import { ArenaPlate } from "@/components/game/ArenaControl";
import { useSceneControls } from "@/components/game/SceneControls";

interface VoiceDockProps {
  status: string; speaking?:boolean; onTalk?:(talk:boolean)=>void;
  enabled: boolean;
  onVoice: () => void;
  onMuteAll: () => void;
  onChat: () => void;
  onSettings: () => void;
}

export function VoiceDock({ speaking,onTalk,status, enabled, onVoice, onMuteAll, onChat, onSettings }: VoiceDockProps) {
  const scene = useSceneControls();
  const muted=useVoiceOptions(s=>s.muteOthers);
  return (
    <View style={[styles.root, scene && { backgroundColor: scene.base[2], borderRadius: scene.radius + 5 }]}>
      <ArenaPlate style={StyleSheet.absoluteFill} />
      {enabled && <DockButton icon={status === "muted" ? "microphone-off" : "microphone"} label={onTalk?"HOLD":"VOICE"} onTalk={onTalk} active={speaking} onPress={onVoice} />}
      {enabled && <DockButton icon={muted?"volume-high":"volume-mute"} label={muted?"RESTORE":"MUTE ALL"} active={muted} onPress={onMuteAll} />}
      <DockButton icon="message-text-outline" label="CHAT" onPress={onChat} />
      <DockButton icon="cog-outline" label="SETTINGS" onPress={onSettings} />
    </View>
  );
}

function DockButton({ onTalk,icon, label, active = false, onPress }: { onTalk?:(talk:boolean)=>void; icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; active?: boolean; onPress: () => void }) {
  const scene = useSceneControls();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }} onPressIn={()=>onTalk?.(true)} onPressOut={()=>onTalk?.(false)} onPress={onTalk?undefined:onPress} style={({ pressed }) => [styles.button, scene && { backgroundColor: scene.base[2], borderRadius: scene.radius }, pressed && styles.pressed]}>
    <ArenaPlate tone={active ? "cyan" : "steel"} style={[styles.buttonFill, scene && active && { borderColor: scene.accent }]}>
      <MaterialCommunityIcons name={icon} size={21} color={scene ? active ? scene.accent : scene.foreground : active ? "#B5FFF1" : colors.ivory} />
      <Text style={[styles.label, active && styles.labelActive, scene && { color: active ? scene.accent : scene.muted }]}>{label}</Text>
    </ArenaPlate>
  </Pressable>;
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 74, right: 12, bottom: 16, height: 70, borderRadius: radius.lg, paddingHorizontal: 7, flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#040B13", shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 10, elevation: 8 },
  button: { width: 62, height: 56, paddingBottom: 3, backgroundColor: "#03080E", borderRadius: 10 },
  buttonFill: { flex: 1, alignItems: "center", justifyContent: "center", gap: 4 },
  label: { color: "#C1D8E0", fontSize: 8, fontWeight: "800", letterSpacing: 0.4 },
  labelActive: { color: colors.emerald },
  pressed: { transform: [{ translateY: 2 }, { scale: 0.97 }] }
});
