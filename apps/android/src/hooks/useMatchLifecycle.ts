import NetInfo from "@react-native-community/netinfo";
import * as ScreenOrientation from "expo-screen-orientation";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";

import { useNativeGameStore } from "@/store/gameStore";

export function useMatchLifecycle(): void {
  const router = useRouter();
  const localMatch = useNativeGameStore((state) => state.localMatch);
  const setOffline = useNativeGameStore((state) => state.setOffline);
  const leaveMatchForNetworkIssue = useNativeGameStore((state) => state.leaveMatchForNetworkIssue);

  useEffect(() => {
    const keepAwakeTag = "bhabhi-thulla-active-match";
    if (Platform.OS !== "web") {
      void activateKeepAwakeAsync(keepAwakeTag);
      void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    }

    let offlineTimer: ReturnType<typeof setTimeout> | undefined;
    const updateNetwork = (offline: boolean) => {
      setOffline(offline);
      if (!offline) {
        if (offlineTimer) clearTimeout(offlineTimer);
        offlineTimer = undefined;
        return;
      }
      if (!offlineTimer) {
        offlineTimer = setTimeout(() => {
          leaveMatchForNetworkIssue();
          router.replace("/(tabs)");
        }, 30_000);
      }
    };
    const networkSubscription = localMatch ? undefined : NetInfo.addEventListener((network) => {
      updateNetwork(network.isConnected === false || network.isInternetReachable === false);
    });
    const appStateSubscription = localMatch ? undefined : AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void NetInfo.fetch().then((network) => {
          updateNetwork(network.isConnected === false || network.isInternetReachable === false);
        });
      }
    });

    return () => {
      networkSubscription?.();
      appStateSubscription?.remove();
      if (offlineTimer) clearTimeout(offlineTimer);
      if (Platform.OS !== "web") {
        deactivateKeepAwake(keepAwakeTag);
        void ScreenOrientation.unlockAsync();
      }
    };
  }, [leaveMatchForNetworkIssue, localMatch, router, setOffline]);
}
