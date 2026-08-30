import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/tokens";

export function GameButton({
  label,
  hint,
  icon = "cards-playing-spade-multiple-outline",
  onPress,
  loading = false,
  secondary = false,
  disabled = false
}: {
  label: string;
  hint?: string;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  onPress: () => void;
  loading?: boolean;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable disabled={disabled || loading} onPress={onPress} style={({ pressed }) => [styles.shell, secondary && styles.secondary, (disabled || loading) && styles.disabled, pressed && styles.pressed]}>
      {secondary ? null : <LinearGradient colors={["#43dfa1", "#cfdc39", "#e8c45a"]} style={StyleSheet.absoluteFill} />}
      {loading ? <ActivityIndicator color={secondary ? colors.emerald : colors.ink} /> : <MaterialCommunityIcons name={icon} size={24} color={secondary ? colors.emeraldSoft : colors.ink} />}
      <View style={styles.copy}>
        <Text style={[styles.label, secondary && styles.labelSecondary]}>{label}</Text>
        {hint && <Text style={[styles.hint, secondary && styles.hintSecondary]}>{hint}</Text>}
      </View>
      <MaterialCommunityIcons name="chevron-right" size={24} color={secondary ? colors.ivoryMuted : colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: { minHeight: 68, borderRadius: 18, overflow: "hidden", paddingHorizontal: 18, flexDirection: "row", alignItems: "center", gap: 13 },
  secondary: { backgroundColor: "rgba(255,255,255,0.055)", borderWidth: 1, borderColor: colors.whiteLine },
  disabled: { opacity: 0.55 },
  pressed: { transform: [{ scale: 0.985 }] },
  copy: { flex: 1 },
  label: { color: colors.ink, fontSize: 16, fontWeight: "900" },
  labelSecondary: { color: colors.ivory },
  hint: { color: "rgba(2,8,6,0.68)", fontSize: 10, fontWeight: "700", marginTop: 2 },
  hintSecondary: { color: colors.ivoryMuted }
});
