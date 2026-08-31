import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { CardBack } from "@/components/game/CardBack";
import { PlayingCard } from "@/components/game/PlayingCard";
import { TableThemePreview } from "@/components/game/TableThemeSelector";
import { useAppearanceStore } from "@/store/appearanceStore";
import {
  MOBILE_CARD_BACK_THEMES,
  MOBILE_CARD_THEMES,
  MOBILE_TABLE_THEMES,
  type TableEffectsQuality
} from "@/theme/gameAppearance";
import { colors, radius } from "@/theme/tokens";

type AppearanceTab = "table" | "cards" | "back";

const PREVIEW_CARDS = [
  { id: "preview-as", rank: "A", suit: "spades" },
  { id: "preview-kh", rank: "K", suit: "hearts" },
  { id: "preview-qd", rank: "Q", suit: "diamonds" }
] as const;

export function AppearanceSelector() {
  const [tab, setTab] = useState<AppearanceTab>("table");
  const tableThemeId = useAppearanceStore((state) => state.tableThemeId);
  const cardFaceThemeId = useAppearanceStore((state) => state.cardFaceThemeId);
  const cardBackThemeId = useAppearanceStore((state) => state.cardBackThemeId);
  const effectsQuality = useAppearanceStore((state) => state.effectsQuality);
  const setTableTheme = useAppearanceStore((state) => state.setTableTheme);
  const setCardFaceTheme = useAppearanceStore((state) => state.setCardFaceTheme);
  const setCardBackTheme = useAppearanceStore((state) => state.setCardBackTheme);
  const setEffectsQuality = useAppearanceStore((state) => state.setEffectsQuality);

  return (
    <View style={styles.root}>
      <View style={styles.heading}>
        <View><Text style={styles.eyebrow}>APPEARANCE</Text><Text style={styles.title}>Table and cards</Text></View>
        <View style={styles.live}><View style={styles.liveDot} /><Text style={styles.liveText}>LIVE PREVIEW</Text></View>
      </View>
      <View style={styles.tabs}>
        <Tab id="table" icon="poker-chip" label="TABLE" active={tab === "table"} onPress={setTab} />
        <Tab id="cards" icon="cards-playing-outline" label="CARDS" active={tab === "cards"} onPress={setTab} />
        <Tab id="back" icon="cards-outline" label="CARD BACK" active={tab === "back"} onPress={setTab} />
      </View>

      {tab === "table" && (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.optionRow}>
            {MOBILE_TABLE_THEMES.map((theme) => (
              <Option key={theme.id} name={theme.name} description={theme.description} selected={tableThemeId === theme.id} onPress={() => setTableTheme(theme.id)}>
                <TableThemePreview themeId={theme.id} width={104} />
              </Option>
            ))}
          </ScrollView>
          <View style={styles.effects}>
            <View><Text style={styles.effectsTitle}>TABLE EFFECTS</Text><Text style={styles.effectsBody}>Choose richer reflections or a lighter render for older phones.</Text></View>
            <View style={styles.qualityRow}>{(["off", "low", "high"] as TableEffectsQuality[]).map((quality) => <Pressable key={quality} onPress={() => setEffectsQuality(quality)} style={[styles.quality, effectsQuality === quality && styles.qualitySelected]}><Text style={[styles.qualityText, effectsQuality === quality && styles.qualityTextSelected]}>{quality.toUpperCase()}</Text></Pressable>)}</View>
          </View>
        </>
      )}

      {tab === "cards" && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.optionRow}>
          {MOBILE_CARD_THEMES.map((theme) => (
            <Option key={theme.id} name={theme.name} description={theme.description} selected={cardFaceThemeId === theme.id} onPress={() => setCardFaceTheme(theme.id)}>
              <View style={styles.cardPreview}>
                {PREVIEW_CARDS.map((card, index) => <View key={card.id} style={{ position: "absolute", left: 13 + index * 26, top: index === 1 ? 0 : 5, transform: [{ rotate: `${(index - 1) * 5}deg` }], zIndex: index }}><PlayingCard card={card} width={36} styleId={theme.id} disabled /></View>)}
              </View>
            </Option>
          ))}
        </ScrollView>
      )}

      {tab === "back" && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.optionRow}>
          {MOBILE_CARD_BACK_THEMES.map((theme) => (
            <Option key={theme.id} name={theme.name} description="Crown and BT signature back" selected={cardBackThemeId === theme.id} onPress={() => setCardBackTheme(theme.id)}>
              <View style={styles.backPreview}><CardBack themeId={theme.id} width={46} /></View>
            </Option>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function Tab({ id, icon, label, active, onPress }: { id: AppearanceTab; icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; active: boolean; onPress: (tab: AppearanceTab) => void }) {
  return <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => onPress(id)} style={[styles.tab, active && styles.tabActive]}><MaterialCommunityIcons name={icon} size={18} color={active ? colors.goldBright : colors.ivoryMuted} /><Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text></Pressable>;
}

function Option({ children, name, description, selected, onPress }: { children: ReactNode; name: string; description: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel={`Use ${name}`} accessibilityState={{ selected }} onPress={onPress} style={[styles.option, selected && styles.optionSelected]}>
      <View style={styles.preview}>{children}</View>
      <Text numberOfLines={1} style={[styles.optionName, selected && styles.optionNameSelected]}>{name}</Text>
      <Text numberOfLines={2} style={styles.optionDescription}>{description}</Text>
      {selected && <View style={styles.check}><MaterialCommunityIcons name="check" size={13} color={colors.ink} /></View>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { borderRadius: radius.panel, padding: 16, gap: 13, backgroundColor: "rgba(2,10,7,0.84)", borderWidth: 1, borderColor: "rgba(232,196,90,0.22)" },
  heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  eyebrow: { color: colors.gold, fontSize: 8, fontWeight: "900", letterSpacing: 1.5 },
  title: { color: colors.ivory, fontSize: 18, fontWeight: "900", marginTop: 2 },
  live: { flexDirection: "row", alignItems: "center", gap: 5 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.emerald, shadowColor: colors.emerald, shadowOpacity: 0.8, shadowRadius: 5 },
  liveText: { color: colors.emeraldSoft, fontSize: 7, fontWeight: "900", letterSpacing: 1 },
  tabs: { flexDirection: "row", padding: 3, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.045)" },
  tab: { flex: 1, height: 42, borderRadius: 11, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  tabActive: { backgroundColor: "rgba(232,196,90,0.11)", borderWidth: 1, borderColor: "rgba(232,196,90,0.33)" },
  tabText: { color: colors.ivoryMuted, fontSize: 8, fontWeight: "900", letterSpacing: 0.7 },
  tabTextActive: { color: colors.goldBright },
  optionRow: { gap: 10, paddingRight: 8 },
  option: { width: 138, height: 161, borderRadius: 13, padding: 9, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "rgba(255,255,255,0.035)" },
  optionSelected: { borderColor: colors.goldBright, backgroundColor: "rgba(232,196,90,0.075)" },
  preview: { height: 82, alignItems: "center", justifyContent: "center" },
  optionName: { color: colors.ivory, fontSize: 10, fontWeight: "900", marginTop: 5 },
  optionNameSelected: { color: colors.goldBright },
  optionDescription: { color: colors.ivoryMuted, fontSize: 7.5, lineHeight: 10, marginTop: 3 },
  check: { position: "absolute", right: 7, top: 7, width: 19, height: 19, borderRadius: 10, backgroundColor: colors.goldBright, alignItems: "center", justifyContent: "center", zIndex: 10 },
  cardPreview: { width: 103, height: 75 },
  backPreview: { height: 75, alignItems: "center", justifyContent: "center" },
  effects: { minHeight: 66, padding: 11, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.035)", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  effectsTitle: { color: colors.ivory, fontSize: 9, fontWeight: "900", letterSpacing: 0.7 },
  effectsBody: { color: colors.ivoryMuted, fontSize: 7.5, marginTop: 3, maxWidth: 330 },
  qualityRow: { flexDirection: "row", gap: 5 },
  quality: { minWidth: 56, height: 34, paddingHorizontal: 9, borderRadius: 10, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center" },
  qualitySelected: { borderColor: colors.emerald, backgroundColor: "rgba(56,226,159,0.13)" },
  qualityText: { color: colors.ivoryMuted, fontSize: 7.5, fontWeight: "900" },
  qualityTextSelected: { color: colors.emeraldSoft }
});
