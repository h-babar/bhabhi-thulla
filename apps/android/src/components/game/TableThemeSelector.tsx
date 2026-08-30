import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius } from "@/theme/tokens";

export const LANDSCAPE_THEME_IDS = ["casino", "midnight", "festival", "royal"] as const;

const SWATCHES: Record<(typeof LANDSCAPE_THEME_IDS)[number], [string, string]> = {
  casino: ["#0a9360", "#032f24"],
  midnight: ["#245c9e", "#091a34"],
  festival: ["#a51843", "#3c071c"],
  royal: ["#6546a4", "#1c1038"]
};

export function TableThemeSelector({ selected, onSelect }: { selected: string; onSelect: (theme: string) => void }) {
  return (
    <View style={styles.root}>
      <Text style={styles.label}>TABLE THEME</Text>
      <View style={styles.row}>
        {LANDSCAPE_THEME_IDS.map((theme) => (
          <Pressable key={theme} accessibilityLabel={`Use ${theme} table`} accessibilityState={{ selected: selected === theme }} onPress={() => onSelect(theme)} style={[styles.swatch, selected === theme && styles.selected]}>
            <LinearGradient colors={SWATCHES[theme]} style={styles.swatchFill}>
              <View style={styles.tableMini}><Text style={styles.bt}>BT</Text></View>
            </LinearGradient>
          </Pressable>
        ))}
        <MaterialCommunityIcons name="chevron-right" size={22} color={colors.ivory} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 56, right: 16, top: 87, width: 258, height: 82, borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: "rgba(2,8,7,0.9)", borderWidth: 1, borderColor: "rgba(232,196,90,0.28)" },
  label: { color: colors.goldBright, fontSize: 8, fontWeight: "900", letterSpacing: 1.1 },
  row: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  swatch: { width: 44, height: 37, borderRadius: 8, padding: 2, borderWidth: 1, borderColor: "rgba(232,196,90,0.35)", overflow: "hidden" },
  selected: { borderColor: colors.goldBright, borderWidth: 2, shadowColor: colors.emerald, shadowOpacity: 0.8, shadowRadius: 7, elevation: 8 },
  swatchFill: { flex: 1, borderRadius: 5, alignItems: "center", justifyContent: "center" },
  tableMini: { width: 31, height: 17, borderRadius: 9, borderWidth: 1, borderColor: "rgba(255,227,138,0.55)", alignItems: "center", justifyContent: "center" },
  bt: { color: "rgba(255,255,255,0.3)", fontSize: 6, fontWeight: "900" }
});
