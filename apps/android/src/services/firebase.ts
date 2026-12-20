import { getApp, getApps, initializeApp } from "firebase/app";
import * as FirebaseAuth from "firebase/auth";
import { getAuth, GoogleAuthProvider, initializeAuth, signInWithCredential, signInWithPopup, signOut, type Auth, type Persistence } from "firebase/auth";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { firebaseConfig, isFirebaseConfigured } from "@/config/env";

interface StoredChunks { version: 1; generation: string; count: number }
let authInstance: Auth | undefined;

async function storageKey(key: string) {
  // Firebase's keys contain punctuation not accepted by Android SecureStore.
  return `bhabhi.firebase.${await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, key)}`;
}

async function chunkManifest(key: string): Promise<StoredChunks | undefined> {
  const value = await SecureStore.getItemAsync(key);
  if (!value) return;
  try {
    const parsed = JSON.parse(value) as StoredChunks;
    if (parsed.version === 1 && /^[a-zA-Z0-9-]+$/.test(parsed.generation)
      && Number.isInteger(parsed.count) && parsed.count > 0 && parsed.count <= 128) return parsed;
  } catch { /* Ignore a malformed persistence pointer. */ }
}

async function removeChunks(key: string, manifest?: StoredChunks) {
  if (!manifest) return;
  await Promise.all(Array.from({ length: manifest.count }, (_, index) =>
    SecureStore.deleteItemAsync(`${key}.${manifest.generation}.${index}`)));
}

// Store the refreshable Firebase user in encrypted native storage. Each chunk
// stays small even for Unicode names; commit a new pointer only after all
// chunks are written, so an interrupted write preserves the previous user.
export const firebaseSecureStorage = {
  async getItem(key: string): Promise<string | null> {
    const encoded = await storageKey(key);
    const manifest = await chunkManifest(encoded);
    if (!manifest) return null;
    const chunks = await Promise.all(Array.from({ length: manifest.count }, (_, index) =>
      SecureStore.getItemAsync(`${encoded}.${manifest.generation}.${index}`)));
    return chunks.some(value => value === null) ? null : chunks.join("");
  },
  async setItem(key: string, value: string): Promise<void> {
    const encoded = await storageKey(key);
    const previous = await chunkManifest(encoded);
    const characters = Array.from(value);
    const chunks: string[] = [];
    for (let index = 0; index < characters.length; index += 400) chunks.push(characters.slice(index, index + 400).join(""));
    if (!chunks.length) chunks.push("");
    if (chunks.length > 128) throw new Error("The sign-in session is too large to save securely.");
    const manifest: StoredChunks = { version: 1, generation: Crypto.randomUUID(), count: chunks.length };
    try {
      const writes = await Promise.allSettled(chunks.map((chunk, index) => SecureStore.setItemAsync(`${encoded}.${manifest.generation}.${index}`, chunk, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY
      })));
      const failed = writes.find(result => result.status === "rejected");
      if (failed?.status === "rejected") throw failed.reason;
      await SecureStore.setItemAsync(encoded, JSON.stringify(manifest), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    } catch (error) {
      await removeChunks(encoded, manifest).catch(() => undefined);
      throw error;
    }
    await removeChunks(encoded, previous).catch(() => undefined);
  },
  async removeItem(key: string): Promise<void> {
    const encoded = await storageKey(key);
    const previous = await chunkManifest(encoded);
    await SecureStore.deleteItemAsync(encoded);
    await removeChunks(encoded, previous).catch(() => undefined);
  }
};

export async function exchangeGoogleIdToken(googleIdToken: string): Promise<string> {
  if (!isFirebaseConfigured()) throw new Error("Google sign-in is not configured for this build.");
  const auth = firebaseAuth();
  const credential = GoogleAuthProvider.credential(googleIdToken);
  const result = await signInWithCredential(auth, credential);
  return result.user.getIdToken(true);
}

export async function signInWithGooglePopup(): Promise<string> {
  if (!isFirebaseConfigured()) throw new Error("Google sign-in is not configured for this build.");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const result = await signInWithPopup(firebaseAuth(), provider);
  return result.user.getIdToken(true);
}

function firebaseAuth(): Auth {
  if (authInstance) return authInstance;
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  if (Platform.OS === "web") return authInstance = getAuth(app);
  // The installed SDK exports this on its RN entry point; its common web
  // declarations omit it, hence the narrowly typed namespace extension.
  const nativeAuth = FirebaseAuth as typeof FirebaseAuth & {
    getReactNativePersistence: (storage: typeof firebaseSecureStorage) => Persistence;
  };
  authInstance = initializeAuth(app, { persistence: nativeAuth.getReactNativePersistence(firebaseSecureStorage) });
  return authInstance;
}

export async function getFirebaseSessionUserId(): Promise<string | undefined> {
  if (!isFirebaseConfigured()) return;
  const auth = firebaseAuth();
  await auth.authStateReady();
  return auth.currentUser?.uid;
}

export async function hasRestoredFirebaseUser(): Promise<boolean> {
  return Boolean(await getFirebaseSessionUserId());
}

export async function getFreshFirebaseToken(forceRefresh = false, expectedUserId?: string): Promise<string | undefined> {
  if (!isFirebaseConfigured()) return;
  const auth = firebaseAuth();
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return;
  if (expectedUserId && user.uid !== expectedUserId) throw new Error("Your sign-in session changed. Try again.");
  const token = await user.getIdToken(forceRefresh);
  if (auth.currentUser?.uid !== user.uid) throw new Error("Your sign-in session changed. Try again.");
  return token;
}

export async function signOutFirebaseSession(): Promise<void> {
  if (isFirebaseConfigured()) await signOut(firebaseAuth());
}

export function isFirebaseSessionError(error: unknown): boolean {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  return ["auth/user-disabled", "auth/user-token-expired", "auth/invalid-user-token"].includes(code);
}

export async function deleteSignIn(){
 const user=firebaseAuth().currentUser;
 if(!user)throw Error("No signed-in account");
 await FirebaseAuth.deleteUser(user);
}
