import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import type { ComponentProps } from "react";
import { useWindowDimensions } from "react-native";

import { colors } from "@/theme/tokens";

const icons: Record<string, ComponentProps<typeof MaterialCommunityIcons>["name"]> = { index: "home-variant-outline", play: "cards-playing-spade-multiple-outline", social: "account-group-outline", events: "trophy-outline", profile: "account-circle-outline" };

export default function TabsLayout() {
  const { width, height } = useWindowDimensions();
  const shortLandscape = width > height && height < 500;
  const barHeight = shortLandscape ? 56 : 72;
  return <Tabs screenOptions={({ route }) => ({
    headerShown: false,
    tabBarActiveTintColor: colors.emerald,
    tabBarInactiveTintColor: "#84948c",
    tabBarActiveBackgroundColor: "rgba(56,226,159,0.07)",
    tabBarStyle: { position: "absolute", height: barHeight, paddingTop: shortLandscape ? 3 : 8, paddingBottom: shortLandscape ? 3 : 9, backgroundColor: "rgba(2,8,6,0.97)", borderTopColor: "rgba(232,196,90,0.22)" },
    tabBarItemStyle: { minHeight: 48, borderRadius: shortLandscape ? 12 : 18 },
    tabBarLabelStyle: { fontSize: shortLandscape ? 7 : 10, fontWeight: "900", letterSpacing: 0.35 },
    tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name={icons[route.name] ?? "circle-outline"} size={shortLandscape ? 20 : size} color={color} />
  })}>
    <Tabs.Screen name="index" options={{ title: "Home" }} />
    <Tabs.Screen name="play" options={{ title: "Play" }} />
    <Tabs.Screen name="social" options={{ title: "Social" }} />
    <Tabs.Screen name="events" options={{ title: "Events" }} />
    <Tabs.Screen name="profile" options={{ title: "Profile" }} />
  </Tabs>;
}
