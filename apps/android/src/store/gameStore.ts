import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  ActiveGameResponse,
  ActiveGameSummary,
  BasicResponse,
  BotDifficulty,
  Card,
  ChatMessage,
  ClientToServerEvents,
  GameState,
  GameSettings,
  PublicGameState,
  ReactionMessage,
  RoomJoinResponse,
  RoomListItem,
  RoomVisibility,
  ServerToClientEvents,
  ThullaEventPayload
} from "@getaway-cards/shared";
import {
  applyMove,
  applyTakeNextPlayerCards,
  applyTimeoutAutoPlay,
  BOT_NAMES,
  chooseBotMove,
  cloneGameState,
  createGameState,
  createPlayer,
  normalizeSettings,
  startRound,
  toPublicGameState,
  TRICK_REVEAL_MS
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
  localMatch: boolean;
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
const OFFLINE_ROOM_CODE = "OFFLINE";
const OFFLINE_BOT_AVATARS = ["avatar_03", "avatar_04", "avatar_05", "avatar_02", "avatar_01"];
let socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;
let offlineGame: GameState | undefined;
let offlinePlayerId: string | undefined;
let offlineDifficulty: BotDifficulty = "hard";
let offlinePlayerCount = 4;
let offlineSettings: Partial<GameSettings> = {};
let offlineTurnTimer: ReturnType<typeof setTimeout> | undefined;
let lastOfflineThullaId: string | undefined;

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
    if (useNativeGameStore.getState().localMatch) return;
    const self = roomState.players.find((candidate) => candidate.isYou);
    void rememberRoom(roomState.roomCode);
    useNativeGameStore.setState({
      roomState,
      lastCompletedState: roomState.status === "game_over" ? roomState : useNativeGameStore.getState().lastCompletedState,
      playerId: self?.id ?? useNativeGameStore.getState().playerId,
      activeRoomCode: roomState.roomCode,
      activeGame: activeGameFromState(roomState),
      localMatch: false,
      connectionState: "connected",
      connectionMessage: undefined,
      error: undefined
    });
  };

  client.on("connect", () => {
    if (useNativeGameStore.getState().localMatch) return;
    useNativeGameStore.setState({ connectionState: "connected", connectionMessage: undefined });
    const roomCode = useNativeGameStore.getState().activeRoomCode;
    if (roomCode) void reconnectToRoom(roomCode);
  });
  client.on("disconnect", (reason) => {
    if (useNativeGameStore.getState().localMatch) return;
    useNativeGameStore.setState({
      connectionState: reason === "io server disconnect" ? "error" : "reconnecting",
      connectionMessage: reason === "io server disconnect" ? "This session ended." : "Reconnecting. Your seat is protected."
    });
  });
  client.io.on("reconnect_attempt", () => {
    if (useNativeGameStore.getState().localMatch) return;
    useNativeGameStore.setState({ connectionState: "reconnecting", connectionMessage: "Rejoining the table..." });
  });
  client.io.on("reconnect_error", () => {
    if (useNativeGameStore.getState().localMatch) return;
    useNativeGameStore.setState({
      connectionState: "reconnecting",
      connectionMessage: "Slow connection. Your seat remains protected."
    });
  });
  client.on("room:state", stateUpdate);
  client.on("roomState", stateUpdate);
  client.on("privateHand", ({ hand, playerId }) => {
    const state = useNativeGameStore.getState();
    if (state.localMatch) return;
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
      localMatch: false,
      connectionState: "idle",
      notice: message
    });
  });
}

export const useNativeGameStore: UseBoundStore<StoreApi<NativeGameStore>> = create<NativeGameStore>((set, get) => ({
  connectionState: "idle",
  localMatch: false,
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
    set({ connectionState: "matching", connectionMessage: "Preparing smart bots...", error: undefined });
    return startOfflineBotMatch(difficulty, settings?.maxPlayers ?? 4, {
      maxPlayers: 4,
      turnSeconds: 20,
      ...settings
    });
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
    set({ connectionState: "connecting", connectionMessage: "Preparing the offline table...", error: undefined });
    return startOfflineBotMatch(difficulty, botCount + 1, settings);
  },
  startTournament: async (nationCode, difficulty, options = {}) => {
    set({ connectionState: "connecting", connectionMessage: "Entering the tournament...", error: undefined });
    return applyJoinResponse(await emitJoin("room:startTournament", {
      ...(await profilePayload()), nationCode, difficulty, ...options
    }));
  },
  findActiveGame: async () => {
    if (get().localMatch) return;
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
  nextRound: async () => get().localMatch ? restartOfflineRound() : roomBasic("game:nextRound", roomAction()),
  rematch: async () => get().localMatch ? restartOfflineMatch() : roomBasic("game:rematch", roomAction()),
  selectCard: (cardId) => set((state) => ({ selectedCardId: state.selectedCardId === cardId ? undefined : cardId })),
  playCard: async (cardId) => {
    const state = get();
    if (!state.roomState || !state.hand.some((candidate) => candidate.id === cardId)) return false;
    if (state.localMatch) {
      const ok = playOfflineCard(cardId);
      if (ok) set({ selectedCardId: undefined });
      return ok;
    }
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
  takeNextPlayerCards: async () => get().localMatch ? takeOfflineCards() : roomBasic("game:takeNextPlayerCards", roomAction()),
  sendChat: async (body) => get().localMatch ? sendOfflineChat(body) : roomBasic("chat:send", { ...roomAction(), body: body.trim().slice(0, 180) }),
  sendReaction: async (emoji) => {
    const trimmed = emoji.trim().slice(0, 16);
    if (!trimmed) return false;
    if (get().localMatch) return sendOfflineReaction(trimmed);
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
  updateSettings: async (settings) => get().localMatch ? updateOfflineSettings(settings) : roomBasic("settings:update", { ...roomAction(), settings }),
  setAutoPlay: async (enabled) => get().localMatch ? setOfflineAutoPlay(enabled) : roomBasic("player:setAutoPlay", { ...roomAction(), enabled }),
  takeControl: async () => get().localMatch ? setOfflineAutoPlay(false) : roomBasic("player:takeControl", roomAction()),
  reclaimSeat: async () => {
    const response = await ackEmit("room:reclaimSeat", roomAction());
    if (!response.ok || !response.state) {
      set({ error: response.error ?? "Your seat could not be reclaimed." });
      return false;
    }
    return applyJoinResponse(response);
  },
  quitMatch: async (replaceWithBot = false) => {
    if (get().localMatch) {
      clearActiveRoom();
      return true;
    }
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
  setOffline: (offline) => {
    if (get().localMatch) return;
    set({
      connectionState: offline ? "offline" : socket?.connected ? "connected" : "reconnecting",
      connectionMessage: offline ? "You are offline. Your seat remains protected." : undefined
    });
  },
  leaveMatchForNetworkIssue: () => {
    if (get().localMatch) return;
    set({
      roomState: null,
      hand: [],
      selectedCardId: undefined,
      connectionState: "error",
      connectionMessage: undefined,
      notice: "Network problem. Your seat is protected; reconnect and try again."
    });
  }
}));

function startOfflineBotMatch(
  difficulty: BotDifficulty,
  playerCountInput: number,
  settings: Partial<GameSettings> = {}
): boolean {
  stopOfflineTurn();
  const identity = getNativeIdentity();
  const playerCount = Math.max(2, Math.min(6, Math.floor(playerCountInput || 4)));
  const playerId = identity.identityId ?? identity.guestId ?? `offline-player-${Date.now()}`;
  const host = createPlayer({
    id: playerId,
    username: identity.username,
    avatar: identity.avatar ?? "avatar_01",
    avatarUrl: identity.avatarUrl,
    profileFrameId: identity.profileFrameId,
    profileImageVisibility: identity.profileImageVisibility,
    level: identity.level,
    accountType: identity.accountType,
    profileId: identity.profileId,
    rankBadge: identity.rankBadge
  });
  host.ready = true;

  let game = createGameState(OFFLINE_ROOM_CODE, host, {
    ...settings,
    maxPlayers: playerCount,
    targetScore: 1,
    allowSpectators: false,
    voiceEnabled: false
  });
  game.roomMode = "bots";
  for (let index = 0; index < playerCount - 1; index += 1) {
    const botName = BOT_NAMES[index] ?? `Table ${index + 1}`;
    game.players.push(createPlayer({
      id: `offline-bot-${index}-${Date.now()}`,
      username: `${botName} Bot`,
      avatar: OFFLINE_BOT_AVATARS[index] ?? "avatar_03",
      isBot: true,
      botDifficulty: difficulty,
      accountType: "bot"
    }));
  }

  offlineDifficulty = difficulty;
  offlinePlayerCount = playerCount;
  offlineSettings = { ...settings, maxPlayers: playerCount, targetScore: 1, voiceEnabled: false };
  offlinePlayerId = playerId;
  lastOfflineThullaId = undefined;
  offlineGame = startRound(game);
  void rememberRoom(undefined);
  publishOfflineGame(true);
  scheduleOfflineTurn();
  return true;
}

function publishOfflineGame(resetCompleted = false): void {
  if (!offlineGame || !offlinePlayerId) return;
  const state = toPublicGameState(offlineGame, offlinePlayerId);
  const player = offlineGame.players.find((candidate) => candidate.id === offlinePlayerId);
  const current = useNativeGameStore.getState();
  const trick = offlineGame.lastTrick;
  let lastThulla = current.lastThulla;
  if (trick?.hasThulla && trick.id !== lastOfflineThullaId && trick.pickedUpById) {
    const giver = trick.plays.find((play) => play.offSuit)?.playerId ?? trick.plays.at(-1)?.playerId;
    if (giver) {
      lastOfflineThullaId = trick.id;
      lastThulla = {
        eventId: `offline-${trick.id}`,
        roomId: offlineGame.roomCode,
        trickId: trick.id,
        turnId: offlineGame.turnId ?? trick.id,
        giverPlayerId: giver,
        receiverPlayerId: trick.pickedUpById,
        at: trick.resolvedAt
      };
    }
  }
  useNativeGameStore.setState({
    roomState: state,
    lastCompletedState: state.status === "game_over"
      ? state
      : resetCompleted
        ? null
        : current.lastCompletedState,
    hand: player?.hand.map((card) => ({ ...card })) ?? [],
    selectedCardId: undefined,
    playerId: offlinePlayerId,
    activeRoomCode: offlineGame.roomCode,
    activeGame: undefined,
    localMatch: true,
    lastThulla,
    connectionState: "connected",
    connectionMessage: undefined,
    error: undefined,
    notice: "Offline bot match - no internet required."
  });
}

function scheduleOfflineTurn(): void {
  stopOfflineTurn();
  const game = offlineGame;
  if (!game || game.status !== "playing" || !game.activePlayerId) return;
  const active = game.players.find((player) => player.id === game.activePlayerId);
  if (!active) return;
  const now = Date.now();
  const availableAt = Math.max(
    now,
    game.dealEndsAt ?? 0,
    game.lastTrick ? game.lastTrick.resolvedAt + TRICK_REVEAL_MS : 0
  );
  const turnId = game.turnId;
  const automated = active.isBot || active.id !== offlinePlayerId || active.autoPlayEnabled || active.controlState !== "human";
  const runAt = automated
    ? availableAt + 650
    : Math.max(availableAt, game.turnDeadline ?? now + game.settings.turnSeconds * 1_000);

  offlineTurnTimer = setTimeout(() => {
    const current = offlineGame;
    if (!current || current.status !== "playing" || current.turnId !== turnId || current.activePlayerId !== active.id) return;
    try {
      offlineGame = automated
        ? applyMove(current, active.id, chooseBotMove(current, active.id, active.botDifficulty ?? offlineDifficulty), Date.now())
        : applyTimeoutAutoPlay(current, active.id, 2, Date.now());
      publishOfflineGame();
      scheduleOfflineTurn();
    } catch (error) {
      useNativeGameStore.setState({ error: error instanceof Error ? error.message : "The offline turn could not be completed." });
      scheduleOfflineTurn();
    }
  }, Math.max(80, runAt - now));
}

function stopOfflineTurn(): void {
  if (offlineTurnTimer) clearTimeout(offlineTurnTimer);
  offlineTurnTimer = undefined;
}

function playOfflineCard(cardId: string): boolean {
  if (!offlineGame || !offlinePlayerId) return false;
  try {
    offlineGame = applyMove(offlineGame, offlinePlayerId, { type: "play", cardIds: [cardId] });
    publishOfflineGame();
    scheduleOfflineTurn();
    return true;
  } catch (error) {
    useNativeGameStore.setState({ error: error instanceof Error ? error.message : "That card could not be played." });
    return false;
  }
}

function takeOfflineCards(): boolean {
  if (!offlineGame || !offlinePlayerId) return false;
  try {
    offlineGame = applyTakeNextPlayerCards(offlineGame, offlinePlayerId);
    publishOfflineGame();
    scheduleOfflineTurn();
    return true;
  } catch (error) {
    useNativeGameStore.setState({ error: error instanceof Error ? error.message : "Those cards cannot be taken now." });
    return false;
  }
}

function sendOfflineChat(bodyInput: string): boolean {
  if (!offlineGame || !offlinePlayerId) return false;
  const body = bodyInput.trim().slice(0, 180);
  const player = offlineGame.players.find((candidate) => candidate.id === offlinePlayerId);
  if (!body || !player) return false;
  const next = cloneGameState(offlineGame);
  next.chatMessages = [...next.chatMessages, {
    id: `offline-chat-${Date.now()}`,
    at: Date.now(),
    playerId: player.id,
    username: player.username,
    avatar: player.avatar,
    body
  }].slice(-80);
  next.updatedAt = Date.now();
  offlineGame = next;
  publishOfflineGame();
  return true;
}

function sendOfflineReaction(emoji: string): boolean {
  if (!offlineGame || !offlinePlayerId) return false;
  const player = offlineGame.players.find((candidate) => candidate.id === offlinePlayerId);
  if (!player) return false;
  const next = cloneGameState(offlineGame);
  next.reactions = [{
    id: `offline-reaction-${Date.now()}`,
    at: Date.now(),
    playerId: player.id,
    username: player.username,
    emoji
  }, ...next.reactions].slice(0, 20);
  next.updatedAt = Date.now();
  offlineGame = next;
  publishOfflineGame();
  return true;
}

function updateOfflineSettings(settings: Partial<GameSettings>): boolean {
  if (!offlineGame) return false;
  offlineGame = { ...offlineGame, settings: normalizeSettings({ ...offlineGame.settings, ...settings, voiceEnabled: false }) };
  publishOfflineGame();
  return true;
}

function setOfflineAutoPlay(enabled: boolean): boolean {
  if (!offlineGame || !offlinePlayerId) return false;
  const next = cloneGameState(offlineGame);
  const player = next.players.find((candidate) => candidate.id === offlinePlayerId);
  if (!player) return false;
  player.autoPlayEnabled = enabled;
  player.controlState = enabled ? "auto-play" : "human";
  player.connectionState = "online";
  offlineGame = next;
  publishOfflineGame();
  scheduleOfflineTurn();
  return true;
}

function restartOfflineRound(): boolean {
  if (!offlineGame) return false;
  try {
    offlineGame = startRound(offlineGame);
    lastOfflineThullaId = undefined;
    publishOfflineGame();
    scheduleOfflineTurn();
    return true;
  } catch (error) {
    useNativeGameStore.setState({ error: error instanceof Error ? error.message : "The next offline hand could not start." });
    return false;
  }
}

function restartOfflineMatch(): boolean {
  return startOfflineBotMatch(offlineDifficulty, offlinePlayerCount, offlineSettings);
}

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
    localMatch: false,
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
  stopOfflineTurn();
  offlineGame = undefined;
  offlinePlayerId = undefined;
  lastOfflineThullaId = undefined;
  void rememberRoom(undefined);
  useNativeGameStore.setState({
    roomState: null,
    hand: [],
    playerId: undefined,
    activeRoomCode: undefined,
    activeGame: undefined,
    localMatch: false,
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
