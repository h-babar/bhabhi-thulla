import { useRef, useState } from "react";
import { Platform } from "react-native";

import { isFirebaseConfigured } from "@/config/env";
import { exchangeGoogleIdToken, signInWithGooglePopup } from "@/services/firebase";
import { isNativeGoogleAvailable, nativeGoogleIdToken } from "@/services/nativeGoogle";
import { useNativeAuthStore } from "@/store/authStore";

export function useGoogleSignIn() {
  const completeGoogleSignIn = useNativeAuthStore((state) => state.completeGoogleSignIn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);
  const web = Platform.OS === "web";
  const configured = web ? isFirebaseConfigured() : isNativeGoogleAvailable();

  const signIn = async () => {
    if (!configured || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const firebaseToken = web
        ? await signInWithGooglePopup()
        : await exchangeGoogleIdToken(await nativeGoogleIdToken());
      if (!await completeGoogleSignIn(firebaseToken, true)) {
        throw new Error(useNativeAuthStore.getState().error ?? "Your game profile could not be loaded. Try again.");
      }
    } catch (caught) {
      setError(googleError(caught));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return {
    configured,
    ready: configured,
    busy,
    error,
    signIn
  };
}

function googleError(error: unknown): string {
  const message = error instanceof Error ? error.message : "Google sign-in could not be completed.";
  if (/popup-closed|cancelled-popup|cancelled/i.test(message)) return "Google sign-in was cancelled.";
  if (/popup-blocked/i.test(message)) return "Allow popups for this site, then try Google sign-in again.";
  if (/network/i.test(message)) return "Google sign-in could not reach the network.";
  return message;
}
