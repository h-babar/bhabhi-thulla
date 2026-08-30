import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import type { PropsWithChildren, ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, spacing, type } from "@/theme/tokens";

export function AppScreen({
  children,
  title,
  eyebrow,
  back = false,
  right,
  scroll = true
}: PropsWithChildren<{ title: string; eyebrow?: string; back?: boolean; right?: ReactNode; scroll?: boolean }>) {
  const router = useRouter();
  const content = <View style={styles.content}>{children}</View>;
  return (
    <LinearGradient colors={["#020806", "#06251b", "#020806"]} style={styles.screen}>
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <View style={styles.header}>
          {back ? (
            <Pressable accessibilityLabel="Go back" onPress={() => router.back()} style={styles.iconButton}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={colors.ivory} />
            </Pressable>
          ) : (
            <LinearGradient colors={[colors.emerald, colors.gold]} style={styles.logo}>
              <Text style={styles.logoText}>BT</Text>
            </LinearGradient>
          )}
          <View style={styles.heading}>
            {eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
            <Text numberOfLines={1} style={styles.title}>{title}</Text>
          </View>
          <View style={styles.right}>{right}</View>
        </View>
        {scroll ? <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>{content}</ScrollView> : content}
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  safe: { flex: 1 },
  header: { minHeight: 68, paddingHorizontal: spacing.md, flexDirection: "row", alignItems: "center", gap: 12 },
  logo: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  logoText: { color: colors.ink, fontWeight: "900", fontSize: 19 },
  iconButton: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.07)", borderWidth: 1, borderColor: colors.whiteLine },
  heading: { flex: 1 },
  eyebrow: { ...type.label, color: colors.gold, fontSize: 9 },
  title: { color: colors.ivory, fontSize: 23, fontWeight: "900" },
  right: { minWidth: 46, alignItems: "flex-end" },
  scroll: { flexGrow: 1, paddingBottom: 110 },
  content: { flex: 1, padding: spacing.md, gap: spacing.md }
});
