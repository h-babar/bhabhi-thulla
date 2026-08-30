import { useNetInfo } from "@react-native-community/netinfo";
import { useCallback, useEffect, useRef, useState } from "react";

import { useNativeAuthStore } from "@/store/authStore";
import { useNativeGameStore } from "@/store/gameStore";

export type StartupPhase =
  | "booting"
  | "restoring-session"
  | "connecting"
  | "checking-active-match"
  | "error";

export type StartupDestination = "auth" | "home" | null;

export function useAppBootstrap() {
  const initializeAuth = useNativeAuthStore((state) => state.initialize);
  const initializeRealtime = useNativeGameStore((state) => state.initializeRealtime);
  const findActiveGame = useNativeGameStore((state) => state.findActiveGame);
  const setOffline = useNativeGameStore((state) => state.setOffline);
  const netInfo = useNetInfo();
  const isConnected = useRef(netInfo.isConnected);
  const [phase, setPhase] = useState<StartupPhase>("booting");
  const [destination, setDestination] = useState<StartupDestination>(null);
  const [slow, setSlow] = useState(false);
  const [stalled, setStalled] = useState(false);
  const [error, setError] = useState<string>();
  const runId = useRef(0);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  useEffect(() => {
    isConnected.current = netInfo.isConnected;
  }, [netInfo.isConnected]);

  const start = useCallback(() => {
    const id = ++runId.current;
    clearTimers();
    setDestination(null);
    setPhase("restoring-session");
    setSlow(false);
    setStalled(false);
    setError(undefined);
    timers.current = [
      setTimeout(() => { if (runId.current === id) setSlow(true); }, 6_000),
      setTimeout(() => { if (runId.current === id) setStalled(true); }, 10_000)
    ];
    const minimumSplashTime = delay(5_000);

    void (async () => {
      try {
        await waitForAuthHydration();
        const authTask = initializeAuth();
        await Promise.race([authTask, waitForInitializedAuth()]);
        if (runId.current !== id) return;

        const authStatus = useNativeAuthStore.getState().status;
        if (isConnected.current === false) {
          setOffline(true);
          await minimumSplashTime;
          if (runId.current !== id) return;
          clearTimers();
          setDestination(authStatus === "guest" || authStatus === "registered" ? "home" : "auth");
          return;
        }

        setPhase("connecting");
        await Promise.race([initializeRealtime(), delay(900)]);
        if (runId.current !== id) return;

        if (authStatus === "guest" || authStatus === "registered") {
          setPhase("checking-active-match");
          await Promise.race([findActiveGame(), delay(650)]);
        }
        if (runId.current !== id) return;

        await minimumSplashTime;
        if (runId.current !== id) return;
        clearTimers();
        setDestination(authStatus === "guest" || authStatus === "registered" ? "home" : "auth");
      } catch {
        if (runId.current !== id) return;
        await minimumSplashTime;
        if (runId.current !== id) return;
        setPhase("error");
        setSlow(false);
        setStalled(true);
        setError("Couldn't connect to Bhabhi Thulla. Check your connection and try again.");
      }
    })();
  }, [clearTimers, findActiveGame, initializeAuth, initializeRealtime, setOffline]);

  useEffect(() => {
    start();
    return () => {
      runId.current += 1;
      clearTimers();
    };
  }, [clearTimers, start]);

  const continueOffline = useCallback(() => {
    runId.current += 1;
    clearTimers();
    setOffline(true);
    const status = useNativeAuthStore.getState().status;
    setDestination(status === "guest" || status === "registered" ? "home" : "auth");
  }, [clearTimers, setOffline]);

  return {
    phase,
    destination,
    slow,
    stalled,
    error,
    message: startupMessage(phase, slow),
    retry: start,
    continueOffline
  };
}

function startupMessage(phase: StartupPhase, slow: boolean): string {
  if (phase === "error") return "Connection needs your attention.";
  if (slow) return "Still connecting...";
  if (phase === "restoring-session") return "Loading your profile...";
  if (phase === "connecting") return "Connecting to the arena...";
  if (phase === "checking-active-match") return "Checking your table...";
  return "Preparing your table...";
}

async function waitForAuthHydration(): Promise<void> {
  if (useNativeAuthStore.persist.hasHydrated()) return;
  await new Promise<void>((resolve) => {
    const unsubscribe = useNativeAuthStore.persist.onFinishHydration(() => {
      unsubscribe();
      resolve();
    });
  });
}

async function waitForInitializedAuth(): Promise<void> {
  if (useNativeAuthStore.getState().initialized) return;
  await new Promise<void>((resolve) => {
    const unsubscribe = useNativeAuthStore.subscribe((state) => {
      if (!state.initialized) return;
      unsubscribe();
      resolve();
    });
  });
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
