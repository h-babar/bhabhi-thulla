import { settleOffline } from "@/game/offlineRewards";
import { useNativeAuthStore } from "./authStore";
import { useNativeGameStore } from "./gameStore";

export function useOfflineWallet() {
  return useNativeAuthStore(s => {
    const id = s.status === "registered" ? s.profile?.id : s.guest?.id;
    return id ? s.offlineWallets[id] : undefined;
  });
}

let practiceMatch:string|undefined;
export function isPractice(id:string){return practiceMatch===id}
export function markPractice(id?:string){practiceMatch=id}
// Settle at the transition to game over, independently of result screen navigation.
export function observeOfflineRewards() {
  return useNativeGameStore.subscribe(({ localMatch, roomState: table }, previous) => {
    if (table?.matchId===practiceMatch || !localMatch || table?.status !== "game_over" ||
        (previous.roomState?.matchId === table.matchId && previous.roomState.status === "game_over")) return;
    const auth = useNativeAuthStore.getState();
    const id = auth.status === "registered" ? auth.profile?.id : auth.guest?.id;
    if (!id) return;
    const old = auth.offlineWallets[id];
    const wallet = settleOffline(old, table, id, Date.now());
    if (wallet && wallet !== old) useNativeAuthStore.setState({ offlineWallets: { ...auth.offlineWallets, [id]: wallet } });
  });
}
