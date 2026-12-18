import {useT} from "@/store/language";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useSegments } from "expo-router";
import type { PropsWithChildren, ReactNode } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { arenaPalette, colors } from "@/theme/tokens";
import { getAppScreenSideInsets } from "@/theme/screenSafeArea";
import { ArenaControl } from "@/components/game/ArenaControl";
import { ClubEntrance } from "@/components/ui/ClubMotion";
import { ArenaAmbient } from "@/components/ui/ArenaAmbient";

export function AppScreen({ children, title, eyebrow, back = false, onBack, right, footer, scroll = true }: PropsWithChildren<{ title: string; eyebrow?: string; back?: boolean; onBack?:()=>void; right?: ReactNode; footer?: ReactNode; scroll?: boolean }>) {
  const t=useT();
  const router = useRouter();
  const segments = useSegments();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = width > height && height < 520;
  const sideInsets = getAppScreenSideInsets({ width, height, inTabs: segments.some(segment => segment === "(tabs)"), insets });
  const headerPadding = compact ? 20 : 28;
  const content = <ClubEntrance style={[styles.content, compact && styles.contentCompact, !scroll && styles.fill]}>{children}</ClubEntrance>;
  return <LinearGradient colors={arenaPalette.screen} locations={[0, 0.48, 1]} style={styles.screen}>
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.ambient]}><ArenaAmbient /></View>
    <LinearGradient pointerEvents="none" colors={arenaPalette.wash} locations={[0, 0.6, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={[styles.header, compact && styles.headerCompact, { paddingLeft: headerPadding + sideInsets.left, paddingRight: headerPadding + sideInsets.right }]}>
        <LinearGradient pointerEvents="none" colors={arenaPalette.header} locations={[0, 0.55, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={styles.headerLight} />
        <View pointerEvents="none" style={[styles.headerAccent, { left: headerPadding + sideInsets.left }]} />
        {back && <ArenaControl accessibilityLabel="Go back" icon="arrow-left" compact onPress={onBack ?? (() => router.canGoBack() ? router.back() : router.replace("/(tabs)"))} />}
        <View style={styles.heading}>
          {eyebrow && !compact && <Text style={styles.eyebrow}>{eyebrow}</Text>}
          <Text numberOfLines={1} style={[styles.title, compact && styles.titleCompact]}>{t(title)}</Text>
        </View>
        {right && <View style={styles.right}>{right}</View>}
        {!right && <View style={styles.signature}><MaterialCommunityIcons name="cards-spade" size={14} color={colors.gold} /><Text style={styles.signatureText}>BHABHI THULLA</Text></View>}
      </View>
      <View style={[styles.body, { paddingLeft: sideInsets.left, paddingRight: sideInsets.right }]}>
        {scroll ? <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{content}</ScrollView> : content}
      </View>
      {footer && <View style={[styles.footer, { paddingLeft: (compact ? 18 : 28) + sideInsets.left, paddingRight: (compact ? 18 : 28) + sideInsets.right }]}>{footer}</View>}
    </SafeAreaView>
  </LinearGradient>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, overflow: "hidden" }, safe: { flex: 1 }, body: { flex: 1 }, fill: { flex: 1 }, ambient: { opacity: 0.9 },
  header: { minHeight: 90, paddingTop: 8, flexDirection: "row", alignItems: "center", gap: 16, backgroundColor: "#0B2430", borderBottomWidth: 1, borderBottomColor: "#957947" },
  headerLight: { position: "absolute", top: 0, left: 0, right: 0, height: 1, backgroundColor: "rgba(195,255,238,0.46)" },
  headerAccent: { position: "absolute", bottom: -1, width: 58, height: 2, backgroundColor: "#FFE1A4" },
  headerCompact: { minHeight: 61, paddingTop: 0 },
  heading: { flex: 1 }, eyebrow: { color: colors.goldBright, fontSize: 10, fontWeight: "700", letterSpacing: 2.5, marginBottom: 5 },
  title: { color: colors.ivory, fontSize: 29, fontWeight: "800", letterSpacing: -0.7, textShadowColor: "rgba(114,190,205,0.16)", textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } }, titleCompact: { fontSize: 23 },
  right: { alignItems: "flex-end" }, signature: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 32, paddingHorizontal: 11, backgroundColor: "rgba(75,132,139,0.34)", borderWidth: 1, borderColor: "rgba(255,225,164,0.38)", borderTopLeftRadius: 3, borderTopRightRadius: 10, borderBottomLeftRadius: 10, borderBottomRightRadius: 3 }, signatureText: { color: "#D7F0ED", fontSize: 8, fontWeight: "800", letterSpacing: 1.4 },
  footer: { flexShrink: 0, paddingVertical: 10, backgroundColor: "#0B2430", borderTopWidth: 1, borderColor: colors.whiteLine },
  scroll: { flexGrow: 1, paddingBottom: 24 }, content: { width: "100%", maxWidth: 1440, alignSelf: "center", padding: 28, gap: 20 }, contentCompact: { padding: 18, gap: 14 }
});
