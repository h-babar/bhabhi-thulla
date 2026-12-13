import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";

function load(file, dependencies, globals = {}) {
  const source = readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true
  } }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(compiled, { module, exports: module.exports, console, setTimeout, clearTimeout,
    AbortController, ...globals, require: name => {
      assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency ${name}`);
      return dependencies[name];
    }
  });
  return module.exports;
}

function session() {
  const storage = new Map();
  const tokenCalls = [];
  const auth = { authStateReady: async () => {}, currentUser: {
    uid: "player-1", getIdToken: async force => { tokenCalls.push(force); return force ? "refreshed" : "valid"; }
  } };
  let failWrite = false;
  let persistence;
  const sdk = {
    getAuth: () => auth,
    initializeAuth: (_app, options) => { persistence = options.persistence; return auth; },
    getReactNativePersistence: adapter => adapter,
    GoogleAuthProvider: { credential: value => value },
    signOut: async () => { auth.currentUser = null; }
  };
  const api = load("services/firebase.ts", {
    "firebase/app": { getApps: () => [], initializeApp: () => ({}) },
    "firebase/auth": sdk,
    "expo-crypto": { CryptoDigestAlgorithm: { SHA256: "SHA256" }, randomUUID,
      digestStringAsync: async (_algorithm, text) => createHash("sha256").update(text).digest("hex") },
    "expo-secure-store": { WHEN_UNLOCKED_THIS_DEVICE_ONLY: "device",
      getItemAsync: async key => storage.get(key) ?? null,
      setItemAsync: async (key, value) => {
        assert.match(key, /^[\w.-]+$/);
        assert.ok(Buffer.byteLength(value) < 2048);
        if (failWrite && key.endsWith(".1")) throw new Error("write interrupted");
        storage.set(key, value);
      },
      deleteItemAsync: async key => { storage.delete(key); }
    },
    "react-native": { Platform: { OS: "android" } },
    "@/config/env": { firebaseConfig: {}, isFirebaseConfigured: () => true }
  });
  return { api, auth, storage, tokenCalls, fail: () => { failWrite = true; }, get persistence() { return persistence; } };
}

test("refreshable Firebase user is stored in encrypted chunks with valid native keys", async () => {
  const state = session();
  const key = "firebase:authUser:public-key:[DEFAULT]";
  const value = JSON.stringify({ refreshToken: "test-refresh-token", displayName: "👑王".repeat(1000) });
  await state.api.firebaseSecureStorage.setItem(key, value);
  assert.equal(await state.api.firebaseSecureStorage.getItem(key), value);
  assert.ok(state.storage.size > 5);
  await state.api.getFreshFirebaseToken();
  assert.equal(state.persistence, state.api.firebaseSecureStorage);
  await state.api.firebaseSecureStorage.removeItem(key);
  assert.equal(state.storage.size, 0);
});

test("interrupted secure write preserves the previous complete session", async () => {
  const state = session();
  await state.api.firebaseSecureStorage.setItem("session", "previous");
  state.fail();
  await assert.rejects(state.api.firebaseSecureStorage.setItem("session", "new".repeat(1000)), /interrupted/);
  assert.equal(await state.api.firebaseSecureStorage.getItem("session"), "previous");
  assert.equal(state.storage.size, 2);
});

test("token refresh checks the user and logout clears the refreshable Firebase session", async () => {
  const state = session();
  assert.equal(await state.api.getFreshFirebaseToken(false, "player-1"), "valid");
  assert.equal(await state.api.getFreshFirebaseToken(true, "player-1"), "refreshed");
  assert.deepEqual(state.tokenCalls, [false, true]);
  await assert.rejects(state.api.getFreshFirebaseToken(false, "different-player"), /session changed/);
  await state.api.signOutFirebaseSession();
  assert.equal(await state.api.getFreshFirebaseToken(), undefined);
});

test("account API refreshes once on 401 and never transmits its stale caller token", async () => {
  const requests = [];
  const forceValues = [];
  const api = load("services/api.ts", {
    "@/config/env": { API_URL: "https://game.invalid" },
    "@/services/firebase": {
      getFirebaseSessionUserId: async () => "player-1",
      getFreshFirebaseToken: async force => { forceValues.push(force); return force ? "fresh" : "current"; }
    }
  }, { fetch: async (_url, options) => {
    requests.push(options);
    return { ok: requests.length > 1, status: requests.length > 1 ? 200 : 401,
      json: async () => requests.length > 1 ? { profile: { id: "player-1" } } : { error: "expired" } };
  } });
  assert.equal((await api.loadMyProfile("stale-cached-token")).profile.id, "player-1");
  assert.deepEqual(forceValues, [false, true]);
  assert.deepEqual(requests.map(request => request.headers.Authorization), ["Bearer current", "Bearer fresh"]);
});

test("account API rejects a missing session without sending the cached token", async () => {
  const api = load("services/api.ts", {
    "@/config/env": { API_URL: "https://game.invalid" },
    "@/services/firebase": { getFirebaseSessionUserId: async () => undefined }
  }, { fetch: () => { throw new Error("must not fetch"); } });
  await assert.rejects(api.loadMyProfile("stale"), /Sign in with Google/);
});

test("native Google adapter calls the installed Android account picker with the Web client ID", async () => {
  const calls = [];
  const api = load("services/nativeGoogle.ts", {
    "react-native": { Platform: { OS: "android" }, NativeModules: { BhabhiGoogleAuth: {
      signIn: async id => { calls.push(id); return "native-google-token"; }
    } } },
    "@/config/env": { googleOAuth: { webClientId: "configured-web-client" }, isGoogleConfigured: () => true }
  });
  assert.equal(api.isNativeGoogleAvailable(), true);
  assert.equal(await api.nativeGoogleIdToken(), "native-google-token");
  assert.deepEqual(calls, ["configured-web-client"]);
});

function authStore({ userId = "firebase-user", exchange } = {}) {
  const secure = new Map([["bhabhi-thulla.android.firebase-token.v1", "expired-cache"]]);
  const requests = [];
  let signedOut = 0;
  const create = () => initializer => {
    let state;
    const store = selector => selector(state);
    store.getState = () => state;
    store.setState = patch => { state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) }; };
    state = initializer(store.setState, store.getState, store);
    return store;
  };
  const profile = { id: "profile-1", providerUserId: "firebase-user", displayName: "Player" };
  const api = load("store/authStore.ts", {
    "@react-native-async-storage/async-storage": {},
    "@getaway-cards/shared": { DEFAULT_PLAYER_AUDIO_PREFERENCES: {} },
    "expo-crypto": { randomUUID },
    "expo-secure-store": { getItemAsync: async key => secure.get(key),
      setItemAsync: async (key, value) => { secure.set(key, value); }, deleteItemAsync: async key => { secure.delete(key); } },
    "react-native": { Platform: { OS: "android" } },
    zustand: { create },
    "zustand/middleware": { persist: initializer => initializer, createJSONStorage: () => ({}) },
    "@/services/firebase": { getFirebaseSessionUserId: async () => userId,
      getFreshFirebaseToken: async (_force, expected) => { assert.equal(expected, "firebase-user"); return "refreshed-token"; },
      isFirebaseSessionError: () => false, signOutFirebaseSession: async () => { signedOut++; } },
    "@/services/api": { loadMyProfile: async token => { requests.push(token); return { profile }; },
      exchangeGoogleToken: exchange ?? (async () => ({ profile })) }
  });
  return { ...api, profile, requests, get signedOut() { return signedOut; } };
}

test("app restart restores the matching Firebase user and refreshes before loading the profile", async () => {
  const state = authStore();
  state.useNativeAuthStore.setState({ profile: state.profile });
  await state.useNativeAuthStore.getState().initialize();
  assert.equal(state.useNativeAuthStore.getState().status, "registered");
  assert.equal(state.useNativeAuthStore.getState().authToken, "refreshed-token");
  assert.deepEqual(state.requests, ["refreshed-token"]);
});

test("a cached profile cannot sign in as a different restored Firebase user", async () => {
  const state = authStore({ userId: "different-user" });
  state.useNativeAuthStore.setState({ profile: state.profile });
  await state.useNativeAuthStore.getState().initialize();
  assert.equal(state.useNativeAuthStore.getState().status, "choice");
  assert.equal(state.useNativeAuthStore.getState().authToken, undefined);
  assert.deepEqual(state.requests, []);
});

test("logout invalidates an unfinished server sign-in and clears Firebase persistence", async () => {
  let complete;
  const state = authStore({ exchange: () => new Promise(resolve => { complete = resolve; }) });
  const signingIn = state.useNativeAuthStore.getState().completeGoogleSignIn("google-token");
  await state.useNativeAuthStore.getState().logout();
  complete({ profile: state.profile });
  assert.equal(await signingIn, false);
  assert.equal(state.useNativeAuthStore.getState().status, "choice");
  assert.equal(state.useNativeAuthStore.getState().profile, undefined);
  assert.equal(state.signedOut, 1);
});
