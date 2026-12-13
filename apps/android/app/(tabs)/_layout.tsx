import {useT} from "@/store/language";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Tabs, useRouter } from "expo-router";
import type { ComponentProps } from "react";
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/theme/tokens";

const icons: Record<string, ComponentProps<typeof MaterialCommunityIcons>["name"]> = { index: "home-variant", play: "cards-playing", social: "account-group", events: "trophy", profile: "account-circle" };
const accents: Record<string, string> = { index: "#A6F5DD", play: "#BCE4FF", social: "#B7E9EF", events: "#FFE09C", profile: "#D1DBFF" };
export default function TabsLayout() {
  const t=useT();
  const { width, height } = useWindowDimensions();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const landscape = width > height;
  const compact = landscape && height < 520;
  return <Tabs screenOptions={{ headerShown: false, tabBarPosition: landscape ? "left" : "bottom", sceneStyle: { backgroundColor: colors.ink } }} tabBar={props => <View style={[styles.bar, landscape ? [styles.rail, { width: compact ? 76 + insets.left : 100 + insets.left, paddingLeft: insets.left, paddingTop: Math.max(insets.top, compact ? 10 : 24), paddingBottom: Math.max(insets.bottom, 10) }] : [styles.bottom, { paddingBottom: Math.max(insets.bottom, 9) }]]}>
    <LinearGradient pointerEvents="none" colors={["#235B68", "#153A50", "#0D2B40"]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
    <View pointerEvents="none" style={styles.railLight} />
    {landscape && <View style={[styles.brand, compact && styles.brandCompact]}><Image accessible={false} source={require("../../assets/arena-crest-v5.png")} resizeMode="contain" style={{ width: compact ? Math.min(48, height * 0.125) : 60, height: compact ? Math.min(48, height * 0.125) : 60 }} />{!compact && <Text style={styles.brandText}>BT ARENA</Text>}</View>}
    <View style={landscape ? styles.links : styles.bottomLinks}>{props.state.routes.map((route, index) => {
      const active = props.state.index === index;
      const title = props.descriptors[route.key]?.options.title ?? route.name;
      return <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={t(String(title))} onPress={() => { const event = props.navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true }); if (!active && !event.defaultPrevented) props.navigation.navigate(route.name, route.params); }} style={({ pressed }) => [styles.item, compact && styles.itemCompact, !landscape && styles.bottomItem, active && styles.active, pressed && styles.pressed]}>
        <LinearGradient pointerEvents="none" colors={active ? ["#FFE9B1", "#D8B56E"] : ["rgba(90,158,174,0.22)", "rgba(20,61,80,0.24)"]} style={[StyleSheet.absoluteFill, styles.itemFace]} />
        {active && landscape && <View style={styles.indicator} />}<View style={[styles.iconGem, compact && styles.iconGemCompact, { borderColor: active ? "#B18C4D" : `${accents[route.name] ?? "#BCE4FF"}66`, backgroundColor: active ? "rgba(255,248,215,0.38)" : "rgba(8,40,57,0.58)" }]}><View pointerEvents="none" style={styles.gemLight} /><MaterialCommunityIcons name={icons[route.name] ?? "circle-outline"} size={compact ? 21 : 24} color={active ? "#36505A" : accents[route.name] ?? "#D3EBF3"} /></View><Text style={[styles.label, active && styles.activeLabel]}>{t(String(title))}</Text>
      </Pressable>;
    })}</View>
    {landscape && <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push("/settings")} style={({ pressed }) => [styles.settings, pressed && styles.pressed]}><View style={styles.settingsGem}><MaterialCommunityIcons name="cog" color="#C6E7E8" size={21} /></View>{!compact && <Text style={styles.label}>{t("Settings")}</Text>}</Pressable>}
  </View>}>
    <Tabs.Screen name="index" options={{ title: "Home" }} /><Tabs.Screen name="play" options={{ title: "Play" }} /><Tabs.Screen name="social" options={{ title: "Friends" }} /><Tabs.Screen name="events" options={{ title: "Events" }} /><Tabs.Screen name="profile" options={{ title: "Profile" }} />
  </Tabs>;
}
const styles = StyleSheet.create({
  bar: { backgroundColor: "#071C26", borderColor: "#426068" }, rail: { borderRightWidth: 1, alignItems: "center", justifyContent: "space-between" }, bottom: { borderTopWidth: 1, paddingTop: 8 }, railLight: { position: "absolute", top: 0, right: 0, bottom: 0, width: 1, backgroundColor: "rgba(171,239,224,0.27)" },
  brand: { alignItems: "center", gap: 6, marginBottom: 16 }, brandCompact: { marginBottom: 2 }, brandText: { color: "#FFE4AD", fontSize: 9, fontWeight: "800", letterSpacing: 1.7 },
  links: { flex: 1, width: "100%", justifyContent: "center", paddingHorizontal: 7, gap: 4 }, bottomLinks: { flexDirection: "row", justifyContent: "space-around", paddingHorizontal: 8, gap: 4 },
  item: { minHeight: 60, borderRadius: 12, alignItems: "center", justifyContent: "center", gap: 3, position: "relative", borderWidth: 1, borderColor: "rgba(136,201,210,0.19)", paddingVertical: 5 }, itemCompact: { minHeight: 48, paddingVertical: 3, gap: 1 }, itemFace: { borderRadius: 11 }, bottomItem: { flex: 1, minHeight: 54 }, active: { borderColor: "#FFDF9A", borderBottomWidth: 2, shadowColor: "#E8BB65", shadowOpacity: 0.15, shadowRadius: 7, elevation: 2 },
  iconGem: { width: 32, height: 32, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" }, iconGemCompact: { width: 27, height: 27, borderRadius: 8 }, gemLight: { position: "absolute", top: 1, left: 5, right: 5, height: 1, backgroundColor: "rgba(229,255,247,0.5)" },
  label: { color: "#CAE4EA", fontSize: 9, lineHeight: 12, fontWeight: "700" }, activeLabel: { color: "#294958", fontWeight: "900" }, indicator: { position: "absolute", width: 3, height: 20, borderRadius: 2, left: -6, backgroundColor: "#A5F2DC" },
  settings: { minHeight: 44, width: "100%", alignItems: "center", justifyContent: "center", gap: 4, marginTop: 3 }, settingsGem: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#7199A4", backgroundColor: "#215366" }, pressed: { opacity: 0.9, transform: [{ translateY: 1 }, { scale: 0.98 }] }
});
