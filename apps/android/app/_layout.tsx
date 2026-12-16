import {observeErrors} from "@/store/diagnostics";
import { observeHighlights } from "@/store/highlights";
import "react-native-gesture-handler";
import "react-native-reanimated";
import {useClubAccount} from "@/store/club";

import * as SystemUI from "expo-system-ui";
import * as ScreenOrientation from "expo-screen-orientation";
import { NavigationBar } from "expo-navigation-bar";
import * as NativeSplashScreen from "expo-splash-screen";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef } from "react";
import { Platform, type LayoutChangeEvent, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { observeOfflineRewards } from "@/store/offlineWallet";
import { colors } from "@/theme/tokens";
import { useNotificationRouting } from "@/hooks/useNotificationRouting";
import { EventProgressObserver } from "@/components/events/EventProgressObserver";

if (Platform.OS === "android") NativeSplashScreen.setOptions({fade:true,duration:390});
void NativeSplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useNotificationRouting();
  useClubAccount();
  useEffect(observeOfflineRewards, []);
  useEffect(observeErrors,[]);
  useEffect(observeHighlights, []);
  const splashHandled=useRef(false);
  const onRootLayout = useCallback((_event: LayoutChangeEvent) => {
    if(splashHandled.current)return;
    splashHandled.current=true;
    // Let the first React frame reach the compositor before fading the native cover.
    requestAnimationFrame(()=>requestAnimationFrame(()=>void NativeSplashScreen.hideAsync()));
  }, []);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.ink);
    if (Platform.OS !== "web") {
      void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
      if (Platform.OS === "android") NavigationBar.setHidden(true);
    }
  }, []);

  return (
    <GestureHandlerRootView onLayout={onRootLayout} style={styles.root}>
      <SafeAreaProvider>
        <EventProgressObserver />
        <StatusBar style="light" hidden />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.ink },
            animation: "fade",
            orientation: "landscape",
            statusBarHidden: true,
            navigationBarHidden: true
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="auth" options={{ gestureEnabled: false }} />
          <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
          <Stack.Screen name="lobby" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="rankings" />
          <Stack.Screen name="edit-profile" />
          <Stack.Screen name="rules" />
          <Stack.Screen name="join/[code]" />
          <Stack.Screen name="event/[id]" />
          <Stack.Screen name="results" />
          <Stack.Screen
            name="match"
            options={{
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
