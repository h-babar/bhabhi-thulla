import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ArenaControl, ArenaPlate } from "@/components/game/ArenaControl";
import { useSceneControls } from "@/components/game/SceneControls";

import { colors, radius } from "@/theme/tokens";

const WORDS = ["Well played!", "Nice move!", "Oops!"];
const EMOJIS = ["😂", "🔥", "👏", "😮", "👍"];

export function ReactionTray({ compact, onReact }: { compact: boolean; onReact: (reaction: string) => void }) {
  const scene = useSceneControls();
  const [open, setOpen] = useState(false);
  const send = (reaction: string) => {
    onReact(reaction);
    if (compact) setOpen(false);
  };
  useEffect(() => {
    if (!compact || !open) return;
    const timer = setTimeout(() => setOpen(false), 3_000);
    return () => clearTimeout(timer);
  }, [compact, open]);
  if (compact && !open) {
    return <ArenaControl accessibilityLabel="Open reactions" icon="emoticon-happy-outline" compact tone="gold" onPress={() => setOpen(true)} style={styles.compactButton} />;
  }
  return (
    <View style={[styles.root, compact && styles.rootCompact, scene && { backgroundColor: scene.base[2], borderRadius: scene.radius + 5, overflow: "hidden" }]}>
      <ArenaPlate style={StyleSheet.absoluteFill} />
      <Text style={[styles.caption, scene && { color: scene.accent }]}>TABLE REACTIONS</Text>
      <View style={styles.wordRow}>{WORDS.map((word) => <Reaction key={word} value={word} onReact={send} />)}</View>
      <View style={styles.emojiRow}>{EMOJIS.map((emoji) => <Reaction key={emoji} value={emoji} onReact={send} />)}{compact && <ArenaControl accessibilityLabel="Close reactions" icon="close" compact onPress={() => setOpen(false)} />}</View>
    </View>
  );
}

function Reaction({ value, onReact }: { value: string; onReact: (value: string) => void }) {
  const scene = useSceneControls();
  const emoji = value.length <= 3;
  return <Pressable accessibilityRole="button" accessibilityLabel={`Send ${value}`} onPress={() => onReact(value)} style={({ pressed }) => [styles.reaction, !emoji && styles.word, scene && { backgroundColor: scene.base[2], borderColor: scene.border, borderTopLeftRadius: scene.radius, borderTopRightRadius: scene.radius + 5, borderBottomLeftRadius: scene.radius + 5, borderBottomRightRadius: scene.radius }, pressed && styles.pressed]}>
    <LinearGradient colors={scene?.base ?? ["#344B57", "#132735", "#0B1825"]} style={[StyleSheet.absoluteFill, styles.reactionFill]} />
    <View pointerEvents="none" style={[styles.reactionLight, scene && { backgroundColor: scene.accent }]} />
    <Text style={[emoji ? styles.emojiText : styles.wordText, !emoji && scene && { color: scene.foreground }]}>{value}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 74, left: 12, bottom: 16, padding: 9, gap: 6, borderRadius: radius.lg, backgroundColor: "#030B13", shadowColor: "#000", shadowOpacity: 0.55, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 10 },
  rootCompact: { left: 6, bottom: 4, padding: 7 },
  caption: { fontSize: 8, lineHeight: 10, fontWeight: "800", letterSpacing: 1.6, color: "#D5BC87", paddingLeft: 3 },
  wordRow: { flexDirection: "row", gap: 5 },
  emojiRow: { flexDirection: "row", gap: 5 },
  reaction: { minWidth: 44, height: 44, borderTopLeftRadius: 3, borderTopRightRadius: 10, borderBottomLeftRadius: 10, borderBottomRightRadius: 3, paddingHorizontal: 7, alignItems: "center", justifyContent: "center", backgroundColor: "#08131E", borderWidth: 1, borderBottomWidth: 3, borderColor: "#4A6571", overflow: "hidden" },
  reactionFill: { borderTopRightRadius: 9, borderBottomLeftRadius: 9 },
  reactionLight: { position: "absolute", left: 8, right: 8, top: 1, height: 1, backgroundColor: "rgba(180,229,234,0.32)" },
  word: { minWidth: 86 },
  wordText: { color: colors.ivory, fontSize: 10, fontWeight: "800" },
  emojiText: { fontSize: 18 },
  compactButton: { position: "absolute", zIndex: 74, left: 6, bottom: 4, width: 44, height: 44 },
  pressed: { transform: [{ translateY: 2 }, { scale: 0.95 }] }
});
