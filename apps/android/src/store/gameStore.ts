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
  applyTemporaryBotMove,
  applyTimeoutAutoPlay,
  BOT_NAMES,
  chooseBotMove,
  cloneGameState,
  createGameState,
  createPlayer,
  normalizeSettings,
  startRound,
  toPublicGameState,
  DEAL_ANIMATION_MS, TRICK_REVEAL_MS
} from "@getaway-cards/shared";
import { io, type Socket } from "socket.io-client";
import { create, type StoreApi, type UseBoundStore } from "zustand";

import { API_URL } from "@/config/env";
import { createNativeSocketOptions } from "@/network/nativeSocketOptions";
import { getGuestIdentity } from "@/services/identity";
import { getNativeIdentity, refreshNativeAuthToken } from "@/store/authStore";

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
  retryNumber?:number;
  connectionState: NativeConnectionState;
  connectionMessage?: string;
  connectionNoticeDismissed: boolean;
  lastMoveLatencyMs?:number;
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
  awaySeat?: { game: ActiveGameSummary; matchId: string; seatId: string; spectatorId: string };
  awayResult?: { outcome: string; summary: string };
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
  setReady: (ready: boolean,stake?:number) => Promise<boolean>;
  startGame: (stake?:number) => Promise<boolean>;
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
let onlineRoomGeneration = 0;
let pendingPlay: {key:string} | undefined;

function sameHand(a:Card[],b:Card[]) {
  return a.length===b.length && a.every((card,i)=>card.id===b[i]?.id);
}

let onlineRecoveryRequest = 0;
let recoveringRequest:number|undefined;

export function getNativeSocket(): Socket<ServerToClientEvents, ClientToServerEvents> {
  if (socket) return socket;
  socket = io(API_URL, createNativeSocketOptions());
  installSocketListeners(socket);
  return socket;
}

function updateRealtimeConnection(connectionState: "connected" | "reconnecting" | "offline" | "error"): void {
  const state = useNativeGameStore.getState();
  if (state.localMatch) return;
  if (connectionState === "connected") {
    // A live transport is not proof that its previous seat still exists.
    // Only a server room snapshot or successful rejoin validates that seat.
    if (state.activeRoomCode && state.roomState?.status !== "game_over" && state.connectionState !== "connected") {
      updateRealtimeConnection("reconnecting");
      return;
    }
    useNativeGameStore.setState({ connectionState, connectionMessage: undefined, connectionNoticeDismissed: false });
    return;
  }

  // Room discovery also reconnects in the background. A remembered code alone
  // does not mean this player has an unfinished online table to recover.
  const table = state.roomState ?? state.activeGame;
  if (!table || table.status === "game_over" || table.roomCode === OFFLINE_ROOM_CODE) {
    useNativeGameStore.setState({
      connectionState: connectionState === "offline" ? "offline" : "idle",
      connectionMessage: undefined,
      connectionNoticeDismissed: false
    });
    return;
  }

  // Keep one message for the outage, rather than alternating on every retry.
  // Dismissing it lasts until recovery or until the player leaves the table.
  const connectionMessage = connectionState === "offline"
    ? "You are offline. Reconnect to return to your table."
    : connectionState === "error"
      ? "Your online session ended. Rejoin the table to continue."
      : "Connection lost. Reconnecting to your table...";
  useNativeGameStore.setState({
    connectionState,
    connectionMessage: state.connectionNoticeDismissed ? undefined : connectionMessage
  });
}

function installSocketListeners(client: Socket<ServerToClientEvents, ClientToServerEvents>): void {
  const stateUpdate = (roomState: PublicGameState) => {
    const away = useNativeGameStore.getState().awaySeat;
    if (away?.game.roomCode === roomState.roomCode) {
      if (roomState.status === "game_over" && roomState.matchId === away.matchId) finishAway(roomState);
      return;
    }
    if (roomState.spectators.some(p => p.isYou && p.replacedPlayerId) && roomState.status === "game_over") return;
    if (retiredRoom === roomState.roomCode && !roomState.players.some(p => p.isYou)) return;
    const previous = useNativeGameStore.getState();
    if (previous.localMatch) return;
    const old=previous.roomState;
    if(old?.matchId===roomState.matchId && old?.roomCode===roomState.roomCode && old.updatedAt>roomState.updatedAt) return;
    if (previous.activeRoomCode !== roomState.roomCode || previous.roomState?.matchId !== roomState.matchId) onlineRoomGeneration++;
    const self = roomState.players.find((candidate) => candidate.isYou);
    const trick = roomState.lastTrick;
    const prior = previous.roomState;
    const giver = trick?.plays?.find(play => play.offSuit) ?? trick?.plays?.at(-1);
    // Socket events and snapshots can cross in transit. Resolve a live pickup
    // from the trick itself, but never replay it on a join or recovery.
    const impact = prior?.roomCode === roomState.roomCode && prior.matchId === roomState.matchId &&
      prior.round === roomState.round && previous.connectionState === "connected" &&
      trick?.hasThulla && trick.pickedUpById && giver && prior.lastTrick?.id !== trick.id &&
      previous.lastThulla?.trickId !== trick.id ? {
        eventId: "thulla:" + roomState.roomCode + ":" + trick.id, roomId: roomState.roomCode,
        trickId: trick.id, turnId: prior.turnId ?? trick.id, giverPlayerId: giver.playerId,
        receiverPlayerId: trick.pickedUpById, at: trick.resolvedAt
      } : undefined;
    if (previous.activeRoomCode !== roomState.roomCode) void rememberRoom(roomState.roomCode);
    useNativeGameStore.setState({
      ...(impact ? { lastThulla: impact } : {}),
      ...(self?.hand && !sameHand(previous.hand,self.hand) ? {hand:self.hand} : {}),
      ...(prior?.turnId!==roomState.turnId || prior?.matchId!==roomState.matchId ? {selectedCardId:undefined} : {}),
      roomState,
      lastCompletedState: roomState.status === "game_over" ? roomState : useNativeGameStore.getState().lastCompletedState,
      playerId: self?.id ?? useNativeGameStore.getState().playerId,
      activeRoomCode: roomState.roomCode,
      activeGame: activeGameFromState(roomState),
      localMatch: false,
      connectionState: "connected",
      connectionMessage: undefined,
      connectionNoticeDismissed: false,
      error: undefined
    });
  };

  client.on("connect", () => {
    useNativeGameStore.setState({retryNumber:0});
    modernSnapshots = false;
    const away = useNativeGameStore.getState().awaySeat;
    if (away) { void reconnectAway(away); return; }
    if (useNativeGameStore.getState().localMatch) return;
    const roomCode = useNativeGameStore.getState().activeRoomCode;
    if (roomCode) void reconnectToRoom(roomCode);
    else updateRealtimeConnection("connected");
  });
  client.on("disconnect", (reason) => {
    pendingPlay=undefined;
    onlineRecoveryRequest++;
    recoveringRequest=undefined;
    const state = useNativeGameStore.getState();
    if (state.localMatch || state.connectionState === "offline") return;
    updateRealtimeConnection(reason === "io server disconnect" ? "error" : "reconnecting");
  });
  client.io.on("reconnect_attempt", (attempt) => {
    useNativeGameStore.setState({retryNumber:attempt});
    const state = useNativeGameStore.getState();
    if (state.localMatch || state.connectionState === "offline") return;
    updateRealtimeConnection("reconnecting");
  });
  client.io.on("reconnect_error", () => {
    const state = useNativeGameStore.getState();
    if (state.localMatch || state.connectionState === "offline") return;
    updateRealtimeConnection("reconnecting");
  });
  // Modern servers also send a hand-stripped legacy copy for every update.
  let modernSnapshots = false;
  client.on("room:state", snapshot => { modernSnapshots = true; stateUpdate(snapshot); });
  client.on("roomState", snapshot => { if (!modernSnapshots) stateUpdate(snapshot); });
  client.on("privateHand", ({ hand, playerId }) => {
    const state = useNativeGameStore.getState();
    if (state.localMatch || state.awaySeat) return;
    if (!state.playerId || (state.playerId === playerId && !sameHand(state.hand,hand))) useNativeGameStore.setState({ hand, playerId });
  });
  client.on("chat:message", (message) => { if (!useNativeGameStore.getState().awaySeat) appendChat(message); });
  client.on("reaction:message", (reaction) => { if (!useNativeGameStore.getState().awaySeat) appendReaction(reaction); });
  client.on("game:thulla", lastThulla => {
    const current = useNativeGameStore.getState();
    if (current.localMatch || current.awaySeat || current.activeRoomCode !== lastThulla.roomId ||
        current.lastThulla?.trickId === lastThulla.trickId) return;
    useNativeGameStore.setState({ lastThulla });
  });
  client.on("room:list", (rooms) => useNativeGameStore.setState({ rooms }));
  client.on("room:error", (error) => useNativeGameStore.setState({ error }));
  client.on("gameError", (error) => useNativeGameStore.setState({ error }));
  client.on("room:closed", ({ message, roomCode }) => {
    if (roomCode && roomCode === retiredRoom) return;
    if (roomCode && useNativeGameStore.getState().awaySeat?.game.roomCode === roomCode) { finishAway(); return; }
    if (useNativeGameStore.getState().localMatch) return;
    onlineRoomGeneration++;
    void rememberRoom(undefined);
    useNativeGameStore.setState({
      roomState: null,
      hand: [],
      playerId: undefined,
      activeRoomCode: undefined,
      activeGame: undefined,
      localMatch: false,
      connectionState: "idle",
      connectionMessage: undefined,
      connectionNoticeDismissed: false,
      notice: message
    });
  });
}

export const useNativeGameStore: UseBoundStore<StoreApi<NativeGameStore>> = create<NativeGameStore>((set, get) => ({
  connectionState: "idle",
  connectionNoticeDismissed: false,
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
    onlineRoomGeneration++;
    set({ connectionState: "connecting", connectionMessage: "Creating your room...", error: undefined });
    try { return applyJoinResponse(await emitJoin("room:create", { ...(await profilePayload()), settings, visibility })); }
    catch (error) { return failOnlineJoin(error); }
  },
  joinRoom: async (roomCode, asSpectator = false) => {
    if(!asSpectator && get().awaySeat?.game.roomCode===cleanRoomCode(roomCode)) return returnToTable(roomCode);
    onlineRoomGeneration++;
    set({ connectionState: "connecting", connectionMessage: "Joining the room...", error: undefined });
    try { return applyJoinResponse(await emitJoin("room:join", {
      ...(await profilePayload()),
      roomCode: cleanRoomCode(roomCode),
      asSpectator
    })); } catch (error) { return failOnlineJoin(error); }
  },
  playWithBots: async (difficulty, botCount, settings) => {
    set({ connectionState: "connecting", connectionMessage: "Preparing the offline table...", error: undefined });
    return startOfflineBotMatch(difficulty, botCount + 1, settings);
  },
  startTournament: async (nationCode, difficulty, options = {}) => {
    onlineRoomGeneration++;
    set({ connectionState: "connecting", connectionMessage: "Entering the tournament...", error: undefined });
    try { return applyJoinResponse(await emitJoin("room:startTournament", {
      ...(await profilePayload()), nationCode, difficulty, ...options
    })); } catch (error) { return failOnlineJoin(error); }
  },
  findActiveGame: async () => {
    if (get().awaySeat) return;
    if (get().localMatch) return;
    const generation = onlineRoomGeneration;
    const expectedRoomCode = get().activeRoomCode;
    const isCurrent = () => !get().localMatch && onlineRoomGeneration === generation && get().activeRoomCode === expectedRoomCode;
    let profile;
    try { profile = await profilePayload(); } catch { return; }
    if (!isCurrent()) return;
    const response = await ackEmit("player:findActiveGame", profile) as ActiveGameResponse;
    if (!isCurrent()) return;
    if (!response.ok) return;
    const activeGame = response.game;
    if (activeGame) {
      set({ activeGame, activeRoomCode: activeGame.roomCode });
      void rememberRoom(activeGame.roomCode);
      return;
    }
    if (activeGameFromState(get().roomState)) {
      expireRecoveredRoom();
      return;
    }
    set({ activeGame: undefined, activeRoomCode: undefined });
    void rememberRoom(undefined);
  },
  rejoinActiveGame: async () => {
    if (get().awaySeat && !get().localMatch) return get().reclaimSeat();
    const current = get().roomState;
    if (get().localMatch) return Boolean(current?.players.some((candidate) => candidate.isYou));
    const protectedSpectator = current?.spectators.find(
      (candidate) => candidate.isYou && candidate.replacedPlayerId
    );
    if (protectedSpectator) return get().reclaimSeat();
    return reconnectToRoom(get().activeRoomCode, true);
  },
  addBot: async (difficulty) => roomBasic("room:addBot", { roomCode: requiredRoomCode(), difficulty }),
  setReady: async (ready,stake=0) => roomBasic("playerReady", { roomCode: requiredRoomCode(), ready, stake, stakeSeats:get().roomState?.players.length, stakeMatch:get().roomState?.matchId }),
  startGame: async (stake=0) => roomBasic("startGame", {...roomAction(),stake,stakeSeats:get().roomState?.players.length,stakeMatch:get().roomState?.matchId}),
  nextRound: async () => get().localMatch ? restartOfflineRound() : roomBasic("game:nextRound", roomAction()),
  rematch: async () => get().localMatch ? restartOfflineMatch() : roomBasic("game:rematch", roomAction()),
  selectCard: (cardId) => set((state) => ({ selectedCardId: state.selectedCardId === cardId ? undefined : cardId })),
  playCard: async (cardId) => {
    const state = get();
    if (!state.roomState || !state.hand.some((candidate) => candidate.id === cardId)) return false;
    const player = state.roomState.players.find((candidate) => candidate.isYou);
    if (player && (player.autoPlayEnabled || player.controlState !== "human")) {
      set({ error: "Tap Take Control before playing a card." });
      return false;
    }
    if (state.localMatch) {
      const ok = playOfflineCard(cardId);
      if (ok) set({ selectedCardId: undefined });
      return ok;
    }
    const {roomCode,matchId,turnId}=state.roomState;
    if(state.connectionState!=="connected" || !getNativeSocket().connected) return false;
    const key=JSON.stringify([roomCode,matchId,turnId]);
    if(pendingPlay?.key===key) return false;
    const request={key};
    pendingPlay=request;
    const submitted=Date.now();
    const current=()=>{
      const live=get();
      return pendingPlay===request && !live.localMatch && live.roomState?.matchId===matchId &&
        live.roomState?.roomCode===roomCode && live.roomState?.turnId===turnId;
    };
    try {
      const response=await ackEmit("playCard",{roomCode,cardId,turnId}) as BasicResponse;
      if(response.ok && pendingPlay===request && get().roomState?.matchId===matchId) {
        set({lastMoveLatencyMs:Math.max(1,Date.now()-submitted)});
      }
      if(current()) {
        if(response.ok) set({selectedCardId:undefined,error:undefined});
        else set({error:response.error ?? "Could not play that card. Try again."});
      }
      return response.ok;
    } catch {
      if(current()) set({error:"Could not play that card. Try again."});
      return false;
    } finally {if(pendingPlay===request) pendingPlay=undefined;}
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
  takeNextPlayerCards: async () => {
    const player = get().roomState?.players.find((candidate) => candidate.isYou);
    if (player && (player.autoPlayEnabled || player.controlState !== "human")) {
      set({ error: "Tap Take Control before taking cards." });
      return false;
    }
    return get().localMatch ? takeOfflineCards() : roomBasic("game:takeNextPlayerCards", roomAction());
  },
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
    const generation = onlineRoomGeneration;
    const roomCode = get().activeRoomCode;
    const response = await ackEmit("room:reclaimSeat", roomAction());
    if (get().localMatch || onlineRoomGeneration !== generation || get().activeRoomCode !== roomCode) return false;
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
    if (get().localMatch || get().activeRoomCode !== roomCode) return false;
    if (!response.ok) {
      set({ error: response.error ?? "The table could not be left." });
      return false;
    }
    if (replaceWithBot && response.stayedAsSpectator && response.state) {
      const snapshot: PublicGameState = response.state;
      const spectator = snapshot.spectators.find(p => p.isYou && p.replacedPlayerId);
      const game = activeGameFromState(snapshot);
      if (game && spectator?.replacedPlayerId) {
        onlineRoomGeneration++;
        retiredRoom = undefined;
        set({ awaySeat: { game, matchId: snapshot.matchId, seatId: spectator.replacedPlayerId, spectatorId: spectator.id },
          activeGame: game, roomState: null, playerId: spectator.id, hand: [], selectedCardId: undefined,
          lastThulla: undefined, lastCompletedState: null, notice: undefined, error: undefined });
        return true;
      }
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
  clearMessage: () => set((state) => ({
    error: undefined,
    notice: undefined,
    connectionMessage: undefined,
    connectionNoticeDismissed: state.connectionNoticeDismissed || Boolean(state.connectionMessage)
  })),
  setOffline: (offline) => {
    if (!offline && !get().localMatch && get().connectionState === "offline" && socket?.connected && get().activeRoomCode) {
      void reconnectToRoom(get().activeRoomCode);
      return;
    }
    updateRealtimeConnection(offline ? "offline" : socket?.connected ? "connected" : "reconnecting");
  },
  leaveMatchForNetworkIssue: () => {
    if (get().localMatch) return;
    set({
      roomState: null,
      hand: [],
      selectedCardId: undefined,
      connectionState: "error",
      connectionMessage: undefined,
      notice: "Connection interrupted. Rejoin your online table when you are back online."
    });
  }
}));

// Anchor the local deal to first layout. Re-entering a hand must never reset a turn.
let mountedRound: string | undefined;
export function mountOfflineDeal(matchId:string,round:number) {
  const game=offlineGame;
  const key=matchId+":"+round;
  if(!game || game.matchId!==matchId || game.round!==round || mountedRound===key ||
      game.status!=="playing" || !game.dealEndsAt || game.lastTrick || game.trick.length) return;
  mountedRound=key;
  const start=Date.now()+DEAL_ANIMATION_MS;
  const deadline=start+game.settings.turnSeconds*1000;
  offlineGame={...game,dealEndsAt:start,turnStartedAt:start,turnDeadline:deadline,turnEndsAt:deadline};
  publishOfflineGame();
  scheduleOfflineTurn();
}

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
  if (game.lastTrick) {
    const trickId = game.lastTrick.id;
    const clearAt = game.lastTrick.resolvedAt + TRICK_REVEAL_MS;
    // Publish cleanup independently of the next move, including human-controlled turns.
    offlineTurnTimer = setTimeout(() => {
      if (!offlineGame || offlineGame.lastTrick?.id !== trickId) return;
      const next = cloneGameState(offlineGame);
      next.lastTrick = undefined;
      if (next.winCelebration && next.winCelebration.endsAt <= Date.now()) next.winCelebration = undefined;
      const startsAt = Math.max(Date.now(), next.winCelebration?.endsAt ?? 0);
      next.turnStartedAt = startsAt;
      next.turnDeadline = startsAt + next.settings.turnSeconds * 1_000;
      next.turnEndsAt = next.turnDeadline;
      next.updatedAt = Date.now();
      offlineGame = next;
      publishOfflineGame();
      scheduleOfflineTurn();
    }, Math.max(0, clearAt - now));
    return;
  }
  const availableAt = Math.max(
    now,
    game.dealEndsAt ?? 0,
    game.winCelebration?.endsAt ?? 0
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
        ? (active.isBot ? applyMove : applyTemporaryBotMove)(current, active.id, chooseBotMove(current, active.id, active.botDifficulty ?? offlineDifficulty), Date.now())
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
  if (!enabled) {
    player.consecutiveTimeouts = 0;
    player.missedTurnStreak = 0;
    if (next.status === "playing" && next.activePlayerId === player.id) {
      const availableAt = Math.max(Date.now(), next.dealEndsAt ?? 0, next.winCelebration?.endsAt ?? 0, next.lastTrick ? next.lastTrick.resolvedAt + TRICK_REVEAL_MS : 0);
      next.turnStartedAt = availableAt;
      next.turnDeadline = availableAt + next.settings.turnSeconds * 1_000;
      next.turnEndsAt = next.turnDeadline;
    }
  }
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

function failOnlineJoin(error: unknown): false {
  useNativeGameStore.setState({ connectionState: "error", connectionMessage: undefined,
    error: error instanceof Error ? error.message : "Your online session could not be restored. Sign in again." });
  return false;
}

async function profilePayload() {
  const session = await getGuestIdentity();
  await refreshNativeAuthToken();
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

export function applyJoinResponse(response: RoomJoinResponse): boolean {
  if (!response.ok || !response.state || !response.roomCode) {
    useNativeGameStore.setState({
      connectionState: "error",
      connectionMessage: undefined,
      error: response.error ?? "The room could not be joined."
    });
    return false;
  }
  onlineRoomGeneration++;
  retiredRoom = undefined;
  void rememberRoom(response.roomCode);
  useNativeGameStore.setState({
    roomState: response.state,
    selectedCardId:undefined,
    lastMoveLatencyMs:undefined,
    hand: response.state.players.find(p => p.isYou)?.hand ?? (useNativeGameStore.getState().roomState?.matchId===response.state.matchId ? useNativeGameStore.getState().hand : []),
    awaySeat: undefined,
    lastCompletedState: null,
    playerId: response.playerId,
    activeRoomCode: response.roomCode,
    activeGame: activeGameFromState(response.state),
    localMatch: false,
    connectionState: "connected",
    connectionMessage: undefined,
    connectionNoticeDismissed: false,
    error: undefined,
    notice: undefined
  });
  return true;
}

async function reconnectToRoom(roomCode?: string, reportError = false): Promise<boolean> {
  const generation = onlineRoomGeneration;
  const request = ++onlineRecoveryRequest;
  const isCurrent = () => {
    const state = useNativeGameStore.getState();
    return !state.localMatch && onlineRoomGeneration === generation && onlineRecoveryRequest === request && state.activeRoomCode === roomCode;
  };
  if (!isCurrent()) return false;
  if (reportError) useNativeGameStore.setState({ error: undefined });
  const away = useNativeGameStore.getState().awaySeat;
  if (away) return reconnectAway(away);
  recoveringRequest=request;
  if (roomCode) updateRealtimeConnection("reconnecting");
  else useNativeGameStore.setState({ connectionState: "connecting", error: undefined });
  try {
    const profile = await profilePayload();
    if (!isCurrent()) return false;
    const response = await emitJoin("player:rejoinActive", {...profile,targetRoomCode:roomCode});
    if (!isCurrent()) return false;
    if (response.ok) return applyJoinResponse(response);
    if (response.error === "No active game was found for this account." || response.error === "Room not found.") {
      expireRecoveredRoom();
      return false;
    }
    updateRealtimeConnection("reconnecting");
    if (reportError) useNativeGameStore.setState({ error: response.error ?? "Your table could not be recovered. Try again." });
  } catch {
    if (!isCurrent()) return false;
    updateRealtimeConnection("reconnecting");
    if (reportError) useNativeGameStore.setState({ error: "Your table could not be recovered. Try again." });
  } finally {
    if(recoveringRequest===request) recoveringRequest=undefined;
  }
  return false;
}

function expireRecoveredRoom(): void {
  clearActiveRoom();
  useNativeGameStore.setState({ error: undefined, notice: "That online table has ended. Start a new match." });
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

let retiredRoom: string | undefined;
type AwaySeat = NonNullable<ReturnType<typeof useNativeGameStore.getState>["awaySeat"]>;

async function reconnectAway(away: AwaySeat) {
  const profile = await profilePayload().catch(() => undefined);
  if (!profile || useNativeGameStore.getState().awaySeat !== away) return false;
  const response = await emitJoin("room:join", { ...profile, roomCode: away.game.roomCode, asSpectator: true });
  if (useNativeGameStore.getState().awaySeat !== away) return false;
  if (response.state?.status === "game_over") { finishAway(response.state); return false; }
  if (!response.ok) {
    if (/no room|not found|complete/i.test(response.error ?? "")) finishAway();
    return false;
  }
  if (response.state?.matchId !== away.matchId || !response.state.spectators.some(p => p.isYou && p.replacedPlayerId === away.seatId)) {
    finishAway();
    return false;
  }
  if (!useNativeGameStore.getState().localMatch) updateRealtimeConnection("connected");
  return true;
}

function finishAway(final?: PublicGameState) {
  const current = useNativeGameStore.getState();
  const away = current.awaySeat;
  if (!away) return;
  retiredRoom = away.game.roomCode;
  const winner = final?.championId ?? final?.winnerId;
  const name = (id?: string) => id === away.seatId ? "You" : final?.players.find(p => p.id === id)?.username;
  const outcome = !final ? "Table closed" : winner === away.seatId ? "You won" : final.bhabhiId === away.seatId ? "You were Bhabhi" : "You escaped";
  const summary = final ? [name(winner) && ("Winner · " + name(winner)), name(final.bhabhiId) && ("Bhabhi · " + name(final.bhabhiId))].filter(Boolean).join("    ") : "Your seat has been released.";
  useNativeGameStore.setState({ awaySeat: undefined, awayResult: { outcome, summary } });
  if (!current.localMatch && current.activeRoomCode === away.game.roomCode) clearActiveRoom();
  else void rememberRoom(undefined);
  if (socket?.connected && final) void ackEmit("room:quit", { roomCode: away.game.roomCode, replaceWithBot: false });
}

function clearActiveRoom(): void {
  onlineRoomGeneration++;
  stopOfflineTurn();
  offlineGame = undefined;
  offlinePlayerId = undefined;
  lastOfflineThullaId = undefined;
  const away = useNativeGameStore.getState().awaySeat;
  void rememberRoom(away?.game.roomCode);
  useNativeGameStore.setState({
    roomState: null,
    lastCompletedState: null,
    hand: [],
    playerId: away?.spectatorId,
    activeRoomCode: away?.game.roomCode,
    activeGame: away?.game,
    localMatch: false,
    selectedCardId: undefined,
    lastThulla: undefined,
    connectionState: socket?.connected ? "connected" : "idle",
    connectionMessage: undefined,
    connectionNoticeDismissed: false
  });
}

async function rememberRoom(roomCode: string | undefined): Promise<void> {
  roomCode ??= useNativeGameStore.getState().awaySeat?.game.roomCode;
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

export async function listTables(): Promise<ActiveGameResponse> {
  return ackEmit("player:findActiveGame", await profilePayload());
}

let returning=false;
export async function returnToTable(code:string) {
  const roomCode=cleanRoomCode(code);
  const store=useNativeGameStore;
  if(returning || !roomCode) return false;
  returning=true;
  try {
    const current=store.getState();
    if(current.awaySeat?.game.roomCode===roomCode && current.activeRoomCode===roomCode &&
       !current.localMatch && getNativeSocket().connected && await current.reclaimSeat()) return true;
    // Older servers check roomCode before they accept a rejoin request.
    const joined=await emitJoin("room:join",{...await profilePayload(),roomCode});
    if(!joined.ok || !joined.state) return applyJoinResponse(joined);
    if(joined.state.spectators.some(p=>p.isYou && p.replacedPlayerId)){
      const restored=await ackEmit("room:reclaimSeat",{roomCode});
      return applyJoinResponse(restored);
    }
    if(!joined.state.players.some(p=>p.isYou)) {
      store.setState({error:"Your seat is no longer available."});
      return false;
    }
    return applyJoinResponse(joined);
  } catch(error){return failOnlineJoin(error);}
  finally {returning=false;}
}


// Retry the seat lookup only while the same match is still interrupted.
let seatRetry=false;
export async function retryTable(matchId:string){
  const state=useNativeGameStore.getState();
  if(seatRetry || recoveringRequest!==undefined || state.localMatch || state.awaySeat || state.roomState?.matchId!==matchId ||
    state.roomState.status==="game_over" || state.connectionState==="connected") return;
  if(!getNativeSocket().connected){connectSocket();return;}
  seatRetry=true;
  try {await reconnectToRoom(state.activeRoomCode,true);}
  finally {seatRetry=false;}
}
