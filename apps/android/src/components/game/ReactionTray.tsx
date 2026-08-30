import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius } from "@/theme/tokens";

const WORDS = ["Well played!", "Nice move!", "Oops!"];
const EMOJIS = ["😂", "🔥", "👏", "😮", "👍"];

export function ReactionTray({ compact, onReact }: { compact: boolean; onReact: (reaction: string) => void }) {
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
    return <Pressable accessibilityLabel="Open reactions" onPress={() => setOpen(true)} style={styles.compactButton}><MaterialCommunityIcons name="emoticon-happy-outline" size={21} color={colors.goldBright} /></Pressable>;
  }
  return (
    <View style={[styles.root, compact && styles.rootCompact]}>
      <View style={styles.wordRow}>{WORDS.map((word) => <Reaction key={word} value={word} onReact={send} />)}</View>
      <View style={styles.emojiRow}>{EMOJIS.map((emoji) => <Reaction key={emoji} value={emoji} onReact={send} />)}{compact && <Pressable accessibilityLabel="Close reactions" onPress={() => setOpen(false)} style={styles.reaction}><MaterialCommunityIcons name="close" size={18} color={colors.ivoryMuted} /></Pressable>}</View>
    </View>
  );
}

function Reaction({ value, onReact }: { value: string; onReact: (value: string) => void }) {
  const emoji = value.length <= 3;
  return <Pressable accessibilityLabel={`Send ${value}`} onPress={() => onReact(value)} style={({ pressed }) => [styles.reaction, !emoji && styles.word, pressed && styles.pressed]}><Text style={emoji ? styles.emojiText : styles.wordText}>{value}</Text></Pressable>;
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 74, left: 12, bottom: 16, padding: 8, gap: 6, borderRadius: radius.lg, backgroundColor: "rgba(2,8,7,0.92)", borderWidth: 1, borderColor: "rgba(232,196,90,0.22)" },
  rootCompact: { left: 6, bottom: 4, padding: 5 },
  wordRow: { flexDirection: "row", gap: 5 },
  emojiRow: { flexDirection: "row", gap: 5 },
  reaction: { minWidth: 38, height: 36, borderRadius: 13, paddingHorizontal: 7, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.055)", borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" },
  word: { minWidth: 86 },
  wordText: { color: colors.ivory, fontSize: 9, fontWeight: "800" },
  emojiText: { fontSize: 18 },
  compactButton: { position: "absolute", zIndex: 74, left: 6, bottom: 4, width: 44, height: 44, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(2,8,7,0.94)", borderWidth: 1, borderColor: "rgba(232,196,90,0.28)" },
  pressed: { opacity: 0.7, transform: [{ scale: 0.95 }] }
});
