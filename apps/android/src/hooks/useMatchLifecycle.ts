import NetInfo from "@react-native-community/netinfo";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";

import { useNativeGameStore } from "@/store/gameStore";

export function useMatchLifecycle(): void {
  const router = useRouter();
  const hasTable = useNativeGameStore(state => !!state.roomState);
  const localMatch = useNativeGameStore((state) => state.localMatch);
  const setOffline = useNativeGameStore((state) => state.setOffline);
  const leaveMatchForNetworkIssue = useNativeGameStore((state) => state.leaveMatchForNetworkIssue);

  useEffect(() => {
    if (!hasTable) return;
    let disposed = false;
    const keepAwakeTag = "bhabhi-thulla-active-match";
    if (Platform.OS !== "web") void activateKeepAwakeAsync(keepAwakeTag);

    let offlineTimer: ReturnType<typeof setTimeout> | undefined;
    const updateNetwork = (offline: boolean) => {
      if (disposed) return;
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
      disposed = true;
      networkSubscription?.();
      appStateSubscription?.remove();
      if (offlineTimer) clearTimeout(offlineTimer);
      if (Platform.OS !== "web") deactivateKeepAwake(keepAwakeTag);
    };
  }, [hasTable, leaveMatchForNetworkIssue, localMatch, router, setOffline]);
}
