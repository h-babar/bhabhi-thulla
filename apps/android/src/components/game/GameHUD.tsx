import {Phrase} from "@/store/language";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { ArenaControl, ArenaPlate } from "@/components/game/ArenaControl";
import { useSceneControls } from "@/components/game/SceneControls";
import type { TablePhase } from "@/game/tableMotion";
import { colors, touchTarget } from "@/theme/tokens";

interface GameHUDProps {
  roomCode: string;
  onStake?:()=>void;
  tableLabel?: string;
  tableName?: string;
  round: number;
  rounds: number;
  trickCount: number;
  playerCount: number;
  turnDeadline?: number;
  turnStartedAt?: number;
  turnSeconds: number;
  activeName: string;
  isYourTurn: boolean;
  reducedMotion?: boolean;
  turnKey?: string;
  tablePhase?: TablePhase;
  compact: boolean;
  profileName: string;
  profileUrl?: string;
  profileAvatarId?: string;
  voiceEnabled: boolean;
  voiceActive: boolean;
  voiceMuted: boolean;
  speakerMuted: boolean;
  onSpeaker: () => void;
  chatUnread?: boolean;
  signal?:number;
  onMenu: () => void;
  onRules: () => void;
  onShare: () => void;
  onChat: () => void;
  onTalk?:(talk:boolean)=>void;
  onVoice: () => void;
  onProfile: () => void;
}

function TurnTimer({ deadline, startedAt, turnSeconds, compact, phase, highlighted = false }: { deadline?: number; startedAt?: number; turnSeconds: number; compact: boolean; phase?: TablePhase; highlighted?: boolean }) {
  const scene = useSceneControls();
  const [seconds, setSeconds] = useState(turnSeconds);

  useEffect(() => {
    const update = () => setSeconds(phase || (startedAt ?? 0) > Date.now() ? turnSeconds : deadline ? Math.min(turnSeconds, Math.max(0, Math.ceil((deadline - Date.now()) / 1_000))) : turnSeconds);
    update();
    if (phase) return;
    const timer = setInterval(update, 500);
    return () => clearInterval(timer);
  }, [deadline, phase, startedAt, turnSeconds]);

  const urgent = seconds <= 5;
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: turnSeconds, now: seconds }} accessibilityLabel={phase ? `${phase} table` : `${seconds} seconds left`} style={[styles.timer, compact && styles.timerCompact, highlighted && styles.timerHighlighted, !phase && urgent && styles.timerUrgent, phase && styles.timerPhase, scene && { backgroundColor: scene.base[2], borderColor: urgent ? colors.danger : scene.border }]}>
      <View pointerEvents="none" style={styles.timerInset} />
      {phase
        ? <MaterialCommunityIcons name={phase === "dealing" ? "cards-playing-outline" : phase === "reviewing" ? "eye-outline" : phase === "celebrating" ? "trophy-outline" : "broom"} size={compact ? 17 : 21} color={scene?.accent ?? colors.goldBright} />
        : <Text style={[styles.timerText, compact && styles.timerTextCompact, highlighted && styles.timerTextHighlighted, scene && { color: scene.foreground }, urgent && styles.timerTextUrgent]}>{seconds}</Text>}
    </View>
  );
}

export function GameHUD(props: GameHUDProps) {
  const scene = useSceneControls();
  const insets=useSafeAreaInsets();
  const width=useWindowDimensions().width-insets.left-insets.right;
  const compact=props.compact || width<1200;
  const tight=compact && width<650 && props.voiceEnabled;
  const yourTurn = props.isYourTurn && !props.tablePhase;
  const systemReducedMotion = useReducedMotion();
  const reduceMotion = props.reducedMotion || systemReducedMotion;
  const attention = useRef(new Animated.Value(0)).current;
  const previousTurn = useRef(false);
  const previousTurnKey = useRef<string | undefined>(undefined);
  useEffect(() => {
    const arrived = yourTurn && (!previousTurn.current || props.turnKey !== previousTurnKey.current);
    previousTurn.current = yourTurn;
    previousTurnKey.current = props.turnKey;
    attention.stopAnimation();
    attention.setValue(0);
    if (!arrived || reduceMotion) return;
    const animation = Animated.sequence([
      Animated.timing(attention, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(attention, { toValue: 0, duration: 240, useNativeDriver: true }),
      Animated.timing(attention, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(attention, { toValue: 0, duration: 320, useNativeDriver: true })
    ]);
    animation.start();
    return () => { animation.stop(); attention.setValue(0); };
  }, [attention, props.turnKey, reduceMotion, yourTurn]);
  return (
    <View pointerEvents="box-none" style={[styles.root, compact && styles.rootCompact,{marginLeft:insets.left,marginRight:insets.right}]}>
      <View style={styles.leftGroup}>
        <View><HudIcon accessibilityLabel="Open game menu" icon="menu" compact={compact} onPress={props.onMenu} />{props.signal!==undefined && <View pointerEvents="none" style={{position:"absolute",bottom:-3,right:-3,backgroundColor:"#081f2e",padding:2,borderRadius:10}}><MaterialCommunityIcons accessibilityLabel={props.signal<0?"Connection interrupted":props.signal+" milliseconds"} name={props.signal<0?"wifi-off":props.signal<180?"wifi-strength-4":props.signal<400?"wifi-strength-3":"wifi-strength-1"} color={props.signal<0||props.signal>=400?"#ff967a":props.signal>=180?"#ffda83":"#83e5c4"} size={14}/></View>}</View>
        {(!tight || width>=530) && <View style={[styles.roomPanel, compact && styles.roomPanelCompact, scene && { backgroundColor: scene.base[2], borderLeftColor: scene.accent, borderBottomColor: scene.border }]}>
          <Pressable disabled={!props.onStake} onPress={props.onStake}>
            <Text style={[styles.label, scene && { color: scene.muted }]}>{props.tableLabel ?? (props.roomCode === "OFFLINE" ? "OFFLINE TABLE" : "TABLE CODE")}</Text>
            <Text numberOfLines={1} style={[styles.roomCode, compact && styles.roomCodeCompact, { maxWidth: compact ? 102 : 122, color: scene?.accent ?? "#F6DDA7" }]}>{props.tableName ?? props.roomCode}</Text>
            {compact && <Text numberOfLines={1} style={[styles.compactMetadata, scene && { color: scene.muted }]}>{props.playerCount} PLAYERS · R{props.round}/{props.rounds}</Text>}
          </Pressable>
        </View>}
        {!compact && (
          <>
            <Metric label="ROUND" value={`${props.round} / ${props.rounds}`} />
            <Metric label={`${props.playerCount} PLAYERS`} value={`Trick ${props.trickCount} / ${props.playerCount}`} />
          </>
        )}
      </View>

      <Animated.View style={[styles.turnPanel, compact && styles.turnPanelCompact,tight && {width:148}, yourTurn && styles.turnPanelActive, scene && { borderColor: yourTurn ? scene.accent : scene.border, borderTopLeftRadius: scene.radius, borderBottomRightRadius: scene.radius }, { transform: [{ translateX: tight ? (width<530?-116:-85) : compact ? -97 : -130 }, { scale: attention.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) }] }]}>
        <LinearGradient pointerEvents="none" colors={scene ? yourTurn ? scene.primary : scene.base : yourTurn ? ["#FFF0C2", "#DCB66B", "#AE7936"] : ["#2E4E5E", "#122A3C", "#081522"]} locations={[0, 0.43, 1]} style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={[styles.turnInnerFrame, yourTurn && { borderColor: "rgba(255,246,215,0.5)" }]} />
        <View pointerEvents="none" style={[styles.turnTopLight, yourTurn && { backgroundColor: "#FFF8DC" }, scene && { backgroundColor: scene.accent }]} />
        <View pointerEvents="none" style={[styles.turnAccent, yourTurn && styles.turnAccentActive, scene && { backgroundColor: scene.accent }]} />
        <TurnTimer compact={compact} deadline={props.turnDeadline} startedAt={props.turnStartedAt} turnSeconds={props.turnSeconds} phase={props.tablePhase} highlighted={yourTurn} />
        <View style={styles.turnCopy}>
          {yourTurn ? <>
            <Text accessibilityLiveRegion="polite" style={[styles.yourTurnTitle, compact && styles.yourTurnTitleCompact, scene && { color: scene.primaryInk }]}><Phrase label={"YOUR TURN"}/></Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.yourTurnHint, compact && styles.yourTurnHintCompact, scene && { color: scene.primaryInk }]}><Phrase label={"Choose a card to play"}/></Text>
          </> : <>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, scene && { color: scene.muted }]}>{props.tablePhase ? "AT THE TABLE" : "CURRENT TURN"}</Text>
          <Text numberOfLines={1} style={[styles.turnName, compact && styles.turnNameCompact, scene && { color: scene.foreground }]}>
            {props.tablePhase === "dealing"
              ? "New hand"
              : props.tablePhase === "reviewing"
                ? "Review the trick"
                : props.tablePhase === "celebrating"
                  ? "Player escaped!"
                  : props.tablePhase === "clearing"
                    ? "Next trick"
                    : `${props.activeName}'s turn`}
          </Text>
          </>}
        </View>
      </Animated.View>

      <View style={[styles.rightGroup,tight && {gap:0}]}>
        {props.voiceEnabled && <HudIcon accessibilityLabel={props.speakerMuted ? "Restore other players’ voices" : "Mute other players"} icon={props.speakerMuted ? "volume-off" : "volume-high"} compact={compact} active={props.speakerMuted} onPress={props.onSpeaker}/>}
        {props.voiceEnabled && (
          <HudIcon
            onHold={props.onTalk} accessibilityLabel={props.onTalk?"Hold to talk":props.voiceMuted ? "Unmute microphone" : "Voice chat"}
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
        <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={props.onProfile} style={({ pressed }) => [styles.profile, compact && styles.profileCompact, pressed && styles.pressed]}>
          <ArenaPlate tone="gold" style={StyleSheet.absoluteFill} />
          <PlayerAvatar name={props.profileName} url={props.profileUrl} avatarId={props.profileAvatarId} size={compact ? 31 : 38} online />
          {!compact && <MaterialCommunityIcons name="chevron-down" size={17} color={colors.ivoryMuted} />}
        </Pressable>
      </View>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  const scene = useSceneControls();
  return <View style={[styles.metric, scene && { backgroundColor: scene.base[2], borderColor: scene.border }]}><View pointerEvents="none" style={styles.metricEdge} /><Text style={[styles.label, scene && { color: scene.muted }]}>{label}</Text><Text style={[styles.metricValue, scene && { color: scene.foreground }]}>{value}</Text></View>;
}

function HudButton({ icon, label, onPress }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; onPress: () => void }) {
  return (
    <ArenaControl label={label} icon={icon} onPress={onPress} style={styles.hudButton} />
  );
}

function HudIcon({ onHold, accessibilityLabel, icon, compact, active = false, onPress }: { onHold?:(talk:boolean)=>void; accessibilityLabel: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; compact: boolean; active?: boolean; onPress: () => void }) {
  return (
    <ArenaControl onHold={onHold} accessibilityLabel={accessibilityLabel} icon={icon} compact active={active} onPress={onPress} style={[styles.icon, compact && styles.iconCompact]} />
  );
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 90, left: 16, right: 16, top: 10, height: 64, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  rootCompact: { left: 8, right: 8, top: 2, height: 48 },
  leftGroup: { flexDirection: "row", alignItems: "center" },
  rightGroup: { flexDirection: "row", alignItems: "center", gap: 4 },
  icon: { width: touchTarget, height: touchTarget, marginRight: 6 },
  iconCompact: { width: 44, height: 44, marginRight: 3 },
  roomPanel: { height: 50, minWidth: 132, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "rgba(5,15,25,0.88)", borderLeftWidth: 2, borderLeftColor: "#B78D4E", borderBottomWidth: 1, borderBottomColor: "rgba(209,171,106,0.22)", borderTopRightRadius: 14, borderBottomRightRadius: 3 },
  roomPanelCompact: { minWidth: 102, height: 40, paddingHorizontal: 9, marginRight: 0 },
  roomCode: { color: "#F6DDA7", fontSize: 20, fontWeight: "800", letterSpacing: 1.4 },
  roomCodeCompact: { fontSize: 14, lineHeight: 17, letterSpacing: 0.9 },
  compactMetadata: { color: "#92ACBD", fontSize: 8, lineHeight: 10, fontWeight: "700", letterSpacing: 0.35, fontVariant: ["tabular-nums"] },
  metric: { height: 40, minWidth: 64, paddingHorizontal: 12, justifyContent: "center", backgroundColor: "rgba(5,15,25,0.62)", borderBottomWidth: 1, borderColor: "rgba(146,181,200,0.14)" },
  metricEdge: { position: "absolute", top: 8, bottom: 8, left: 0, width: 1, backgroundColor: "rgba(157,213,221,0.24)" },
  metricValue: { color: "#EAF2F7", fontSize: 15, fontWeight: "700", marginTop: 2, fontVariant: ["tabular-nums"] },
  label: { color: "#91ACBE", fontSize: 9, lineHeight: 12, fontWeight: "700", letterSpacing: 1 },
  turnPanel: { position: "absolute", left: "50%", transform: [{ translateX: -130 }], width: 260, height: 56, borderTopLeftRadius: 4, borderTopRightRadius: 17, borderBottomRightRadius: 4, borderBottomLeftRadius: 17, paddingHorizontal: 8, flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "#07121F", borderWidth: 1, borderBottomWidth: 3, borderColor: "#6C99A7", overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.55, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  turnPanelActive: { backgroundColor: "#E7BD72", borderColor: "#FFE3AB", shadowColor: "#E8B965", shadowOpacity: 0.28, shadowRadius: 12, shadowOffset: { width: 0, height: 2 }, elevation: 8 },
  turnPanelCompact: { width: 194, height: 44, transform: [{ translateX: -97 }], gap: 8, paddingHorizontal: 6 },
  turnInnerFrame: { ...StyleSheet.absoluteFill, margin: 3, borderWidth: 1, borderColor: "rgba(135,202,218,0.18)", borderTopRightRadius: 12, borderBottomLeftRadius: 12 },
  turnTopLight: { position: "absolute", top: 1, left: 20, right: 20, height: 1, backgroundColor: "#7FB5C5", opacity: 0.75 },
  turnAccent: { position: "absolute", top: 0, bottom: 0, left: 0, width: 3, backgroundColor: "#72C1C8" },
  turnAccentActive: { backgroundColor: "#FFF3CF" },
  timer: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: "#79B9C9", backgroundColor: "#071724", alignItems: "center", justifyContent: "center" },
  timerInset: { position: "absolute", top: 2, bottom: 2, left: 2, right: 2, borderRadius: 20, borderWidth: 1, borderColor: "rgba(191,219,228,0.2)" },
  timerCompact: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5 },
  timerHighlighted: { backgroundColor: "#102A37", borderColor: "#FFE8B3" },
  timerUrgent: { borderColor: colors.danger },
  timerPhase: { borderColor: "rgba(146,181,200,0.35)", backgroundColor: "rgba(102,157,183,0.08)" },
  timerText: { color: colors.ivory, fontSize: 20, fontWeight: "800", fontVariant: ["tabular-nums"] },
  timerTextCompact: { fontSize: 16 },
  timerTextHighlighted: { color: "#FFF0C9" },
  timerTextUrgent: { color: colors.danger },
  turnCopy: { flex: 1 },
  yourTurnTitle: { color: "#102434", fontSize: 22, lineHeight: 25, fontWeight: "900", letterSpacing: 1 },
  yourTurnTitleCompact: { fontSize: 17, lineHeight: 20, letterSpacing: 0.7 },
  yourTurnHint: { color: "#3E4B4C", fontSize: 11, lineHeight: 14, fontWeight: "700" },
  yourTurnHintCompact: { fontSize: 9, lineHeight: 11 },
  turnName: { color: "#EAF2F7", fontSize: 15, lineHeight: 20, fontWeight: "700" },
  turnNameCompact: { fontSize: 12, lineHeight: 16 },
  hudButton: { height: 48, minWidth: 78 },
  profile: { height: 48, minWidth: 62, borderTopLeftRadius: 4, borderTopRightRadius: 12, borderBottomRightRadius: 4, borderBottomLeftRadius: 12, paddingHorizontal: 5, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4, backgroundColor: "#030A11", paddingBottom: 2, elevation: 5 },
  profileCompact: { width: 44, minWidth: 44, height: 44, paddingHorizontal: 4 },
  unread: { position: "absolute", right: 5, top: 2, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.emerald, borderWidth: 1, borderColor: colors.ink },
  pressed: { opacity: 0.78, transform: [{ scale: 0.97 }] }
});
