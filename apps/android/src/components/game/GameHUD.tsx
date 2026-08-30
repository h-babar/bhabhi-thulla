import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { colors, radius, touchTarget } from "@/theme/tokens";

interface GameHUDProps {
  roomCode: string;
  round: number;
  rounds: number;
  trickCount: number;
  playerCount: number;
  turnDeadline?: number;
  activeName: string;
  isYourTurn: boolean;
  compact: boolean;
  profileName: string;
  profileUrl?: string;
  profileAvatarId?: string;
  voiceEnabled: boolean;
  voiceActive: boolean;
  voiceMuted: boolean;
  chatUnread?: boolean;
  onMenu: () => void;
  onRules: () => void;
  onShare: () => void;
  onChat: () => void;
  onVoice: () => void;
  onProfile: () => void;
}

function TurnTimer({ deadline, compact }: { deadline?: number; compact: boolean }) {
  const [seconds, setSeconds] = useState(20);

  useEffect(() => {
    const update = () => setSeconds(deadline ? Math.max(0, Math.ceil((deadline - Date.now()) / 1_000)) : 20);
    update();
    const timer = setInterval(update, 500);
    return () => clearInterval(timer);
  }, [deadline]);

  const urgent = seconds <= 5;
  return (
    <View accessibilityLabel={`${seconds} seconds left`} style={[styles.timer, compact && styles.timerCompact, urgent && styles.timerUrgent]}>
      <Text style={[styles.timerText, compact && styles.timerTextCompact, urgent && styles.timerTextUrgent]}>{seconds}</Text>
    </View>
  );
}

export function GameHUD(props: GameHUDProps) {
  const { compact } = props;
  return (
    <View pointerEvents="box-none" style={[styles.root, compact && styles.rootCompact]}>
      <View style={styles.leftGroup}>
        <HudIcon accessibilityLabel="Open game menu" icon="menu" compact={compact} onPress={props.onMenu} />
        <View style={[styles.roomPanel, compact && styles.roomPanelCompact]}>
          <View>
            <Text style={styles.label}>ROOM CODE</Text>
            <Text style={[styles.roomCode, compact && styles.roomCodeCompact]}>{props.roomCode}</Text>
          </View>
          {!compact && <MaterialCommunityIcons name="content-copy" size={17} color={colors.ivoryMuted} />}
        </View>
        {!compact && (
          <>
            <Metric label="ROUND" value={`${props.round} / ${props.rounds}`} />
            <Metric label="TRICK" value={`${props.trickCount} / ${props.playerCount}`} />
          </>
        )}
      </View>

      <View style={[styles.turnPanel, compact && styles.turnPanelCompact]}>
        <TurnTimer compact={compact} deadline={props.turnDeadline} />
        <View style={styles.turnCopy}>
          <Text style={styles.label}>CURRENT TURN</Text>
          <Text numberOfLines={1} style={[styles.turnName, compact && styles.turnNameCompact]}>
            {props.isYourTurn ? "Your turn" : `${props.activeName}'s turn`}
          </Text>
        </View>
      </View>

      <View style={styles.rightGroup}>
        {props.voiceEnabled && (
          <HudIcon
            accessibilityLabel={props.voiceMuted ? "Unmute microphone" : "Voice chat"}
            icon={props.voiceMuted ? "microphone-off" : "microphone"}
            compact={compact}
            active={props.voiceActive}
            onPress={props.onVoice}
          />
        )}
        {!compact && <HudButton icon="book-open-variant" label="Rules" onPress={props.onRules} />}
        {!compact && <HudButton icon="share-variant-outline" label="Share" onPress={props.onShare} />}
        <View>
          <HudIcon accessibilityLabel="Open chat" icon="message-text-outline" compact={compact} onPress={props.onChat} />
          {props.chatUnread && <View style={styles.unread} />}
        </View>
        <Pressable accessibilityLabel="Open profile" onPress={props.onProfile} style={({ pressed }) => [styles.profile, compact && styles.profileCompact, pressed && styles.pressed]}>
          <PlayerAvatar name={props.profileName} url={props.profileUrl} avatarId={props.profileAvatarId} size={compact ? 31 : 38} online />
          {!compact && <MaterialCommunityIcons name="chevron-down" size={17} color={colors.ivoryMuted} />}
        </Pressable>
      </View>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <View style={styles.metric}><Text style={styles.label}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

function HudButton({ icon, label, onPress }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.hudButton, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={icon} size={20} color={colors.ivory} />
      <Text style={styles.hudButtonText}>{label}</Text>
    </Pressable>
  );
}

function HudIcon({ accessibilityLabel, icon, compact, active = false, onPress }: { accessibilityLabel: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; compact: boolean; active?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [styles.icon, compact && styles.iconCompact, active && styles.iconActive, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={icon} size={compact ? 20 : 23} color={active ? colors.emerald : colors.ivory} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 90, left: 12, right: 12, top: 10, height: 64, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  rootCompact: { left: 6, right: 6, top: 4, height: 50 },
  leftGroup: { flexDirection: "row", alignItems: "stretch" },
  rightGroup: { flexDirection: "row", alignItems: "center", gap: 7 },
  icon: { width: touchTarget, height: touchTarget, borderRadius: 24, marginRight: 7, backgroundColor: "rgba(2,7,6,0.92)", borderWidth: 1, borderColor: "rgba(232,196,90,0.28)", alignItems: "center", justifyContent: "center" },
  iconCompact: { width: 42, height: 42, borderRadius: 21, marginRight: 4 },
  iconActive: { borderColor: colors.emerald, backgroundColor: "rgba(56,226,159,0.12)", shadowColor: colors.emerald, shadowOpacity: 0.45, shadowRadius: 9 },
  roomPanel: { height: 54, minWidth: 168, borderTopLeftRadius: radius.lg, borderBottomLeftRadius: radius.lg, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "rgba(2,7,6,0.9)", borderWidth: 1, borderColor: "rgba(232,196,90,0.22)" },
  roomPanelCompact: { minWidth: 108, height: 44, borderRadius: 15, paddingHorizontal: 11, marginRight: 4 },
  roomCode: { color: colors.emerald, fontSize: 20, fontWeight: "900", letterSpacing: 1.3 },
  roomCodeCompact: { fontSize: 14 },
  metric: { height: 54, minWidth: 104, paddingHorizontal: 15, justifyContent: "center", backgroundColor: "rgba(2,7,6,0.9)", borderTopWidth: 1, borderRightWidth: 1, borderBottomWidth: 1, borderColor: "rgba(232,196,90,0.22)" },
  metricValue: { color: colors.ivory, fontSize: 17, fontWeight: "900", marginTop: 2 },
  label: { color: colors.goldBright, fontSize: 8, fontWeight: "900", letterSpacing: 1.35 },
  turnPanel: { position: "absolute", left: "50%", transform: [{ translateX: -137 }], width: 274, height: 58, borderRadius: 29, paddingHorizontal: 7, flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "rgba(2,8,7,0.94)", borderWidth: 1, borderColor: "rgba(232,196,90,0.34)", shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 14, elevation: 12 },
  turnPanelCompact: { width: 180, height: 44, borderRadius: 22, transform: [{ translateX: -90 }], gap: 7, paddingHorizontal: 5 },
  timer: { width: 46, height: 46, borderRadius: 23, borderWidth: 5, borderColor: colors.emerald, backgroundColor: "#050b18", alignItems: "center", justifyContent: "center" },
  timerCompact: { width: 35, height: 35, borderRadius: 18, borderWidth: 4 },
  timerUrgent: { borderColor: colors.gold },
  timerText: { color: colors.ivory, fontSize: 17, fontWeight: "900" },
  timerTextCompact: { fontSize: 12 },
  timerTextUrgent: { color: colors.goldBright },
  turnCopy: { flex: 1 },
  turnName: { color: colors.ivory, fontSize: 15, lineHeight: 19, fontWeight: "900" },
  turnNameCompact: { fontSize: 11, lineHeight: 14 },
  hudButton: { height: 48, borderRadius: 24, paddingHorizontal: 17, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(2,7,6,0.9)", borderWidth: 1, borderColor: "rgba(232,196,90,0.25)" },
  hudButtonText: { color: colors.ivory, fontSize: 12, fontWeight: "800" },
  profile: { height: 50, minWidth: 70, borderRadius: 25, paddingHorizontal: 5, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4, backgroundColor: "rgba(2,7,6,0.9)", borderWidth: 1, borderColor: "rgba(232,196,90,0.25)" },
  profileCompact: { width: 45, minWidth: 45, height: 45, borderRadius: 23, paddingHorizontal: 4 },
  unread: { position: "absolute", right: 5, top: 2, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.emerald, borderWidth: 1, borderColor: colors.ink },
  pressed: { opacity: 0.78, transform: [{ scale: 0.97 }] }
});
