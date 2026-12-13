import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  DailyRewardRecord,
  DailyRewardStatus,
  GuestProgressTransfer,
  PlayerPreferences,
  PlayerProfile,
  PlayerStats,
  UpdatePlayerProfileInput
} from "@getaway-cards/shared";
import {
  claimDailyReward as calculateDailyReward,
  DEFAULT_PLAYER_AUDIO_PREFERENCES,
  getDailyRewardStatus
} from "@getaway-cards/shared";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import {
  claimDailyReward,
  exchangeGoogleToken,
  loadDailyReward,
  mergeGuestProgress,
  updateMyProfile
} from "@/services/api";
import { getFirebaseSessionUserId, getFreshFirebaseToken, isFirebaseSessionError, signOutFirebaseSession } from "@/services/firebase";

const TOKEN_KEY = "bhabhi-thulla.android.firebase-token.v1";
let authRevision = 0;

export type NativeAuthStatus =
  | "initializing"
  | "choice"
  | "guest"
  | "authenticating"
  | "registered"
  | "error";

export interface NativeGuestProfile {
  id: string;
  displayName: string;
  avatarId: string;
  coins: number;
  stats: PlayerStats;
  preferences: PlayerPreferences;
  dailyRewards: DailyRewardRecord;
  createdAt: number;
}

interface NativeAuthStore {
  paidFees?: Record<string,number>;
  offlineWallets: Record<string, import("@/game/offlineRewards").OfflineWallet>;
  initialized: boolean;
  status: NativeAuthStatus;
  guest?: NativeGuestProfile;
  profile?: PlayerProfile;
  authToken?: string;
  dailyReward?: DailyRewardStatus;
  loading: boolean;
  error?: string;
  eventsGuestMerges: Array<{ guestId: string; profileId: string }>;
  initialize: () => Promise<void>;
  continueAsGuest: (displayName: string, avatarId?: string) => Promise<boolean>;
  completeGoogleSignIn: (firebaseToken: string, mergeGuest?: boolean) => Promise<boolean>;
  updateProfile: (input: UpdatePlayerProfileInput) => Promise<boolean>;
  updateGuestPreferences: (preferences: Partial<PlayerPreferences>) => void;
  refreshReward: () => Promise<void>;
  claimReward: () => Promise<number>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useNativeAuthStore = create<NativeAuthStore>()(
  persist(
    (set, get) => ({
      initialized: false,
      status: "initializing",
      loading: false,
      eventsGuestMerges: [], offlineWallets: {},
      initialize: async () => {
        const revision = authRevision;
        const token = await readSecureToken();
        const cached = get().profile;
        let userId: string | undefined;
        try { userId = await getFirebaseSessionUserId(); } catch { /* Native storage may be unavailable while locked. */ }
        if (revision !== authRevision) return;
        if (userId && cached?.providerUserId === userId) {
          set({ initialized: true, status: "registered", authToken: token });
          try {
            const currentToken = await refreshNativeAuthToken();
            if (currentToken) {
              const response = await loadMyProfileSafe(currentToken);
              if (revision === authRevision && response?.profile) set({ profile: response.profile });
            }
          } catch (error) {
            if (revision === authRevision && isFirebaseSessionError(error)) {
              set({ status: get().guest ? "guest" : "choice", authToken: undefined, error: "Sign in with Google to restore your account." });
            }
          }
          return;
        }
        await writeSecureToken(undefined);
        set({
          initialized: true,
          status: get().guest ? "guest" : "choice",
          authToken: undefined
        });
      },
      continueAsGuest: async (displayName, avatarId = "avatar_01") => {
        const cleaned = cleanName(displayName);
        if (cleaned.length < 2) {
          set({ error: "Enter a name with at least two characters." });
          return false;
        }
        authRevision++;
        await signOutFirebaseSession();
        const guest = get().guest ?? createGuest(cleaned, avatarId);
        set({
          guest: { ...guest, displayName: cleaned, avatarId },
          status: "guest",
          initialized: true,
          profile: undefined,
          authToken: undefined,
          error: undefined
        });
        await writeSecureToken(undefined);
        return true;
      },
      completeGoogleSignIn: async (firebaseToken, shouldMerge = true) => {
        const revision = ++authRevision;
        set({ loading: true, status: "authenticating", error: undefined });
        try {
          let response = await exchangeGoogleToken(firebaseToken);
          if (revision !== authRevision) return false;
          if (!response.profile) throw new Error(response.error ?? "Your profile could not be loaded.");
          if (shouldMerge && get().guest) {
            const merged = await mergeGuestProgress(firebaseToken, guestTransfer(get().guest!));
            if (revision !== authRevision) return false;
            if (merged.profile) response = merged;
          }
          await writeSecureToken(firebaseToken);
          if (revision !== authRevision) return false;
          const convertedGuestId = shouldMerge ? get().guest?.id : undefined;
          const mergeReceipt = convertedGuestId && response.profile ? { guestId: convertedGuestId, profileId: response.profile.id } : undefined;
          set({
            profile: response.profile,
            guest: shouldMerge ? undefined : get().guest,
            authToken: firebaseToken,
            status: "registered",
            eventsGuestMerges: mergeReceipt ? [...get().eventsGuestMerges.filter(item => item.guestId !== mergeReceipt.guestId || item.profileId !== mergeReceipt.profileId), mergeReceipt] : get().eventsGuestMerges,
            initialized: true,
            loading: false,
            error: undefined
          });
          return true;
        } catch (error) {
          if (revision !== authRevision) return false;
          set({
            status: get().guest ? "guest" : "choice",
            loading: false,
            error: errorMessage(error)
          });
          return false;
        }
      },
      updateProfile: async (input) => {
        const token = get().authToken;
        if (!token) return false;
        set({ loading: true, error: undefined });
        try {
          const response = await updateMyProfile(token, input);
          if (!response.profile) throw new Error(response.error ?? "Profile update failed.");
          set({ profile: response.profile, loading: false });
          return true;
        } catch (error) {
          set({ loading: false, error: errorMessage(error) });
          return false;
        }
      },
      updateGuestPreferences: (preferences) => set((state) => state.guest ? ({
        guest: { ...state.guest, preferences: { ...state.guest.preferences, ...preferences } }
      }) : state),
      refreshReward: async () => {
        const guest = get().guest;
        if (get().status === "guest" && guest) {
          set({ dailyReward: getDailyRewardStatus(guest.dailyRewards) });
          return;
        }
        const token = get().authToken;
        if (!token) return;
        try {
          const response = await loadDailyReward(token);
          set({ dailyReward: response.status, profile: response.profile ?? get().profile });
        } catch (error) {
          set({ error: errorMessage(error) });
        }
      },
      claimReward: async () => {
        const guest = get().guest;
        if (get().status === "guest" && guest) {
          const result = calculateDailyReward(guest.dailyRewards);
          set({
            guest: {
              ...guest,
              coins: guest.coins + result.awardedCoins,
              dailyRewards: result.record
            },
            dailyReward: result.status
          });
          return result.awardedCoins;
        }
        const token = get().authToken;
        if (!token || get().loading) return 0;
        set({ loading: true });
        try {
          const response = await claimDailyReward(token);
          set({
            dailyReward: response.status,
            profile: response.profile ?? get().profile,
            loading: false
          });
          return response.ok ? response.awardedCoins ?? 0 : 0;
        } catch (error) {
          set({ loading: false, error: errorMessage(error) });
          return 0;
        }
      },
      logout: async () => {
        authRevision++;
        await signOutFirebaseSession();
        await writeSecureToken(undefined);
        set({
          status: "choice",
          guest: undefined,
          profile: undefined,
          authToken: undefined,
          dailyReward: undefined,
          loading: false,
          error: undefined
        });
      },
      clearError: () => set({ error: undefined })
    }),
    {
      name: "bhabhi-thulla-native-auth",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ paidFees: state.paidFees, offlineWallets: state.offlineWallets, guest: state.guest, profile: state.profile, eventsGuestMerges: state.eventsGuestMerges })
    }
  )
);

/** Refresh before socket authentication, since cached ID tokens expire. */
export async function refreshNativeAuthToken(): Promise<string | undefined> {
  const state = useNativeAuthStore.getState();
  if (state.status !== "registered" || !state.profile) return;
  const revision = authRevision;
  const token = await getFreshFirebaseToken(false, state.profile.providerUserId);
  if (revision !== authRevision) return;
  if (!token) throw new Error("Sign in with Google to restore your account session.");
  useNativeAuthStore.setState({ authToken: token });
  return token;
}

export function getNativeIdentity() {
  const state = useNativeAuthStore.getState();
  if (state.status === "registered" && state.profile) {
    const profile = state.profile;
    return {
      username: profile.displayName,
      avatar: profile.selectedAvatarId ?? profile.avatarId,
      avatarUrl: profile.photoUrl,
      profileFrameId: profile.profileFrameId,
      profileImageVisibility: profile.profileImageVisibility,
      level: profile.level,
      accountType: "registered" as const,
      authToken: state.authToken,
      profileId: profile.id,
      identityId: profile.id,
      rankBadge: profile.rank
    };
  }
  const guest = state.guest ?? createGuest("Guest", "avatar_01");
  return {
    username: guest.displayName,
    avatar: guest.avatarId,
    guestId: guest.id,
    accountType: "guest" as const,
    identityId: guest.id
  };
}

function createGuest(displayName: string, avatarId: string): NativeGuestProfile {
  return {
    id: `android-${Crypto.randomUUID()}`,
    displayName,
    avatarId,
    coins: 0,
    stats: {
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      bhabhiCount: 0,
      tricksWon: 0,
      currentWinStreak: 0,
      bestWinStreak: 0,
      tournamentWins: 0
    },
    preferences: {
      tableTheme: "casino",
      cardBack: "classic",
      ...DEFAULT_PLAYER_AUDIO_PREFERENCES,
      reducedMotion: false,
      highContrast: false,
      language: "en",
      activityVisibility: "friends",
      friendOnlineNotifications: false,
      shareAvatarInResults: true,
      shareUsernameInResults: true
    },
    dailyRewards: { streak: 0, totalClaims: 0 },
    createdAt: Date.now()
  };
}

function guestTransfer(guest: NativeGuestProfile): GuestProgressTransfer {
  return {
    guestId: guest.id,
    displayName: guest.displayName,
    avatarId: guest.avatarId,
    coins: guest.coins,
    stats: guest.stats,
    achievementProgress: {},
    preferences: guest.preferences
  };
}

function cleanName(value: string): string {
  return value.replace(/[^\p{L}\p{N} ._'-]/gu, "").trim().replace(/\s+/g, " ").slice(0, 24);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be completed.";
}

async function readSecureToken(): Promise<string | undefined> {
  const value = Platform.OS === "web"
    ? globalThis.localStorage?.getItem(TOKEN_KEY)
    : await SecureStore.getItemAsync(TOKEN_KEY);
  return value ?? undefined;
}

async function writeSecureToken(value: string | undefined): Promise<void> {
  if (Platform.OS === "web") {
    if (value) globalThis.localStorage?.setItem(TOKEN_KEY, value);
    else globalThis.localStorage?.removeItem(TOKEN_KEY);
    return;
  }
  if (value) await SecureStore.setItemAsync(TOKEN_KEY, value);
  else await SecureStore.deleteItemAsync(TOKEN_KEY);
}

async function loadMyProfileSafe(token: string) {
  const { loadMyProfile } = await import("@/services/api");
  return loadMyProfile(token);
}
