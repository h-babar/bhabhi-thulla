import type { FriendActionResponse, FriendsSnapshot, SocialPlayerProfile } from "@getaway-cards/shared";
import { create } from "zustand";

import { getNativeSocket, useNativeGameStore } from "@/store/gameStore";
import { refreshNativeAuthToken } from "@/store/authStore";

const empty: FriendsSnapshot = { friends: [], incomingRequests: [], outgoingRequests: [], gameInvites: [], recentPlayers: [], onlineCount: 0 };
interface FriendsState {
  authenticated: boolean; loading: boolean; error?: string; snapshot: FriendsSnapshot; results: SocialPlayerProfile[];
  authenticate: (token?: string) => void; search: (query: string) => void; sendRequest: (id: string) => Promise<FriendActionResponse>; accept: (id: string) => void; decline: (id: string) => void; removeFriend: (id: string) => void; blockPlayer: (id: string) => void; invite: (id: string) => void; join: (id: string) => void; acceptInvite: (id: string) => void; declineInvite: (id: string) => void; refresh: () => void;
}

let listenersInstalled = false;
export const useFriendsStore = create<FriendsState>((set, get) => {
  const apply = (response: { ok: boolean; snapshot?: FriendsSnapshot; error?: string }) => set({ loading: false, authenticated: response.ok || get().authenticated, snapshot: response.snapshot ?? get().snapshot, error: response.ok ? undefined : response.error });
  const action = (event: string, payload: object, after?: (response: FriendActionResponse) => void) => {
    set({ loading: true, error: undefined });
    (getNativeSocket().emit as Function)(event, payload, (response: FriendActionResponse) => { apply(response); if (response.ok) after?.(response); });
  };
  return {
    authenticated: false, loading: false, snapshot: empty, results: [],
    authenticate: async (token) => {
      if (!token) { set({ error: "Sign in with Google to use friends." }); return; }
      try { token = await refreshNativeAuthToken(); } catch (error) { set({ error: error instanceof Error ? error.message : "Sign in again to use friends.", loading: false }); return; }
      if (!token) { set({ authenticated: false, loading: false, error: "Sign in with Google to use friends." }); return; }
      const socket = getNativeSocket();
      if (!socket.connected) socket.connect();
      if (!listenersInstalled) {
        listenersInstalled = true;
        socket.on("friends:snapshot", (snapshot) => set({ snapshot, authenticated: true }));
        socket.on("friends:presence", ({ presence }) => set((state) => ({ snapshot: { ...state.snapshot, friends: state.snapshot.friends.map((friend) => friend.id === presence.profileId ? { ...friend, presence } : friend) } })));
        socket.on("friends:notification", () => get().refresh());
        socket.on("friends:removed", () => get().refresh());
      }
      set({ loading: true }); socket.emit("friends:authenticate", { authToken: token }, apply);
    },
    refresh: () => getNativeSocket().emit("friends:refresh", apply),
    search: (query) => { const clean = query.trim(); if (clean.length < 2) { set({ results: [] }); return; } set({ loading: true }); getNativeSocket().emit("friends:search", { query: clean }, (response) => set({ loading: false, results: response.players ?? [], error: response.ok ? undefined : response.error })); },
    sendRequest: async (profileId) => {
      const socket = getNativeSocket();
      if (!socket.connected) return { ok:false, error:"Reconnect to send your friend request." };
      try {
        const response = await socket.timeout(10000).emitWithAck("friends:request", { profileId });
        apply(response);
        return response;
      } catch {
        if (socket.connected) get().refresh();
        return { ok:false, error:"Could not confirm your request. Check the player's status before trying again." };
      }
    },
    accept: (requestId) => action("friends:acceptRequest", { requestId }),
    decline: (requestId) => action("friends:declineRequest", { requestId }),
    removeFriend: (profileId) => action("friends:remove", { profileId }),
    blockPlayer: (profileId) => action("friends:block", { profileId }),
    invite: (profileId) => action("friends:invite", { profileId }, (response) => { if (response.roomCode) void useNativeGameStore.getState().joinRoom(response.roomCode); }),
    join: (profileId) => action("friends:joinFriend", { profileId }, (response) => { if (response.roomCode) void useNativeGameStore.getState().joinRoom(response.roomCode); }),
    acceptInvite: (inviteId) => action("friends:acceptInvite", { inviteId }, (response) => { if (response.roomCode) void useNativeGameStore.getState().joinRoom(response.roomCode); }),
    declineInvite: (inviteId) => action("friends:declineInvite", { inviteId })
  };
});
