import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius } from "@/theme/tokens";

interface LandscapeActionBarProps {
  compact: boolean;
  isYourTurn: boolean;
  canPlay: boolean;
  autoPlayActive: boolean;
  onSort: () => void;
  onGroup: () => void;
  onPlay: () => void;
  onAutoPlay: () => void;
  onHint: () => void;
  onTakeControl: () => void;
  onMore: () => void;
}

export function LandscapeActionBar(props: LandscapeActionBarProps) {
  const primaryEnabled = props.autoPlayActive || props.canPlay;
  const playColors: [string, string] = props.autoPlayActive
    ? ["#e4bd42", "#80610b"]
    : props.isYourTurn
      ? ["#35eaa3", "#079456"]
      : ["#243029", "#141a17"];
  return (
    <View style={[styles.root, props.compact && styles.rootCompact]}>
      <Text style={[styles.turnState, props.isYourTurn && styles.turnStateActive]}>{props.isYourTurn ? "YOUR TURN · SELECT A CARD" : "WAITING FOR YOUR TURN"}</Text>
      <View style={styles.row}>
        <Action label="SORT" icon="sort-variant" compact={props.compact} onPress={props.onSort} />
        {!props.compact && <Action label="GROUP" icon="cards-outline" onPress={props.onGroup} />}
        <Pressable accessibilityLabel={props.autoPlayActive ? "Take control" : "Play selected card"} accessibilityState={{ disabled: !primaryEnabled }} disabled={!primaryEnabled} onPress={props.autoPlayActive ? props.onTakeControl : props.onPlay} style={({ pressed }) => [styles.play, props.compact && styles.playCompact, props.isYourTurn && styles.playYourTurn, !primaryEnabled && (props.isYourTurn ? styles.awaitingSelection : styles.disabled), pressed && styles.pressed]}>
          <LinearGradient colors={playColors} style={styles.playGradient}>
            <MaterialCommunityIcons name={props.autoPlayActive ? "account-reactivate-outline" : "cards-playing-spade-multiple"} size={props.compact ? 19 : 23} color={colors.ivory} />
            <Text style={[styles.playText, props.compact && styles.playTextCompact]}>{props.autoPlayActive ? "TAKE CONTROL" : "PLAY CARD"}</Text>
          </LinearGradient>
        </Pressable>
        {!props.compact && <Action label="AUTO PLAY" icon="robot-outline" disabled={props.autoPlayActive} onPress={props.onAutoPlay} />}
        {!props.compact && <Action label="HINT" icon="lightbulb-on-outline" onPress={props.onHint} />}
        {props.compact && <Action label="MORE" icon="dots-horizontal" compact onPress={props.onMore} />}
      </View>
    </View>
  );
}

function Action({ label, icon, compact = false, disabled = false, onPress }: { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; compact?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.action, compact && styles.actionCompact, disabled && styles.disabled, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={icon} size={compact ? 18 : 20} color={colors.ivory} />
      {!compact && <Text style={styles.actionText}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 72, alignSelf: "center", bottom: 16, alignItems: "center" },
  rootCompact: { bottom: 3 },
  turnState: { color: colors.ivoryMuted, fontSize: 9, fontWeight: "900", letterSpacing: 1.15, marginBottom: 5 },
  turnStateActive: { color: colors.emerald },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  action: { minWidth: 102, height: 52, borderRadius: 18, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "rgba(4,10,8,0.94)", borderWidth: 1, borderColor: "rgba(232,196,90,0.2)" },
  actionCompact: { minWidth: 48, width: 48, height: 44, borderRadius: 16, paddingHorizontal: 0 },
  actionText: { color: colors.ivory, fontSize: 10, fontWeight: "900" },
  play: { width: 260, height: 66, borderRadius: 22, overflow: "hidden", borderWidth: 2, borderColor: colors.emerald, shadowColor: colors.emerald, shadowOpacity: 0.52, shadowRadius: 14, elevation: 12 },
  playYourTurn: { borderColor: colors.goldBright, shadowColor: colors.goldBright, shadowOpacity: 0.92, shadowRadius: 22, elevation: 18 },
  playCompact: { width: 145, height: 46, borderRadius: 17 },
  playGradient: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 },
  playText: { color: colors.ivory, fontSize: 17, fontWeight: "900", letterSpacing: 0.6 },
  playTextCompact: { fontSize: 12 },
  disabled: { opacity: 0.5, shadowOpacity: 0 },
  awaitingSelection: { opacity: 0.82 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.975 }] }
});
