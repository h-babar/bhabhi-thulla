import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/theme/tokens";

export function GameButton({ label, hint, icon = "cards-playing-spade-multiple-outline", onPress, loading = false, secondary = false, disabled = false }: {
  label: string; hint?: string; icon?: keyof typeof MaterialCommunityIcons.glyphMap; onPress: () => void; loading?: boolean; secondary?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || loading, busy: loading }} disabled={disabled || loading} onPress={onPress} style={({ pressed }) => [styles.shell, secondary && styles.secondary, (disabled || loading) && styles.disabled, pressed && styles.pressed]}>
    <LinearGradient colors={secondary ? ["#317080", "#2E6C80", "#24566D"] : ["#FFE9B1", "#EDBF78", "#D5A354"]} locations={[0, 0.46, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.2, y: 1 }} style={StyleSheet.absoluteFill} />
    <View pointerEvents="none" style={[styles.innerFrame, secondary && styles.secondaryFrame]} />
    <View pointerEvents="none" style={[styles.topLight, secondary && { backgroundColor: "#95D0DE" }]} />
    <View style={[styles.emblem, secondary && styles.secondaryEmblem]}>{loading ? <ActivityIndicator color={secondary ? "#9BF0E5" : colors.ink} /> : <MaterialCommunityIcons name={icon} size={23} color={secondary ? "#C0F1EB" : colors.ink} />}</View>
    <View style={styles.copy}><Text style={[styles.label, secondary && styles.secondaryLabel]}>{label}</Text>{hint && <Text style={[styles.hint, secondary && styles.secondaryHint]}>{hint}</Text>}</View>
    <View style={[styles.arrow, secondary && styles.secondaryArrow]}><MaterialCommunityIcons name="chevron-right" size={21} color={secondary ? "#CAE5EA" : "#493B25"} /></View>
  </Pressable>;
}
const styles = StyleSheet.create({
  shell: { minHeight: 56, borderTopLeftRadius: 4, borderTopRightRadius: 16, borderBottomLeftRadius: 16, borderBottomRightRadius: 4, overflow: "hidden", paddingHorizontal: 18, flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderBottomWidth: 3, borderColor: "#D6B476", borderBottomColor: "#73512B", shadowColor: "#000", shadowOpacity: 0.35, shadowOffset: { width: 0, height: 4 }, shadowRadius: 8, elevation: 5 },
  secondary: { backgroundColor: "#24566D", borderColor: "#9EDDD7", borderBottomColor: "#184B61" }, disabled: { opacity: 0.45 }, pressed: { transform: [{ translateY: 2 }, { scale: 0.985 }], shadowOpacity: 0.1 },
  innerFrame: { ...StyleSheet.absoluteFill, margin: 3, borderWidth: 1, borderColor: "rgba(255,247,213,0.43)", borderTopRightRadius: 11, borderBottomLeftRadius: 11 },
  secondaryFrame: { borderColor: "rgba(203,245,231,0.3)" },
  topLight: { position: "absolute", top: 1, left: 20, right: 30, height: 1, backgroundColor: "#FFF9DD", opacity: 0.8 },
  emblem: { width: 35, height: 35, borderRadius: 18, borderWidth: 1, borderColor: "rgba(46,49,33,0.2)", backgroundColor: "rgba(255,249,216,0.2)", alignItems: "center", justifyContent: "center" },
  secondaryEmblem: { borderColor: "rgba(184,232,226,0.43)", backgroundColor: "rgba(21,75,91,0.42)" },
  arrow: { width: 24, height: 28, borderLeftWidth: 1, borderColor: "rgba(67,57,33,0.22)", alignItems: "flex-end", justifyContent: "center" },
  secondaryArrow: { borderColor: "rgba(162,207,220,0.2)" },
  copy: { flex: 1, paddingVertical: 12 }, label: { color: "#171A20", fontSize: 15, fontWeight: "800", letterSpacing: 0.1 }, secondaryLabel: { color: colors.ivory }, hint: { color: "#493E2C", fontSize: 11, marginTop: 3 }, secondaryHint: { color: "#E2F2F0" }
});
