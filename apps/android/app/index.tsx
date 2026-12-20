import {useContext} from "react";
import {Teen,PracticeHome} from "@/components/PlayerAccess";
import { Redirect } from "expo-router";

import { StartupScreen } from "@/components/startup/StartupScreen";
import { useAppBootstrap } from "@/hooks/useAppBootstrap";
import { useNativeAuthStore } from "@/store/authStore";

export default function LaunchRoute() {
  return useContext(Teen)?<PracticeHome/>:<Launch/>;
}
function Launch(){
  const bootstrap = useAppBootstrap();
  const reducedMotion = useNativeAuthStore((state) => state.profile?.preferences.reducedMotion ?? state.guest?.preferences.reducedMotion ?? false);
  if (bootstrap.destination === "auth") return <Redirect href="/auth" />;
  if (bootstrap.destination === "home") return <Redirect href="/(tabs)" />;
  return (
    <StartupScreen
      phase={bootstrap.phase}
      message={bootstrap.message}
      slow={bootstrap.slow}
      stalled={bootstrap.stalled}
      error={bootstrap.error}
      reducedMotion={reducedMotion}
      onRetry={bootstrap.retry}
      onContinueOffline={bootstrap.continueOffline}
    />
  );
}
