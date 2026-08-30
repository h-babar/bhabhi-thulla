import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const IDENTITY_KEY = "bhabhi-thulla.native.guest-identity.v1";

export interface NativeGuestIdentity {
  guestId: string;
  sessionId: string;
  username: string;
  avatar: string;
}

async function readStoredIdentity(): Promise<string | null> {
  if (Platform.OS === "web") {
    return globalThis.localStorage?.getItem(IDENTITY_KEY) ?? null;
  }
  return SecureStore.getItemAsync(IDENTITY_KEY);
}

async function writeStoredIdentity(value: string): Promise<void> {
  if (Platform.OS === "web") {
    globalThis.localStorage?.setItem(IDENTITY_KEY, value);
    return;
  }
  await SecureStore.setItemAsync(IDENTITY_KEY, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY
  });
}

export async function getGuestIdentity(): Promise<NativeGuestIdentity> {
  const stored = await readStoredIdentity();
  if (stored) {
    try {
      return JSON.parse(stored) as NativeGuestIdentity;
    } catch {
      // Replace malformed legacy identity below.
    }
  }

  const suffix = Crypto.randomUUID().slice(0, 4).toUpperCase();
  const identity: NativeGuestIdentity = {
    guestId: `android-${Crypto.randomUUID()}`,
    sessionId: Crypto.randomUUID(),
    username: `Player ${suffix}`,
    avatar: suffix.slice(0, 2)
  };
  await writeStoredIdentity(JSON.stringify(identity));
  return identity;
}
