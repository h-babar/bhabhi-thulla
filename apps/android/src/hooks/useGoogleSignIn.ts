import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Platform } from "react-native";

import { googleOAuth, isFirebaseConfigured, isGoogleConfigured } from "@/config/env";
import { exchangeGoogleIdToken, signInWithGooglePopup } from "@/services/firebase";
import { useNativeAuthStore } from "@/store/authStore";

WebBrowser.maybeCompleteAuthSession();

export function useGoogleSignIn() {
  const completeGoogleSignIn = useNativeAuthStore((state) => state.completeGoogleSignIn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [request, , promptAsync] = Google.useIdTokenAuthRequest({
    androidClientId: googleOAuth.androidClientId ?? "missing.apps.googleusercontent.com",
    webClientId: googleOAuth.webClientId ?? "missing.apps.googleusercontent.com"
  });
  const web = Platform.OS === "web";
  const configured = web ? isFirebaseConfigured() : isGoogleConfigured();

  const signIn = async () => {
    if (!configured || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const firebaseToken = web
        ? await signInWithGooglePopup()
        : await nativeFirebaseToken(promptAsync);
      await completeGoogleSignIn(firebaseToken, true);
    } catch (caught) {
      setError(googleError(caught));
    } finally {
      setBusy(false);
    }
  };

  return {
    configured,
    ready: web || Boolean(request),
    busy,
    error,
    signIn
  };
}

async function nativeFirebaseToken(promptAsync: () => Promise<any>): Promise<string> {
  const response = await promptAsync();
  if (response.type === "dismiss" || response.type === "cancel") throw new Error("Google sign-in was cancelled.");
  if (response.type !== "success") throw new Error("Google sign-in could not be completed.");
  const googleIdToken = response.params?.id_token;
  if (!googleIdToken) throw new Error("Google did not return a valid sign-in token.");
  return exchangeGoogleIdToken(googleIdToken);
}

function googleError(error: unknown): string {
  const message = error instanceof Error ? error.message : "Google sign-in could not be completed.";
  if (/popup-closed|cancelled-popup|cancelled/i.test(message)) return "Google sign-in was cancelled.";
  if (/popup-blocked/i.test(message)) return "Allow popups for this site, then try Google sign-in again.";
  if (/network/i.test(message)) return "Google sign-in could not reach the network.";
  return message;
}
