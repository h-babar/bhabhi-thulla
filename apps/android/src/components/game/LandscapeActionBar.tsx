import {useT} from "@/store/language";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/tokens";
import { ArenaControl } from "@/components/game/ArenaControl";
import { useSceneControls } from "@/components/game/SceneControls";

interface LandscapeActionBarProps {
  compact: boolean;
  isYourTurn: boolean;
  canPlay: boolean;
  autoPlayActive: boolean;
  playTaps: 1 | 2;
  onPlay: () => void;
  onAutoPlay: () => void;
  onHint: () => void;
  onTakeControl: () => void;
  onMore: () => void;
}

export function LandscapeActionBar(props: LandscapeActionBarProps) {
  const t=useT();
  const scene = useSceneControls();
  const primaryEnabled = props.autoPlayActive || props.canPlay;
  const playColors: [string, string, string] = scene ? (props.autoPlayActive || props.isYourTurn ? scene.primary : scene.base) : props.autoPlayActive
    ? ["#FFF1C7", "#D9AE61", "#9D6D30"]
    : props.isYourTurn
      ? ["#FFF1C7", "#D9AE61", "#9D6D30"]
      : ["#3B5260", "#172B3B", "#091521"];
  const primaryColor = scene ? props.autoPlayActive || props.isYourTurn ? scene.primaryInk : scene.foreground : props.autoPlayActive || props.isYourTurn ? "#142535" : "#A8BECE";
  return (
    <View style={[styles.root, props.compact && styles.rootCompact]}>
      {!props.compact && <Text style={[styles.turnState, props.isYourTurn && styles.turnStateActive, scene && { color: props.isYourTurn ? scene.accent : scene.muted, backgroundColor: scene.base[2], paddingHorizontal: 8, borderRadius: 4 }]}>{props.autoPlayActive ? "Auto play is on · take control at any time" : props.isYourTurn ? (props.playTaps === 1 ? "Tap a card to play" : "Tap a card twice to play") : "Waiting for your turn"}</Text>}
      <View style={styles.row}>
        <View pointerEvents="none" style={[styles.dockRail, scene && { backgroundColor: scene.base[2], borderColor: scene.border, borderRadius: scene.radius }]} />
        {(props.autoPlayActive || props.playTaps === 2 || props.canPlay) && <Pressable accessibilityRole="button" accessibilityLabel={props.autoPlayActive ? t("Take control") : "Play selected card"} accessibilityState={{ disabled: !primaryEnabled }} disabled={!primaryEnabled} onPress={props.autoPlayActive ? props.onTakeControl : props.onPlay} style={({ pressed }) => [styles.play, props.compact && styles.playCompact, props.compact && props.autoPlayActive && styles.takeControlCompact, props.isYourTurn && styles.playYourTurn, scene && { borderColor: scene.accent, borderTopLeftRadius: scene.radius, borderBottomRightRadius: scene.radius, shadowColor: scene.accent }, !primaryEnabled && (props.isYourTurn ? styles.awaitingSelection : styles.disabled), pressed && styles.pressed]}>
          <LinearGradient colors={playColors} locations={[0, 0.45, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.15, y: 1 }} style={styles.playGradient}>
            <View pointerEvents="none" style={styles.playInnerFrame} />
            <View pointerEvents="none" style={styles.playHighlight} />
            <View style={[styles.primaryEmblem, props.compact && styles.primaryEmblemCompact]}><MaterialCommunityIcons name={props.autoPlayActive ? "account-reactivate-outline" : "cards-playing-spade-multiple"} size={props.compact ? 19 : 23} color={primaryColor} /></View>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[styles.playText, props.compact && styles.playTextCompact, { color: primaryColor }]}>{props.autoPlayActive ? "Take control" : "PLAY CARD"}</Text>
            <View pointerEvents="none" style={styles.primaryFlutes}><View style={[styles.flute, { backgroundColor: primaryColor }]} /><View style={[styles.flute, { backgroundColor: primaryColor }]} /></View>
            {!props.compact && <MaterialCommunityIcons name="chevron-right" size={21} color={primaryColor} />}
          </LinearGradient>
        </Pressable>}
        {!props.compact && <Action label="AUTO PLAY" icon="robot-outline" disabled={props.autoPlayActive} onPress={props.onAutoPlay} />}
        {!props.compact && <Action label="HINT" icon="lightbulb-on-outline" onPress={props.onHint} />}
        {props.compact && <Action label="MORE" icon="dots-horizontal" compact onPress={props.onMore} />}
      </View>
    </View>
  );
}

function Action({ label, icon, compact = false, disabled = false, onPress }: { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; compact?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <ArenaControl label={label} icon={icon} compact={compact} disabled={disabled} onPress={onPress} style={!compact && styles.action} />
  );
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 72, alignSelf: "center", bottom: 16, alignItems: "center" },
  rootCompact: { right: 7, bottom: 5, alignSelf: "auto" },
  turnState: { color: "#9BB2C3", fontSize: 12, fontWeight: "600", marginBottom: 8 },
  turnStateActive: { color: "#F1D29B" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  dockRail: { ...StyleSheet.absoluteFill, left: -6, right: -6, top: 5, bottom: -4, backgroundColor: "rgba(2,9,16,0.85)", borderWidth: 1, borderColor: "rgba(127,168,187,0.26)", borderTopLeftRadius: 3, borderTopRightRadius: 15, borderBottomLeftRadius: 15, borderBottomRightRadius: 3 },
  action: { minWidth: 90 },
  play: { width: 232, height: 56, borderTopLeftRadius: 4, borderTopRightRadius: 17, borderBottomLeftRadius: 17, borderBottomRightRadius: 4, overflow: "hidden", borderWidth: 1, borderBottomWidth: 4, borderColor: "#855B2B", shadowColor: "#000", shadowOpacity: 0.45, shadowOffset: { width: 0, height: 5 }, shadowRadius: 9, elevation: 7 },
  playYourTurn: { borderColor: "#FFE8B8", shadowColor: "#E5AC59", shadowOpacity: 0.32, shadowRadius: 12 },
  playCompact: { width: 136, height: 46 },
  takeControlCompact: { width: 160 },
  playGradient: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 10 },
  playInnerFrame: { ...StyleSheet.absoluteFill, margin: 3, borderWidth: 1, borderColor: "rgba(255,244,209,0.43)", borderTopRightRadius: 12, borderBottomLeftRadius: 12 },
  playHighlight: { position: "absolute", top: 1, left: 10, right: 20, height: 1, backgroundColor: "#FFF7DC" },
  primaryEmblem: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: "rgba(14,31,41,0.2)", backgroundColor: "rgba(255,250,220,0.18)", alignItems: "center", justifyContent: "center" },
  primaryEmblemCompact: { width: 27, height: 27, borderRadius: 14 },
  primaryFlutes: { position: "absolute", right: 6, bottom: 5, flexDirection: "row", gap: 2, opacity: 0.4 },
  flute: { width: 2, height: 7, transform: [{ skewX: "-22deg" }] },
  playText: { flexShrink: 1, color: colors.ivory, fontSize: 18, fontWeight: "900", letterSpacing: 1.2 },
  playTextCompact: { fontSize: 12, letterSpacing: 0.7 },
  disabled: { opacity: 0.6, shadowOpacity: 0 },
  awaitingSelection: { opacity: 1 },
  pressed: { transform: [{ translateY: 2 }, { scale: 0.975 }], shadowOpacity: 0.15 }
});
