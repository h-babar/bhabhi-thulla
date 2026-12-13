import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useNativeAuthStore } from "@/store/authStore";
import { useNativeGameStore } from "@/store/gameStore";
import { mergeEventProgress } from "@/game/mergeEventProgress";
import { MIN_EVENT_PLAYERS } from "@/data/events";
import {
  abandonEventRun, advanceEventStage, bindEventMatch, claimEventReward,
  createEventProgress, recoverInterruptedEventRun, settleEventMatch, startEventRun, upgradeLegacyEventProgress, type EventProgress
} from "@/game/eventProgress";

export const EMPTY_EVENT_PROGRESS = createEventProgress();
// Failed reads must not be replaced by the empty initial state when a UI error
// is set. Open writes only after a successful restore (including a new install).
let eventWritesAllowed = false;
const eventStorage = {
  getItem: (name: string) => AsyncStorage.getItem(name),
  setItem: async (name: string, value: string) => { if (eventWritesAllowed) await AsyncStorage.setItem(name, value); },
  removeItem: async (name: string) => { if (eventWritesAllowed) await AsyncStorage.removeItem(name); }
};
export function eventPlayerKey(): string | undefined {
  const auth = useNativeAuthStore.getState();
  return auth.status === "registered" && auth.profile ? `profile:${auth.profile.id}` : auth.guest ? `guest:${auth.guest.id}` : undefined;
}
export function hasEventInProgress(progress: EventProgress): boolean {
  return Boolean(progress.run && ["ready", "playing", "stage_complete"].includes(progress.run.status));
}
export function canClaimEventReward(progress: EventProgress): boolean {
  const run = progress.run;
  if (!run || run.status !== "won" || run.rewardClaimed) return false;
  return run.event.kind === "daily" ? !progress.dailyClaims.includes(run.dailyKey ?? "") : progress.records[run.eventId]?.rewardClaimedAt === undefined;
}

interface EventsStore {
  progressByPlayer: Record<string, EventProgress>;
  appliedGuestMerges: Record<string, true>;
  hydrated: boolean;
  hydrationError?: string;
  launching: boolean;
  error?: string;
  notice?: string;
  markHydrated: () => void;
  retryRestore: () => Promise<void>;
  start: (eventId: string) => Promise<boolean>;
  continueStage: () => Promise<boolean>;
  retry: () => Promise<boolean>;
  abandon: () => Promise<boolean>;
  claim: () => boolean;
  clearMessage: () => void;
}

function message(error: unknown): string { return error instanceof Error ? error.message : "The challenge could not be started. Please try again."; }
function progressFor(key: string): EventProgress { return useEventsStore.getState().progressByPlayer[key] ?? createEventProgress(); }
function saveProgress(key: string, progress: EventProgress): void {
  useEventsStore.setState(state => ({ progressByPlayer: { ...state.progressByPlayer, [key]: upgradeLegacyEventProgress(progress) } }));
}
function requirePlayer(): string {
  if (!useEventsStore.getState().hydrated) throw new Error("Your event progress is still loading. Try again in a moment.");
  const key = eventPlayerKey();
  if (!key) throw new Error("Choose a player profile before entering an event.");
  return key;
}
function protectActiveTable(): void {
  const room = useNativeGameStore.getState().roomState;
  if (room && room.status !== "game_over") throw new Error("You have a table in progress. Return to it or leave it before starting this challenge.");
}
async function launchStage(key: string): Promise<boolean> {
  const saved = progressFor(key);
  const progress = upgradeLegacyEventProgress(saved);
  if (progress !== saved) saveProgress(key, progress);
  const run = progress.run;
  if (!run || run.status !== "ready") throw new Error("This stage is not ready to start.");
  const stage = run.event.stages[run.stageIndex];
  if (!stage) throw new Error("This challenge has no available stage.");
  if (!Number.isInteger(stage.players) || stage.players < MIN_EVENT_PLAYERS) throw new Error("Event tables require at least four players. Retry this event to prepare a new table.");
  const ok = await useNativeGameStore.getState().playWithBots(stage.difficulty, stage.players - 1, {
    maxPlayers: stage.players, turnSeconds: stage.turnSeconds, targetScore: 1,
    funMode: stage.turnSeconds === 10 ? "turbo" : "classic", allowSpectators: false, voiceEnabled: false
  });
  const room = useNativeGameStore.getState().roomState;
  if (!ok || !room) throw new Error(useNativeGameStore.getState().error ?? "The table could not be prepared. Your stage progress is saved.");
  saveProgress(key, bindEventMatch(progressFor(key), room.matchId));
  return true;
}

export const useEventsStore = create<EventsStore>()(persist((set, get) => ({
  progressByPlayer: {}, appliedGuestMerges: {}, hydrated: false, launching: false,
  markHydrated: () => set(state => ({
    progressByPlayer: Object.fromEntries(Object.entries(state.progressByPlayer).map(([key, progress]) => [key, upgradeLegacyEventProgress(progress)])),
    hydrated: true, hydrationError: undefined, error: undefined
  })),
  retryRestore: async () => {
    eventWritesAllowed = false;
    set({ hydrated: false, hydrationError: undefined, error: undefined });
    await useEventsStore.persist.rehydrate();
  },
  clearMessage: () => set({ error: undefined, notice: undefined }),
  start: async eventId => {
    if (get().launching) return false;
    set({ launching: true, error: undefined, notice: undefined });
    try {
      const key = requirePlayer();
      const progress = progressFor(key);
      if (hasEventInProgress(progress)) throw new Error("Continue your current journey, or end it before choosing another event.");
      if (canClaimEventReward(progress)) throw new Error("Collect your earned Club Stars before starting another event.");
      protectActiveTable();
      saveProgress(key, startEventRun(progress, eventId, Crypto.randomUUID(), Date.now()));
      return await launchStage(key);
    } catch (error) { set({ error: message(error) }); return false; }
    finally { set({ launching: false }); }
  },
  continueStage: async () => {
    if (get().launching) return false;
    set({ launching: true, error: undefined, notice: undefined });
    try {
      const key = requirePlayer();
      let progress = progressFor(key);
      const game = useNativeGameStore.getState();
      const room = game.roomState;
      if (progress.run?.status === "playing" && game.localMatch && room && room.matchId === progress.run.matchId && room.status === "playing") return true;
      protectActiveTable();
      progress = recoverInterruptedEventRun(progress);
      if (progress.run?.status === "stage_complete") progress = advanceEventStage(progress, Date.now());
      saveProgress(key, progress);
      return await launchStage(key);
    } catch (error) { set({ error: message(error) }); return false; }
    finally { set({ launching: false }); }
  },
  retry: async () => {
    const run = eventPlayerKey() ? progressFor(eventPlayerKey()!).run : undefined;
    if (!run || !["lost", "abandoned", "won"].includes(run.status)) { set({ error: "Finish the current stage before starting a new run." }); return false; }
    return get().start(run.eventId);
  },
  abandon: async () => {
    if (get().launching) return false;
    set({ launching: true, error: undefined, notice: undefined });
    try {
      const key = requirePlayer();
      const run = progressFor(key).run;
      if (!run || !hasEventInProgress(progressFor(key))) return true;
      const game = useNativeGameStore.getState();
      const room = game.roomState;
      if (game.localMatch && room && room.matchId === run.matchId && room.status !== "game_over") {
        if (!(await game.quitMatch(false))) throw new Error("Could not leave the event table. Please try again.");
      }
      saveProgress(key, abandonEventRun(progressFor(key), Date.now()));
      return true;
    } catch (error) { set({ error: message(error) }); return false; }
    finally { set({ launching: false }); }
  },
  claim: () => {
    try {
      const key = requirePlayer();
      const progress = progressFor(key);
      if (!canClaimEventReward(progress)) return false;
      const next = claimEventReward(progress, Date.now());
      saveProgress(key, next);
      set({ notice: `${next.stars - progress.stars} Club Stars collected`, error: undefined });
      return true;
    } catch (error) { set({ error: message(error) }); return false; }
  }
}), {
  name: "bhabhi-thulla-events-v1", storage: createJSONStorage(() => eventStorage), version: 1,
  partialize: state => ({ progressByPlayer: state.progressByPlayer, appliedGuestMerges: state.appliedGuestMerges }),
  onRehydrateStorage: () => (state, error) => {
    if (error || !state) {
      eventWritesAllowed = false;
      const text = "Your saved event progress could not be loaded. Retry before starting a new journey.";
      useEventsStore.setState({ hydrated: false, hydrationError: text, error: text });
    } else {
      eventWritesAllowed = true;
      state.markHydrated();
    }
  }
}));

// Subscribe once at the app root, so leaving Results early cannot lose a result.
export function observeEventGame(): void {
  if (!useEventsStore.getState().hydrated) return;
  const game = useNativeGameStore.getState();
  const room = game.roomState ?? game.lastCompletedState;
  if (!game.localMatch || !room || room.status !== "game_over") return;
  for (const [key, progress] of Object.entries(useEventsStore.getState().progressByPlayer)) {
    if (progress.run?.status !== "playing" || progress.run.matchId !== room.matchId) continue;
    const next = settleEventMatch(progress, room, Date.now());
    if (next !== progress) saveProgress(key, next);
  }
}
export function recoverInterruptedEvents(): void {
  if (!useEventsStore.getState().hydrated) return;
  observeEventGame();
  const game = useNativeGameStore.getState();
  for (const [key, progress] of Object.entries(useEventsStore.getState().progressByPlayer)) {
    const next = recoverInterruptedEventRun(progress, game.localMatch ? game.roomState?.matchId : undefined);
    if (next !== progress) saveProgress(key, next);
  }
}

export function mergeConvertedGuestEvents(): void {
  const store = useEventsStore.getState();
  if (!store.hydrated) return;
  for (const receipt of useNativeAuthStore.getState().eventsGuestMerges) {
    const key = `${receipt.guestId}:${receipt.profileId}`;
    const current = useEventsStore.getState();
    if (current.appliedGuestMerges[key]) continue;
    const sourceKey = `guest:${receipt.guestId}`;
    const source = current.progressByPlayer[sourceKey];
    const target = `profile:${receipt.profileId}`;
    const destination = current.progressByPlayer[target] ?? createEventProgress();
    // An already-earned guest reward must survive when the profile has its own
    // journey. Collect it into the claim ledger before preserving that journey.
    const transferable = source && canClaimEventReward(source) && (hasEventInProgress(destination) || canClaimEventReward(destination)) ? claimEventReward(source, Date.now()) : source;
    const merged = transferable ? mergeEventProgress(destination, transferable) : undefined;
    useEventsStore.setState({
      progressByPlayer: merged ? { ...current.progressByPlayer, [sourceKey]: transferable!, [target]: merged } : current.progressByPlayer,
      appliedGuestMerges: { ...current.appliedGuestMerges, [key]: true }
    });
  }
}
