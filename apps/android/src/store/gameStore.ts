import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  ActiveGameResponse,
  ActiveGameSummary,
  BasicResponse,
  BotDifficulty,
  Card,
  ChatMessage,
  ClientToServerEvents,
  GameSettings,
  PublicGameState,
  ReactionMessage,
  RoomJoinResponse,
  RoomListItem,
  RoomVisibility,
  ServerToClientEvents,
  ThullaEventPayload
} from "@getaway-cards/shared";
import { io, type Socket } from "socket.io-client";
import { create, type StoreApi, type UseBoundStore } from "zustand";

import { API_URL } from "@/config/env";
import { getGuestIdentity } from "@/services/identity";
import { getNativeIdentity } from "@/store/authStore";

export type NativeConnectionState =
  | "idle"
  | "matching"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "offline"
  | "error";

interface TournamentOptions {
  eventId?: string;
  eventName?: string;
  reward?: string;
  offline?: boolean;
  turnSeconds?: number;
}

interface NativeGameStore {
  connectionState: NativeConnectionState;
  connectionMessage?: string;
  error?: string;
  notice?: string;
  roomState: PublicGameState | null;
  lastCompletedState: PublicGameState | null;
  hand: Card[];
  rooms: RoomListItem[];
  selectedCardId?: string;
  playerId?: string;
  activeRoomCode?: string;
  activeGame?: ActiveGameSummary;
  lastThulla?: ThullaEventPayload;
  initializeRealtime: () => Promise<void>;
  refreshRooms: () => Promise<void>;
  quickPlay: (difficulty?: BotDifficulty, settings?: Partial<GameSettings>) => Promise<boolean>;
  cancelMatchmaking: () => void;
  createRoom: (settings: Partial<GameSettings>, visibility: RoomVisibility) => Promise<boolean>;
  joinRoom: (roomCode: string, asSpectator?: boolean) => Promise<boolean>;
  playWithBots: (difficulty: BotDifficulty, botCount: number, settings?: Partial<GameSettings>) => Promise<boolean>;
  startTournament: (nationCode: string, difficulty: BotDifficulty, options?: TournamentOptions) => Promise<boolean>;
  findActiveGame: () => Promise<void>;
  rejoinActiveGame: () => Promise<boolean>;
  addBot: (difficulty: BotDifficulty) => Promise<boolean>;
  setReady: (ready: boolean) => Promise<boolean>;
  startGame: () => Promise<boolean>;
  nextRound: () => Promise<boolean>;
  rematch: () => Promise<boolean>;
  selectCard: (cardId: string) => void;
  playCard: (cardId: string) => Promise<boolean>;
  sortHand: () => void;
  playSelected: () => Promise<boolean>;
  takeNextPlayerCards: () => Promise<boolean>;
  sendChat: (body: string) => Promise<boolean>;
  sendReaction: (emoji: string) => Promise<boolean>;
  updateSettings: (settings: Partial<GameSettings>) => Promise<boolean>;
  setAutoPlay: (enabled: boolean) => Promise<boolean>;
  takeControl: () => Promise<boolean>;
  reclaimSeat: () => Promise<boolean>;
  quitMatch: (replaceWithBot?: boolean) => Promise<boolean>;
  clearRoom: () => void;
  clearThulla: () => void;
  clearMessage: () => void;
  setOffline: (offline: boolean) => void;
  leaveMatchForNetworkIssue: () => void;
}

const ACTIVE_ROOM_KEY = "bhabhi-thulla.android.active-room.v1";
let socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;

export function getNativeSocket(): Socket<ServerToClientEvents, ClientToServerEvents> {
  if (socket) return socket;
  socket = io(API_URL, {
    autoConnect: false,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 650,
    reconnectionDelayMax: 8_000,
    timeout: 15_000
  });
  installSocketListeners(socket);
  return socket;
}

function installSocketListeners(client: Socket<ServerToClientEvents, ClientToServerEvents>): void {
  const stateUpdate = (roomState: PublicGameState) => {
    const self = roomState.players.find((candidate) => candidate.isYou);
    void rememberRoom(roomState.roomCode);
    useNativeGameStore.setState({
      roomState,
      lastCompletedState: roomState.status === "game_over" ? roomState : useNativeGameStore.getState().lastCompletedState,
      playerId: self?.id ?? useNativeGameStore.getState().playerId,
      activeRoomCode: roomState.roomCode,
      activeGame: activeGameFromState(roomState),
      connectionState: "connected",
      connectionMessage: undefined,
      error: undefined
    });
  };

  client.on("connect", () => {
    useNativeGameStore.setState({ connectionState: "connected", connectionMessage: undefined });
    const roomCode = useNativeGameStore.getState().activeRoomCode;
    if (roomCode) void reconnectToRoom(roomCode);
  });
  client.on("disconnect", (reason) => {
    useNativeGameStore.setState({
      connectionState: reason === "io server disconnect" ? "error" : "reconnecting",
      connectionMessage: reason === "io server disconnect" ? "This session ended." : "Reconnecting. Your seat is protected."
    });
  });
  client.io.on("reconnect_attempt", () => {
    useNativeGameStore.setState({ connectionState: "reconnecting", connectionMessage: "Rejoining the table..." });
  });
  client.io.on("reconnect_error", () => {
    useNativeGameStore.setState({
      connectionState: "reconnecting",
      connectionMessage: "Slow connection. Your seat remains protected."
    });
  });
  client.on("room:state", stateUpdate);
  client.on("roomState", stateUpdate);
  client.on("privateHand", ({ hand, playerId }) => {
    const state = useNativeGameStore.getState();
    if (!state.playerId || state.playerId === playerId) useNativeGameStore.setState({ hand, playerId });
  });
  client.on("chat:message", (message) => appendChat(message));
  client.on("reaction:message", (reaction) => appendReaction(reaction));
  client.on("game:thulla", (lastThulla) => useNativeGameStore.setState({ lastThulla }));
  client.on("room:list", (rooms) => useNativeGameStore.setState({ rooms }));
  client.on("room:error", (error) => useNativeGameStore.setState({ error }));
  client.on("gameError", (error) => useNativeGameStore.setState({ error }));
  client.on("room:closed", ({ message }) => {
    void rememberRoom(undefined);
    useNativeGameStore.setState({
      roomState: null,
      hand: [],
      playerId: undefined,
      activeRoomCode: undefined,
      activeGame: undefined,
      connectionState: "idle",
      notice: message
    });
  });
}

export const useNativeGameStore: UseBoundStore<StoreApi<NativeGameStore>> = create<NativeGameStore>((set, get) => ({
  connectionState: "idle",
  roomState: null,
  lastCompletedState: null,
  hand: [],
  rooms: [],
  initializeRealtime: async () => {
    const activeRoomCode = (await AsyncStorage.getItem(ACTIVE_ROOM_KEY)) ?? undefined;
    set({ activeRoomCode, connectionState: "connecting" });
    const client = getNativeSocket();
    if (!client.connected) client.connect();
    else if (activeRoomCode) await reconnectToRoom(activeRoomCode);
  },
  refreshRooms: async () => {
    const client = connectSocket();
    const rooms = await new Promise<RoomListItem[]>((resolve) => client.emit("room:list", resolve));
    set({ rooms });
  },
  quickPlay: async (difficulty = "hard", settings) => {
    set({ connectionState: "matching", connectionMessage: "Finding players...", error: undefined });
    const response = await emitJoin("room:quickPlay", {
      ...(await profilePayload()),
      difficulty,
      settings: { maxPlayers: 4, turnSeconds: 20, ...settings }
    });
    return applyJoinResponse(response);
  },
  cancelMatchmaking: () => set({ connectionState: socket?.connected ? "connected" : "idle", connectionMessage: undefined }),
  createRoom: async (settings, visibility) => {
    set({ connectionState: "connecting", connectionMessage: "Creating your room...", error: undefined });
    return applyJoinResponse(await emitJoin("room:create", { ...(await profilePayload()), settings, visibility }));
  },
  joinRoom: async (roomCode, asSpectator = false) => {
    set({ connectionState: "connecting", connectionMessage: "Joining the room...", error: undefined });
    return applyJoinResponse(await emitJoin("room:join", {
      ...(await profilePayload()),
      roomCode: cleanRoomCode(roomCode),
      asSpectator
    }));
  },
  playWithBots: async (difficulty, botCount, settings) => {
    set({ connectionState: "connecting", connectionMessage: "Preparing the bot table...", error: undefined });
    return applyJoinResponse(await emitJoin("room:playWithBots", {
      ...(await profilePayload()), difficulty, botCount, settings
    }));
  },
  startTournament: async (nationCode, difficulty, options = {}) => {
    set({ connectionState: "connecting", connectionMessage: "Entering the tournament...", error: undefined });
    return applyJoinResponse(await emitJoin("room:startTournament", {
      ...(await profilePayload()), nationCode, difficulty, ...options
    }));
  },
  findActiveGame: async () => {
    const response = await ackEmit("player:findActiveGame", await profilePayload()) as ActiveGameResponse;
    if (!response.ok) return;
    const localGame = activeGameFromState(get().roomState);
    const activeGame = response.game ?? localGame;
    if (activeGame) {
      set({ activeGame, activeRoomCode: activeGame.roomCode });
      void rememberRoom(activeGame.roomCode);
      return;
    }
    set({ activeGame: undefined, activeRoomCode: undefined });
    void rememberRoom(undefined);
  },
  rejoinActiveGame: async () => {
    const current = get().roomState;
    const protectedSpectator = current?.spectators.find(
      (candidate) => candidate.isYou && candidate.replacedPlayerId
    );
    if (protectedSpectator) return get().reclaimSeat();
    if (current?.status !== "game_over" && current?.players.some((candidate) => candidate.isYou)) {
      return true;
    }
    return applyJoinResponse(await emitJoin("player:rejoinActive", await profilePayload()));
  },
  addBot: async (difficulty) => roomBasic("room:addBot", { roomCode: requiredRoomCode(), difficulty }),
  setReady: async (ready) => roomBasic("playerReady", { roomCode: requiredRoomCode(), ready }),
  startGame: async () => roomBasic("startGame", roomAction()),
  nextRound: async () => roomBasic("game:nextRound", roomAction()),
  rematch: async () => roomBasic("game:rematch", roomAction()),
  selectCard: (cardId) => set((state) => ({ selectedCardId: state.selectedCardId === cardId ? undefined : cardId })),
  playCard: async (cardId) => {
    const state = get();
    if (!state.roomState || !state.hand.some((candidate) => candidate.id === cardId)) return false;
    const ok = await roomBasic("playCard", {
      roomCode: state.roomState.roomCode,
      cardId,
      turnId: state.roomState.turnId
    });
    if (ok) set({ selectedCardId: undefined });
    return ok;
  },
  sortHand: () => {
    const suitOrder = { spades: 0, hearts: 1, diamonds: 2, clubs: 3 } as const;
    const rankOrder = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
    set((state) => ({ hand: [...state.hand].sort((left, right) => {
      const suitDifference = suitOrder[left.suit] - suitOrder[right.suit];
      return suitDifference || rankOrder.indexOf(left.rank) - rankOrder.indexOf(right.rank);
    }) }));
  },
  playSelected: async () => {
    const state = get();
    const card = state.hand.find((candidate) => candidate.id === state.selectedCardId);
    if (!card) return false;
    return get().playCard(card.id);
  },
  takeNextPlayerCards: async () => roomBasic("game:takeNextPlayerCards", roomAction()),
  sendChat: async (body) => roomBasic("chat:send", { ...roomAction(), body: body.trim().slice(0, 180) }),
  sendReaction: async (emoji) => {
    const trimmed = emoji.trim().slice(0, 16);
    if (!trimmed) return false;
    const roomState = get().roomState;
    const actor = roomState?.players.find((candidate) => candidate.isYou)
      ?? roomState?.spectators.find((candidate) => candidate.isYou);
    const optimisticId = `local-reaction-${Date.now()}`;
    if (roomState && actor) {
      const optimistic: ReactionMessage = {
        id: optimisticId,
        at: Date.now(),
        playerId: actor.id,
        username: actor.username,
        emoji: trimmed
      };
      set({ roomState: { ...roomState, reactions: [optimistic, ...roomState.reactions].slice(0, 20) } });
    }
    const ok = await roomBasic("reaction:send", { ...roomAction(), emoji: trimmed });
    if (!ok && roomState) {
      set((state) => state.roomState ? ({
        roomState: {
          ...state.roomState,
          reactions: state.roomState.reactions.filter((reaction) => reaction.id !== optimisticId)
        }
      }) : state);
    }
    return ok;
  },
  updateSettings: async (settings) => roomBasic("settings:update", { ...roomAction(), settings }),
  setAutoPlay: async (enabled) => roomBasic("player:setAutoPlay", { ...roomAction(), enabled }),
  takeControl: async () => roomBasic("player:takeControl", roomAction()),
  reclaimSeat: async () => {
    const response = await ackEmit("room:reclaimSeat", roomAction());
    if (!response.ok || !response.state) {
      set({ error: response.error ?? "Your seat could not be reclaimed." });
      return false;
    }
    return applyJoinResponse(response);
  },
  quitMatch: async (replaceWithBot = false) => {
    const roomCode = get().activeRoomCode;
    if (!roomCode) return true;
    const response = await ackEmit("room:quit", { roomCode, replaceWithBot });
    if (!response.ok) {
      set({ error: response.error ?? "The table could not be left." });
      return false;
    }
    if (replaceWithBot && response.stayedAsSpectator && response.state) {
      set({
        roomState: response.state,
        playerId: response.playerId,
        hand: [],
        activeGame: activeGameFromState(response.state),
        notice: "A bot is protecting your seat. Rejoin whenever you are ready."
      });
      return true;
    }
    clearActiveRoom();
    return true;
  },
  clearRoom: clearActiveRoom,
  clearThulla: () => set({ lastThulla: undefined }),
  clearMessage: () => set({ error: undefined, notice: undefined, connectionMessage: undefined }),
  setOffline: (offline) => set({
    connectionState: offline ? "offline" : socket?.connected ? "connected" : "reconnecting",
    connectionMessage: offline ? "You are offline. Your seat remains protected." : undefined
  }),
  leaveMatchForNetworkIssue: () => set({
    roomState: null,
    hand: [],
    selectedCardId: undefined,
    connectionState: "error",
    connectionMessage: undefined,
    notice: "Network problem. Your seat is protected; reconnect and try again."
  })
}));

function connectSocket() {
  const client = getNativeSocket();
  if (!client.connected) client.connect();
  return client;
}

async function profilePayload() {
  const session = await getGuestIdentity();
  return { ...getNativeIdentity(), sessionId: session.sessionId };
}

async function emitJoin<Event extends "room:create" | "room:join" | "room:quickPlay" | "room:playWithBots" | "room:startTournament" | "player:rejoinActive">(
  event: Event,
  payload: Parameters<ClientToServerEvents[Event]>[0]
): Promise<RoomJoinResponse> {
  return new Promise((resolve) => {
    const client = connectSocket();
    const timer = setTimeout(() => resolve({ ok: false, error: "The server took too long to respond." }), 20_000);
    (client.emit as Function)(event, payload, (response: RoomJoinResponse) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

async function ackEmit<Event extends keyof ClientToServerEvents>(
  event: Event,
  payload: Parameters<ClientToServerEvents[Event]>[0]
): Promise<any> {
  return new Promise((resolve) => {
    const client = connectSocket();
    const timer = setTimeout(() => resolve({ ok: false, error: "The server took too long to respond." }), 15_000);
    (client.emit as Function)(event, payload, (response: unknown) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

async function roomBasic<Event extends keyof ClientToServerEvents>(
  event: Event,
  payload: Parameters<ClientToServerEvents[Event]>[0]
): Promise<boolean> {
  try {
    const response = await ackEmit(event, payload) as BasicResponse;
    if (!response.ok) {
      useNativeGameStore.setState({ error: response.error ?? "That action could not be completed." });
      return false;
    }
    useNativeGameStore.setState({ error: undefined });
    return true;
  } catch (error) {
    useNativeGameStore.setState({ error: error instanceof Error ? error.message : "That action could not be completed." });
    return false;
  }
}

function applyJoinResponse(response: RoomJoinResponse): boolean {
  if (!response.ok || !response.state || !response.roomCode) {
    useNativeGameStore.setState({
      connectionState: "error",
      connectionMessage: undefined,
      error: response.error ?? "The room could not be joined."
    });
    return false;
  }
  void rememberRoom(response.roomCode);
  useNativeGameStore.setState({
    roomState: response.state,
    lastCompletedState: null,
    playerId: response.playerId,
    activeRoomCode: response.roomCode,
    activeGame: activeGameFromState(response.state),
    connectionState: "connected",
    connectionMessage: undefined,
    error: undefined
  });
  return true;
}

async function reconnectToRoom(roomCode: string): Promise<void> {
  const response = await emitJoin("player:rejoinActive", await profilePayload());
  if (response.ok) {
    applyJoinResponse(response);
    return;
  }
  const state = useNativeGameStore.getState();
  if (state.activeRoomCode === roomCode && !activeGameFromState(state.roomState)) {
    void rememberRoom(undefined);
    useNativeGameStore.setState({ activeRoomCode: undefined, activeGame: undefined });
  }
}

function roomAction(): { roomCode: string; turnId?: string } {
  const state = useNativeGameStore.getState();
  return { roomCode: requiredRoomCode(), turnId: state.roomState?.turnId };
}

function requiredRoomCode(): string {
  const roomCode = useNativeGameStore.getState().activeRoomCode;
  if (!roomCode) throw new Error("No active room.");
  return roomCode;
}

function appendChat(message: ChatMessage): void {
  const state = useNativeGameStore.getState().roomState;
  if (!state || state.chatMessages.some((item) => item.id === message.id)) return;
  useNativeGameStore.setState({ roomState: { ...state, chatMessages: [...state.chatMessages, message].slice(-80) } });
}

function appendReaction(reaction: ReactionMessage): void {
  const state = useNativeGameStore.getState().roomState;
  if (!state || state.reactions.some((item) => item.id === reaction.id)) return;
  const reactions = state.reactions.filter((item) => !(
    item.id.startsWith("local-reaction-")
    && item.playerId === reaction.playerId
    && item.emoji === reaction.emoji
    && Math.abs(item.at - reaction.at) < 5_000
  ));
  useNativeGameStore.setState({ roomState: { ...state, reactions: [reaction, ...reactions].slice(0, 20) } });
}

function clearActiveRoom(): void {
  void rememberRoom(undefined);
  useNativeGameStore.setState({
    roomState: null,
    hand: [],
    playerId: undefined,
    activeRoomCode: undefined,
    activeGame: undefined,
    selectedCardId: undefined,
    lastThulla: undefined,
    connectionState: socket?.connected ? "connected" : "idle"
  });
}

async function rememberRoom(roomCode: string | undefined): Promise<void> {
  if (roomCode) await AsyncStorage.setItem(ACTIVE_ROOM_KEY, roomCode);
  else await AsyncStorage.removeItem(ACTIVE_ROOM_KEY);
}

function activeGameFromState(roomState: PublicGameState | null): ActiveGameSummary | undefined {
  if (!roomState || roomState.status === "game_over") return undefined;
  const player = roomState.players.find((candidate) => candidate.isYou);
  if (player) {
    return {
      roomCode: roomState.roomCode,
      status: roomState.status,
      playerCount: roomState.players.length,
      maxPlayers: roomState.settings.maxPlayers,
      controlState: player.controlState,
      connectionState: player.connectionState
    };
  }
  const spectator = roomState.spectators.find(
    (candidate) => candidate.isYou && candidate.replacedPlayerId
  );
  const protectedSeat = spectator?.replacedPlayerId
    ? roomState.players.find((candidate) => candidate.id === spectator.replacedPlayerId)
    : undefined;
  if (!protectedSeat) return undefined;
  return {
    roomCode: roomState.roomCode,
    status: roomState.status,
    playerCount: roomState.players.length,
    maxPlayers: roomState.settings.maxPlayers,
    controlState: "temporary-bot",
    connectionState: protectedSeat.connectionState
  };
}

function cleanRoomCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}
