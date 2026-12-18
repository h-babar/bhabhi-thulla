import {useTableAccess} from "@/store/useTableAccess";
import {SalonInlay} from "./SalonInlay";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { ArenaBackdrop } from "@/components/game/ArenaBackdrop";
import { TableAtmosphere } from "@/components/game/TableAtmosphere";
import { useAppearanceStore } from "@/store/appearanceStore";
import { useNativeAuthStore } from "@/store/authStore";
import { getTableTheme } from "@/theme/gameAppearance";
import { atmosphereTint, getTableAtmosphere, TABLE_ATMOSPHERE_CATEGORIES, TABLE_ATMOSPHERES, type AtmosphereCategory } from "@/theme/tableAtmosphere";
import { colors } from "@/theme/tokens";

/** One table choice: scenes, classic felt and Art Deco share the same saved ID. */
export function AtmosphereSelector({ compact = false, onChoose }: { compact?: boolean; onChoose?: (id: typeof TABLE_ATMOSPHERES[number]["id"]) => void }) {
  const {member,id:selected}=useTableAccess();
  const tab = (id:AtmosphereCategory)=>id==="deco"?"classic":id;
  const quality = useAppearanceStore(state => state.effectsQuality);
  const setAtmosphere = useAppearanceStore(state => state.setAtmosphere);
  const reducedMotion = useNativeAuthStore(state => state.profile?.preferences?.reducedMotion ?? state.guest?.preferences?.reducedMotion ?? false);
  const current = getTableAtmosphere(selected);
  const [category, setCategory] = useState<AtmosphereCategory>(tab(current.category));
  const [focused, setFocused] = useState(false);
  const [availableWidth, setAvailableWidth] = useState(600);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  useEffect(() => { setCategory(tab(current.category)); }, [current.category]);
  const choices = TABLE_ATMOSPHERES.filter(preset => tab(preset.category) === category);
  const categoryDetails = TABLE_ATMOSPHERE_CATEGORIES.find(item => item.id === category)!;
  const columns = availableWidth >= 800 ? 4 : availableWidth >= 540 ? 3 : 2;
  const cardWidth = compact ? 130 : Math.floor((availableWidth - (columns - 1) * 12) / columns);
  const cards = choices.map(preset => {
    const locked=!!preset.membersOnly && !member;
    const chosen = selected === preset.id;
    return <Pressable key={preset.id} disabled={locked} accessibilityRole="button" accessibilityLabel={`Use ${preset.name} table. ${preset.description}`} accessibilityState={{ selected: chosen, disabled:locked }}
      onPress={() => (onChoose ?? setAtmosphere)(preset.id)} style={({ pressed }) => [styles.choice, { width: cardWidth }, compact && styles.choiceCompact, chosen && styles.selected, pressed && styles.pressed]}>
      <LinearGradient pointerEvents="none" colors={chosen ? ["#508D94", "#316C7B", "#24586D"] : ["#397987", "#2A6073", "#204C62"]} locations={[0, 0.14, 1]} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[styles.choiceEdge, { backgroundColor: chosen ? colors.goldBright : atmosphereTint(preset.primary, 0.65) }]} />
      <AtmospherePreview id={preset.id} width={cardWidth - 16} animate={!compact && focused && chosen && quality === "high"} enabled={quality !== "off"} reducedMotion={reducedMotion} />
      <View style={styles.cardCopy}><Text numberOfLines={2} style={[styles.name, compact && styles.nameCompact, chosen && styles.selectedName]}>{locked?"Sign in · ":""}{preset.name}</Text>
        {!compact && <Text numberOfLines={1} style={styles.caption}>{preset.caption}</Text>}</View>
      {locked && <View style={styles.check}><MaterialCommunityIcons name="lock" size={12} color={colors.ink}/></View>}
      {chosen && <View style={styles.check}><MaterialCommunityIcons name="check" size={11} color={colors.ink} /></View>}
    </Pressable>;
  });
  return <View style={styles.root} onLayout={event => { const measured = Math.floor(event.nativeEvent.layout.width); if (measured > 0) setAvailableWidth(measured); }}>
    <View accessibilityRole="tablist" style={styles.categories}>
      {TABLE_ATMOSPHERE_CATEGORIES.map(item => <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={`${item.name} tables`} accessibilityState={{ selected: category === item.id }} onPress={() => setCategory(item.id)} style={[styles.category, category === item.id && styles.categorySelected]}>
        <Text style={[styles.categoryName, category === item.id && styles.categoryNameSelected]}>{item.name}</Text>
      </Pressable>)}
    </View>
    <Text numberOfLines={compact ? 2 : undefined} style={[styles.description, compact && styles.descriptionCompact]}>{categoryDetails.description}</Text>
    {compact ? <FlatList key={category} horizontal initialNumToRender={3} maxToRenderPerBatch={2} windowSize={3} data={cards} renderItem={({item}) => item} keyExtractor={item => String(item.key)} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.compactGallery} /> : <View style={styles.gallery}>{cards}</View>}
    {quality === "off" && current.kind !== "none" && <Text style={styles.motionNote}>Effects are off · Your selected table stays visible.</Text>}
  </View>;
}

function AtmospherePreview({ id, width, animate, enabled, reducedMotion }: { id: string; width: number; animate: boolean; enabled: boolean; reducedMotion: boolean }) {
  const height = width * 0.53;
  const preset = getTableAtmosphere(id);
  const theme = getTableTheme(preset.tableThemeId);
  const railWidth = width * 0.78;
  const railHeight = height * 0.65;
  const radius = preset.category === "classic" ? railHeight * (theme.texture === "circuit" ? 0.16 : theme.texture === "ornament" ? 0.34 : 0.25) : railHeight / 2;
  return <View pointerEvents="none" style={[styles.preview, { width, height }]}>
    <ArenaBackdrop id={id} quality={enabled ? animate ? "high" : "low" : "off"} active={animate && enabled} reducedMotion={reducedMotion || !animate || !enabled} preview width={width} height={height} />
    {preset.surfaceMode === "felt" && <View testID="felt-table-preview" style={[styles.previewTable, { width: railWidth, height: railHeight, borderRadius: radius, borderColor: theme.metal[1] }]}>
      <LinearGradient colors={theme.rail} style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />
      <TableAtmosphere id={id} width={railWidth} height={railHeight} quality={!enabled ? "off" : animate ? "high" : "low"} reducedMotion={reducedMotion} />
      <LinearGradient colors={theme.surface} style={[styles.previewFelt, { overflow:"hidden", borderRadius: radius - 4, borderColor: theme.innerBorder }]}>
        <SalonInlay id={id} preview/>
        <MaterialCommunityIcons name="cards-spade" size={width * 0.11} color={theme.metal[1]} style={{opacity:0.55}} />
      </LinearGradient>
    </View>}
    {preset.surfaceMode === "scene" && <View style={styles.sceneBadge}><MaterialCommunityIcons name="image-outline" size={10} color="#FFF8EB" /></View>}
  </View>;
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  categories: { flexDirection: "row", gap: 6 },
  category: { flex: 1, minHeight: 37, paddingHorizontal: 9, borderRadius: 11, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, backgroundColor: "#2B6173", borderWidth: 1, borderColor: "#69949E" },
  categorySelected: { backgroundColor: "#61766B", borderColor: "#E8C992" },
  categoryName: { color: "#E6F0EC", fontSize: 11, fontWeight: "800" },
  categoryNameSelected: { color: "#FFE6B5" },
  description: { color: colors.ivoryMuted, fontSize: 11, lineHeight: 16 },
  descriptionCompact: { fontSize: 10, lineHeight: 14 },
  gallery: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  compactGallery: { gap: 10, paddingTop: 2, paddingBottom: 3, paddingRight: 2 },
  choice: { padding: 7, paddingBottom: 8, borderRadius: 13, overflow: "hidden", borderWidth: 1, borderBottomWidth: 3, borderColor: "#75A3AB", borderBottomColor: "#184357" },
  choiceCompact: { borderRadius: 11, paddingBottom: 6 },
  selected: { borderColor: "#F2D6A1", borderBottomColor: "#B18E53" },
  pressed: { transform: [{ translateY: 1 }], opacity: 0.9 },
  choiceEdge: { position: "absolute", height: 1, top: 0, left: 12, right: 12, opacity: 0.78 },
  cardCopy: { paddingHorizontal: 2, paddingTop: 7, gap: 3 },
  name: { color: colors.ivory, fontSize: 12, lineHeight: 16, fontWeight: "800", minHeight: 16 },
  nameCompact: { fontSize: 10, lineHeight: 13, minHeight: 26 },
  selectedName: { color: colors.goldBright },
  caption: { color: colors.ivoryMuted, fontSize: 10, lineHeight: 13 },
  check: { position: "absolute", top: 10, right: 10, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.goldBright, justifyContent: "center", alignItems: "center" },
  preview: { backgroundColor: "#225267", borderRadius: 8, overflow: "hidden", borderWidth: 0.5, borderColor: "#93B6B8", alignItems: "center", justifyContent: "center" },
  previewTable: { borderWidth: 1 },
  previewFelt: { position: "absolute", left: 4, right: 4, top: 4, bottom: 4, zIndex: 3, alignItems: "center", justifyContent: "center", borderWidth: 0.5 },
  sceneBadge: { position: "absolute", left: 5, bottom: 5, width: 18, height: 16, borderRadius: 4, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(15,34,40,0.56)" },
  motionNote: { color: colors.ivoryMuted, fontSize: 10, lineHeight: 14 }
});
