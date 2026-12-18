import {useTableAccess} from "@/store/useTableAccess";
import { LinearGradient } from "expo-linear-gradient";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { AppearanceSelector } from "@/components/game/AppearanceSelector";
import { getCardTheme } from "@/theme/gameAppearance";
import { AtmosphereSelector } from "@/components/game/AtmosphereSelector";
import { ArenaControl } from "@/components/game/ArenaControl";
import { useSceneControls } from "@/components/game/SceneControls";
import { useAppearanceStore } from "@/store/appearanceStore";
import { getTableAtmosphere, type TableAtmosphereId } from "@/theme/tableAtmosphere";
import { colors } from "@/theme/tokens";

export function TableThemeSelector({ onClose, cards = false, onChoose }: { onChoose?: (id: TableAtmosphereId) => void; onClose: () => void; cards?: boolean }) {
  const scene = useSceneControls();
  const { width, height } = useWindowDimensions();
  const atmosphereId = useTableAccess().id;
  const face = useAppearanceStore(state => state.cardFaceThemeId);
  const top = height <= 600 ? 54 : 87;
  const availableHeight = Math.max(0, height - top - 12);
  return (
    <View style={[styles.root, { width: Math.min(cards ? 490 : 370, width - 24), top, height: Math.min(400, availableHeight), maxHeight: availableHeight }, scene && { backgroundColor: scene.base[2], borderColor: scene.border, borderTopColor: scene.accent, borderTopLeftRadius: scene.radius, borderTopRightRadius: scene.radius + 5, borderBottomLeftRadius: scene.radius + 5, borderBottomRightRadius: scene.radius }]}>
      <LinearGradient pointerEvents="none" colors={scene?.base ?? ["#32798A", "#245B72", "#1D4B63"]} locations={[0, 0.28, 1]} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[styles.topLight, scene && { backgroundColor: scene.accent }]} />
      <View style={[styles.header, scene && { borderBottomColor: scene.border }]}>
        <View style={styles.heading}><Text style={[styles.label, scene && { color: scene.accent }]}>{cards ? "CARDS" : "TABLE EXPERIENCE"}</Text><Text numberOfLines={1} style={[styles.headerTitle, scene && { color: scene.foreground }]}>{cards ? getCardTheme(face).name : getTableAtmosphere(atmosphereId).name}</Text></View>
        <ArenaControl accessibilityLabel={cards ? "Close cards" : "Close table experiences"} icon="close" compact onPress={onClose} />
      </View>
      <ScrollView nestedScrollEnabled showsVerticalScrollIndicator indicatorStyle="white" style={styles.content} contentContainerStyle={styles.contentInner}>
        {cards ? <AppearanceSelector cardsOnly /> : <AtmosphereSelector compact onChoose={onChoose} />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 98, right: 12, borderTopLeftRadius: 5, borderTopRightRadius: 18, borderBottomLeftRadius: 18, borderBottomRightRadius: 5, paddingHorizontal: 12, paddingVertical: 10, gap: 9, backgroundColor: "#245B72", borderWidth: 1, borderTopColor: "#D4E4C2", borderColor: "#9BCCC9", borderBottomWidth: 3, borderBottomColor: "#143F54", shadowColor: "#123D4C", shadowOpacity: 0.35, shadowRadius: 18, elevation: 14, overflow: "hidden" },
  topLight: { position: "absolute", top: 1, left: 15, right: 15, height: 1, backgroundColor: "rgba(215,255,235,0.65)" },
  header: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: "rgba(184,232,226,0.28)" },
  heading: { flex: 1, minWidth: 0 },
  label: { color: colors.goldBright, fontSize: 8, fontWeight: "800", letterSpacing: 1.4 },
  headerTitle: { color: colors.ivory, fontSize: 16, fontWeight: "800", marginTop: 4 },
  content: { flex: 1, minHeight: 0 },
  contentInner: { paddingBottom: 8 },
});
