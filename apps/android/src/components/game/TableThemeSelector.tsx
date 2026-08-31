import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { MOBILE_TABLE_THEMES, getTableTheme } from "@/theme/gameAppearance";
import { colors, radius } from "@/theme/tokens";

export const LANDSCAPE_THEME_IDS = MOBILE_TABLE_THEMES.map((theme) => theme.id);

export function TableThemePreview({ themeId, width = 72 }: { themeId: string; width?: number }) {
  const theme = getTableTheme(themeId);
  const height = width * 0.52;
  const previewRadius = height * 0.27;
  return (
    <LinearGradient colors={theme.body} style={[styles.previewBody, { width, height, borderRadius: previewRadius, borderColor: theme.bodyEdge }]}>
      <LinearGradient colors={theme.metal} style={[styles.previewMetal, { borderRadius: previewRadius - 2 }]}>
        <LinearGradient colors={theme.rail} style={[styles.previewRail, { borderRadius: previewRadius - 4, borderColor: theme.railHighlight }]}>
          <LinearGradient colors={theme.surface} style={[styles.previewSurface, { borderRadius: Math.max(4, previewRadius - 7), borderColor: theme.innerBorder }]}>
            <View style={[styles.previewLight, { backgroundColor: theme.ambient }]} />
            <Text style={[styles.previewMark, { color: theme.watermark }]}>BT</Text>
          </LinearGradient>
        </LinearGradient>
      </LinearGradient>
      <View style={[styles.previewLamp, styles.previewLampLeft, { backgroundColor: theme.metal[1] }]} />
      <View style={[styles.previewLamp, styles.previewLampRight, { backgroundColor: theme.metal[1] }]} />
    </LinearGradient>
  );
}

export function TableThemeSelector({ selected, onSelect, onClose }: { selected: string; onSelect: (theme: string) => void; onClose: () => void }) {
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View><Text style={styles.label}>TABLE THEME</Text><Text style={styles.headerTitle}>{getTableTheme(selected).name}</Text></View>
        <Pressable accessibilityLabel="Hide table themes" onPress={onClose} style={styles.close}>
          <MaterialCommunityIcons name="chevron-right" size={22} color={colors.emeraldSoft} />
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {MOBILE_TABLE_THEMES.map((theme) => (
          <Pressable
            key={theme.id}
            accessibilityLabel={`Use ${theme.name} table`}
            accessibilityState={{ selected: selected === theme.id }}
            onPress={() => onSelect(theme.id)}
            style={[styles.swatch, selected === theme.id && styles.selected]}
          >
            <TableThemePreview themeId={theme.id} width={62} />
            <Text numberOfLines={1} style={[styles.name, selected === theme.id && styles.nameSelected]}>{theme.name}</Text>
            {selected === theme.id && <View style={styles.check}><MaterialCommunityIcons name="check" size={10} color={colors.ink} /></View>}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 56, right: 16, top: 87, width: 354, height: 122, borderRadius: radius.lg, paddingHorizontal: 11, paddingVertical: 9, backgroundColor: "rgba(2,8,7,0.96)", borderWidth: 1, borderColor: "rgba(232,196,90,0.28)", shadowColor: "#000", shadowOpacity: 0.42, shadowRadius: 16, elevation: 14 },
  header: { height: 31, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  close: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(56,226,159,0.08)", borderWidth: 1, borderColor: "rgba(56,226,159,0.2)" },
  label: { color: colors.goldBright, fontSize: 7, fontWeight: "900", letterSpacing: 1.1 },
  headerTitle: { color: colors.ivory, fontSize: 10, fontWeight: "900", marginTop: 1 },
  row: { alignItems: "center", gap: 7, paddingRight: 6 },
  swatch: { width: 78, height: 75, borderRadius: 9, padding: 5, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "rgba(255,255,255,0.035)", alignItems: "center", gap: 4 },
  selected: { borderColor: colors.goldBright, borderWidth: 1.5, backgroundColor: "rgba(232,196,90,0.08)" },
  name: { width: 66, color: colors.ivoryMuted, fontSize: 6.5, fontWeight: "800", textAlign: "center" },
  nameSelected: { color: colors.goldBright },
  check: { position: "absolute", right: 2, top: 2, width: 15, height: 15, borderRadius: 8, backgroundColor: colors.goldBright, alignItems: "center", justifyContent: "center" },
  previewBody: { overflow: "hidden", borderWidth: 1, padding: 2, shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 4, elevation: 3 },
  previewMetal: { flex: 1, padding: 1.5 },
  previewRail: { flex: 1, padding: 2, borderWidth: 1 },
  previewSurface: { flex: 1, overflow: "hidden", borderWidth: 0.6, alignItems: "center", justifyContent: "center" },
  previewLight: { position: "absolute", left: "24%", top: "15%", width: "52%", height: "64%", borderRadius: 999 },
  previewMark: { fontFamily: "serif", fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  previewLamp: { position: "absolute", top: 2, width: "15%", height: 1.5, borderRadius: 2, shadowColor: "#ffd36a", shadowOpacity: 0.8, shadowRadius: 3 },
  previewLampLeft: { left: "18%" },
  previewLampRight: { right: "18%" }
});
