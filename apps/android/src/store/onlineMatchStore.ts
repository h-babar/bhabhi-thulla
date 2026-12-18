import { OnlineMatchmakingClient, type OnlineSearchState } from "@getaway-cards/shared";
import { create } from "zustand";
import { router } from "expo-router";
import { getGuestIdentity } from "@/services/identity";
import { getNativeIdentity, refreshNativeAuthToken } from "@/store/authStore";
import { applyJoinResponse, getNativeSocket, useNativeGameStore } from "@/store/gameStore";

let controller: OnlineMatchmakingClient | undefined;
let preparing = false;
let generation = 0;
async function matchmakingProfile() {
  const session = await getGuestIdentity();
  await refreshNativeAuthToken();
  return { ...getNativeIdentity(), sessionId: session.sessionId };
}

function prepareRecoveredMatchmaking(): Promise<void> {
  // Install listeners before the asynchronous secure-session read so a rematch
  // event emitted immediately after recovery cannot be missed.
  const current = getController();
  return matchmakingProfile().then(profile => current.prepare(profile)).catch(() => {
    const search = useOnlineMatchStore.getState().search;
    if (search) current.error(search.requestId, "Could not restore your online session. Please try again.");
  });
}

function getController() {
  if (controller) return controller;
  const socket = getNativeSocket();
  controller = new OnlineMatchmakingClient({
    connected: () => socket.connected,
    connect: () => { socket.connect(); },
    join: (payload, ack) => socket.emit("matchmaking:join", payload, ack),
    leave: (payload, ack) => socket.emit("matchmaking:leave", payload, ack)
  }, search => useOnlineMatchStore.setState({ search }), found => applyJoinResponse(found.room));
  socket.on("connect", () => controller!.connected());
  socket.on("disconnect", () => controller!.disconnected());
  socket.on("matchmaking:update", update => controller!.update(update));
  socket.on("matchmaking:rematch", ({ roomCode, requestId }) => {
    if (useNativeGameStore.getState().activeRoomCode !== roomCode) return;
    controller!.resumeRematch(requestId);
    void prepareRecoveredMatchmaking();
    router.push("/online-match" as never);
  });
  socket.on("matchmaking:found", found => controller!.found(found));
  socket.on("matchmaking:error", ({ requestId, error }) => controller!.error(requestId, error));
  return controller;
}
export const useOnlineMatchStore = create<{
  search?: OnlineSearchState;
  start: (stake?:number,seats?:number) => Promise<void>;
  cancel: () => void;
  finish: () => void;
  resync: () => void;
  prepareRecovery: () => Promise<void>;
}>((set) => ({
  start: async (stake=0,seats=4) => {
    if (preparing) return;
    preparing = true;
    const attempt = ++generation;
    if (!useOnlineMatchStore.getState().search) set({ search: { phase: "connecting", requestId: "preparing" } });
    try {
      const profile = {...await matchmakingProfile(),stake,seats};
      if (attempt !== generation) return;
      const current = useNativeGameStore.getState();
      if (current.localMatch && current.roomState?.status === "playing") {
        set({ search: { phase: "error", requestId: "active-local", error: "Finish or leave your current match first." } });
        return;
      }
      useNativeGameStore.setState({ localMatch: false });
      getController().start(profile);
    } catch {
      if (attempt === generation) set({ search: { phase: "error", requestId: "active-local", error: "Could not load your player session. Please try again." } });
    } finally { if (attempt === generation) preparing = false; }
  },
  cancel: () => {
    if (preparing || ["active-local", "preparing"].includes(useOnlineMatchStore.getState().search?.requestId ?? "")) {
      generation++; preparing = false; set({ search: undefined });
    } else getController().cancel();
  },
  finish: () => { getController().finish(); },
  resync: () => { if (getNativeSocket().connected) getController().connected(); else getNativeSocket().connect(); },
  prepareRecovery: prepareRecoveredMatchmaking
}));
