import { NativeModules, Platform } from "react-native";

import { googleOAuth, isGoogleConfigured } from "@/config/env";

interface GoogleAuthBridge {
  signIn(webClientId: string): Promise<string>;
}

function bridge(): GoogleAuthBridge | undefined {
  return NativeModules.BhabhiGoogleAuth as GoogleAuthBridge | undefined;
}

export function isNativeGoogleAvailable(): boolean {
  return Platform.OS === "android" && isGoogleConfigured() && typeof bridge()?.signIn === "function";
}

export async function nativeGoogleIdToken(): Promise<string> {
  const native = bridge();
  if (!isNativeGoogleAvailable() || !native || !googleOAuth.webClientId) {
    throw new Error("Install the latest game update to use Google sign-in.");
  }
  const token = await native.signIn(googleOAuth.webClientId);
  if (!token) throw new Error("Google did not return a sign-in token. Try again.");
  return token;
}
