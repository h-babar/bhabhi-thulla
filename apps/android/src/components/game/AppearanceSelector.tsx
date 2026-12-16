import {Phrase} from "@/store/language";
import { CardEffectPicker } from "./CardAura";
import { LaserPicker } from "./LaserPicker";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { CardBack } from "@/components/game/CardBack";
import { AtmosphereSelector } from "@/components/game/AtmosphereSelector";
import { PlayingCard } from "@/components/game/PlayingCard";
import { useAppearanceStore } from "@/store/appearanceStore";
import {
  MOBILE_CARD_BACK_THEMES,
  MOBILE_CARD_THEMES,
  type TableEffectsQuality
} from "@/theme/gameAppearance";
import { colors, radius } from "@/theme/tokens";

type AppearanceTab = "experience" | "cards" | "back";

const PREVIEW_CARDS = [
  { id: "preview-10s", rank: "10", suit: "spades" },
  { id: "preview-ah", rank: "A", suit: "hearts" },
  { id: "preview-qd", rank: "Q", suit: "diamonds" }
] as const;

export function AppearanceSelector({ cardsOnly = false }: { cardsOnly?: boolean }) {
  const playTaps = useAppearanceStore(state => state.playTaps);
  const setPlayTaps = useAppearanceStore(state => state.setPlayTaps);
  const [tab, setTab] = useState<AppearanceTab>(cardsOnly ? "cards" : "experience");
  const cardFaceThemeId = useAppearanceStore((state) => state.cardFaceThemeId);
  const cardBackThemeId = useAppearanceStore((state) => state.cardBackThemeId);
  const effectsQuality = useAppearanceStore((state) => state.effectsQuality);
  const setCardFaceTheme = useAppearanceStore((state) => state.setCardFaceTheme);
  const setCardBackTheme = useAppearanceStore((state) => state.setCardBackTheme);
  const setEffectsQuality = useAppearanceStore((state) => state.setEffectsQuality);

  return (
    <View style={styles.root}>
      {!cardsOnly && <View style={styles.heading}>
        <View><Text style={styles.eyebrow}><Phrase label={"APPEARANCE"}/></Text><Text style={styles.title}><Phrase label={"Table and cards"}/></Text></View>
        <View style={styles.live}><View style={styles.liveDot} /><Text style={styles.liveText}>LIVE PREVIEW</Text></View>
      </View>}
      <View style={styles.tabs}>
        {!cardsOnly && <Tab id="experience" icon="poker-chip" label="TABLE EXPERIENCE" active={tab === "experience"} onPress={setTab} />}
        <Tab id="cards" icon="cards-playing-outline" label="CARDS" active={tab === "cards"} onPress={setTab} />
        <Tab id="back" icon="cards-outline" label="CARD BACK" active={tab === "back"} onPress={setTab} />
      </View>

      {tab === "experience" && <>
          <AtmosphereSelector />
          <View style={styles.effects}>
            <View style={styles.effectsCopy}><Text style={styles.effectsTitle}><Phrase label={"EFFECTS QUALITY"}/></Text><Text style={styles.effectsBody}>High adds gentle motion. Low keeps effects still and uses less battery.</Text></View>
            <View style={styles.qualityRow}>{(["off", "low", "high"] as TableEffectsQuality[]).map((quality) => <Pressable key={quality} accessibilityRole="button" accessibilityLabel={`${quality} effects quality`} accessibilityState={{ selected: effectsQuality === quality }} onPress={() => setEffectsQuality(quality)} style={[styles.quality, effectsQuality === quality && styles.qualitySelected]}><Text style={[styles.qualityText, effectsQuality === quality && styles.qualityTextSelected]}>{quality.toUpperCase()}</Text></Pressable>)}</View>
          </View>
        </>}

      {tab === "cards" && <View style={styles.effects}>
        <View style={styles.effectsCopy}><Text style={styles.effectsTitle}><Phrase label={"PLAY A CARD"}/></Text><Text style={styles.effectsBody}>{playTaps === 1 ? "Tap a legal card to play it." : "Tap to select, then tap the same card to play."}</Text></View>
        <View style={styles.qualityRow}>{([1, 2] as const).map(count => <Pressable key={count} accessibilityRole="radio" accessibilityState={{ checked: playTaps === count }} onPress={() => setPlayTaps(count)} style={[styles.quality, {minHeight:44}, playTaps === count && styles.tapActive]}><Text style={[styles.qualityText, playTaps === count && {color:"#162B35"}]}>{count === 1 ? "1 tap" : "2 taps"}</Text></Pressable>)}</View>
      </View>}
      {tab === "cards" && <><LaserPicker /><CardEffectPicker/></>}
      {tab === "cards" && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.optionRow}>
          {[...MOBILE_CARD_THEMES].sort((a,b) => Number(b.id === "vintage") - Number(a.id === "vintage")).map((theme) => (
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
            <Option key={theme.id} name={theme.name} description="Reverse design · preview" selected={cardBackThemeId === theme.id} onPress={() => setCardBackTheme(theme.id)}>
              <View style={styles.backPreview}><CardBack themeId={theme.id} width={46} /></View>
            </Option>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function Tab({ id, icon, label, active, onPress }: { id: AppearanceTab; icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; active: boolean; onPress: (tab: AppearanceTab) => void }) {
  return <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }} onPress={() => onPress(id)} style={[styles.tab, id === "experience" && styles.experienceTab, active && styles.tabActive]}><MaterialCommunityIcons name={icon} size={17} color={active ? colors.goldBright : colors.ivoryMuted} /><Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text></Pressable>;
}

function Option({ children, name, description, selected, onPress }: { children: ReactNode; name: string; description: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Use ${name}`} accessibilityState={{ selected }} onPress={onPress} style={[styles.option, selected && styles.optionSelected]}>
      <View style={styles.preview}>{children}</View>
      <Text numberOfLines={1} style={[styles.optionName, selected && styles.optionNameSelected]}>{name}</Text>
      <Text numberOfLines={2} style={styles.optionDescription}>{description}</Text>
      {selected && <View style={styles.check}><MaterialCommunityIcons name="check" size={13} color={colors.ink} /></View>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { borderRadius: radius.panel, padding: 16, gap: 13, backgroundColor: "#205568", borderWidth: 1, borderColor: "rgba(184,232,226,0.43)" },
  heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  eyebrow: { color: colors.gold, fontSize: 10, fontWeight: "700", letterSpacing: 1.5 },
  title: { color: colors.ivory, fontSize: 18, fontWeight: "700", marginTop: 2 },
  live: { flexDirection: "row", alignItems: "center", gap: 5 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.emerald, shadowColor: colors.emerald, shadowOpacity: 0.8, shadowRadius: 5 },
  liveText: { color: colors.emeraldSoft, fontSize: 9, fontWeight: "700", letterSpacing: 1 },
  tabs: { flexDirection: "row", padding: 3, borderRadius: 14, backgroundColor: "#1D5064" },
  tab: { flex: 1, minHeight: 46, paddingHorizontal: 6, borderRadius: 11, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  experienceTab: { flex: 1.55 },
  tabActive: { backgroundColor: "#3B6D78", borderWidth: 1, borderColor: "#B8C8A7" },
  tabText: { flexShrink: 1, textAlign: "center", color: colors.ivoryMuted, fontSize: 9, lineHeight: 12, fontWeight: "700", letterSpacing: 0.4 },
  tabTextActive: { color: colors.goldBright },
  optionRow: { gap: 10, paddingRight: 8 },
  option: { width: 138, height: 161, borderRadius: 13, padding: 9, borderWidth: 1, borderColor: "rgba(184,232,226,0.35)", backgroundColor: "#2A6276" },
  optionSelected: { borderColor: colors.goldBright, backgroundColor: "#4D625F" },
  preview: { height: 82, alignItems: "center", justifyContent: "center" },
  optionName: { color: colors.ivory, fontSize: 10, fontWeight: "700", marginTop: 5 },
  optionNameSelected: { color: colors.goldBright },
  optionDescription: { color: colors.ivoryMuted, fontSize: 10, lineHeight: 10, marginTop: 3 },
  check: { position: "absolute", right: 7, top: 7, width: 19, height: 19, borderRadius: 10, backgroundColor: colors.goldBright, alignItems: "center", justifyContent: "center", zIndex: 10 },
  cardPreview: { width: 103, height: 75 },
  backPreview: { height: 75, alignItems: "center", justifyContent: "center" },
  effects: { minHeight: 66, padding: 11, borderRadius: 12, backgroundColor: "#2A6276", borderWidth: 1, borderColor: "rgba(184,232,226,0.28)", flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 },
  effectsTitle: { color: colors.ivory, fontSize: 10, fontWeight: "700", letterSpacing: 0.7 },
  effectsCopy: { flex: 1, minWidth: 170 },
  effectsBody: { color: colors.ivoryMuted, fontSize: 10, marginTop: 3, maxWidth: 330 },
  qualityRow: { flexDirection: "row", gap: 5 },
  quality: { minWidth: 56, height: 34, paddingHorizontal: 9, borderRadius: 10, borderWidth: 1, borderColor: "rgba(184,232,226,0.35)", alignItems: "center", justifyContent: "center" },
  tapActive: { backgroundColor: colors.goldBright, borderColor: colors.goldBright },
  qualitySelected: { borderColor: colors.emerald, backgroundColor: "#2A6574" },
  qualityText: { color: colors.ivoryMuted, fontSize: 10, fontWeight: "700" },
  qualityTextSelected: { color: colors.emeraldSoft }
});
