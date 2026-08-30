import "react-native-gesture-handler";
import "react-native-reanimated";

import * as SystemUI from "expo-system-ui";
import * as NativeSplashScreen from "expo-splash-screen";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect } from "react";
import { type LayoutChangeEvent, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { colors } from "@/theme/tokens";
import { useNotificationRouting } from "@/hooks/useNotificationRouting";

void NativeSplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useNotificationRouting();
  const onRootLayout = useCallback((_event: LayoutChangeEvent) => {
    void NativeSplashScreen.hideAsync();
  }, []);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.ink);
  }, []);

  return (
    <GestureHandlerRootView onLayout={onRootLayout} style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="light" hidden={false} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.ink },
            animation: "fade"
          }}
        >
          <Stack.Screen name="index" options={{ orientation: "default" }} />
          <Stack.Screen name="auth" options={{ orientation: "default", gestureEnabled: false }} />
          <Stack.Screen name="(tabs)" options={{ orientation: "default", gestureEnabled: false }} />
          <Stack.Screen name="lobby" options={{ orientation: "default" }} />
          <Stack.Screen name="settings" options={{ orientation: "default" }} />
          <Stack.Screen name="edit-profile" options={{ orientation: "default" }} />
          <Stack.Screen name="rules" options={{ orientation: "default" }} />
          <Stack.Screen name="join/[code]" options={{ orientation: "default" }} />
          <Stack.Screen name="event/[id]" options={{ orientation: "default" }} />
          <Stack.Screen name="results" options={{ orientation: "portrait" }} />
          <Stack.Screen
            name="match"
            options={{
              orientation: "landscape",
              gestureEnabled: false,
              animation: "fade"
            }}
          />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.ink } });
