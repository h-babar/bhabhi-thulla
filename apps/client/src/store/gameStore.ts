import type {
  AccountType,
  ActiveGameSummary,
  BasicResponse,
  BotDifficulty,
  ChatMessage,
  ClientToServerEvents,
  GameSettings,
  PublicGameState,
  QuitRoomResponse,
  ReactionMessage,
  RoomJoinResponse,
  RoomListItem,
  RoomMode,
  RoomVisibility,
  ServerToClientEvents,
  Suit,
  ThullaEventPayload
} from "@getaway-cards/shared";
import { DEFAULT_PLAYER_AUDIO_PREFERENCES, OnlineMatchmakingClient, type OnlineSearchState } from "@getaway-cards/shared";
import { io, type Socket } from "socket.io-client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { API_URL } from "../lib/api.js";
import type { ShareableMatchResult } from "../lib/matchResults.js";
import { primeBackgroundMusic, stopBackgroundMusic } from "../lib/music.js";
import { configureGameAudio, gameAudio, playSound, primeGameAudio } from "../lib/sound.js";
import { useEngagementStore } from "./engagementStore.js";

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type ThemeMode = "light" | "dark";
export type CardStyle =
  | "classic"
  | "royal"
  | "midnight"
  | "neon"
  | "minimal"
  | "heritage"
  | "carbon"
  | "championship";
export type TableTheme =
  | "casino"
  | "emerald"
  | "midnight"
  | "royal"
  | "neon"
  | "mahogany"
  | "velvet"
  | "ice"
  | "obsidian"
  | "sapphire"
  | "crimson"
  | "platinum"
  | "jungle"
  | "aurora"
  | "monaco"
  | "blackGold"
  | "oxford"
  | "amethyst"
  | "championship"
  | "bordeaux"
  | "carbon"
  | "pearl";
export type TableLayout = "grand" | "stadium" | "classic" | "compact" | "lounge" | "arena";
export type WeatherTheme = "sunny" | "night" | "rain" | "winter" | "festival" | "mist" | "embers";
type Screen = "home" | "room" | "tournaments";
type SocketStatus = "offline" | "connecting" | "online";
export type MatchLaunchKind =
  | "create"
  | "join"
  | "quick"
  | "bots"
  | "tournament"
  | "start"
  | "nextRound"
  | "rejoin";

export interface MatchLaunchState {
  kind: MatchLaunchKind;
  startedAt: number;
}

export interface TournamentLaunchOptions {
  eventId?: string;
  eventName?: string;
  reward?: string;
  offline?: boolean;
  turnSeconds?: number;
}

export interface MatchRematchContext {
  roomMode?: RoomMode;
  settings: GameSettings;
  difficulty: BotDifficulty;
  botCount: number;
  continueTournamentStage?: boolean;
  tournament?: TournamentLaunchOptions & { nationCode: string };
}

interface GameStore {
  onlineSearch?: OnlineSearchState;
  cancelOnlineSearch: () => void;
  finishOnlineSearch: () => void;
  socketStatus: SocketStatus;
  matchLaunch?: MatchLaunchState;
  screen: Screen;
  username: string;
  avatar: string;
  accountType: Exclude<AccountType, "bot">;
  identityId?: string;
  authToken?: string;
  rankBadge?: string;
  sessionId?: string;
  playerId?: string;
  roomCode?: string;
  state?: PublicGameState;
  activeGame?: ActiveGameSummary;
  lastMatchResult?: ShareableMatchResult;
  matchRematchContext?: MatchRematchContext;
  matchResultOpen: boolean;
  matchResultPending: boolean;
  lastThullaEvent?: ThullaEventPayload;
  rooms: RoomListItem[];
  error?: string;
  theme: ThemeMode;
  muted: boolean;
  masterVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
  gameplaySoundsEnabled: boolean;
  gameplaySoundsVolume: number;
  uiSoundsEnabled: boolean;
  uiSoundsVolume: number;
  voiceEnabled: boolean;
  voiceVolume: number;
  hapticsEnabled: boolean;
  cardStyle: CardStyle;
  tableTheme: TableTheme;
  tableLayout: TableLayout;
  weatherTheme: WeatherTheme;
  goHome: () => void;
  returnHomeForNetworkProblem: () => void;
  resumeGame: () => void;
  openTournaments: () => void;
  connect: () => void;
  refreshRooms: () => void;
  updateProfile: (profile: { username?: string; avatar?: string }) => void;
  syncIdentity: (identity: {
    username: string;
    avatar: string;
    accountType: Exclude<AccountType, "bot">;
    identityId: string;
    authToken?: string;
    rankBadge?: string;
  }) => void;
  setTheme: (theme: ThemeMode) => void;
  setMuted: (muted: boolean) => void;
  setMasterVolume: (volume: number) => void;
  setMusicEnabled: (enabled: boolean) => void;
  setMusicVolume: (volume: number) => void;
  setGameplaySoundsEnabled: (enabled: boolean) => void;
  setGameplaySoundsVolume: (volume: number) => void;
  setUiSoundsEnabled: (enabled: boolean) => void;
  setUiSoundsVolume: (volume: number) => void;
  setVoiceEnabled: (enabled: boolean) => void;
  setVoiceVolume: (volume: number) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setCardStyle: (style: CardStyle) => void;
  setTableTheme: (theme: TableTheme) => void;
  setTableLayout: (layout: TableLayout) => void;
  setWeatherTheme: (theme: WeatherTheme) => void;
  captureMatchResult: (result: ShareableMatchResult, rematch: MatchRematchContext) => void;
  openMatchResult: () => void;
  closeMatchResult: () => void;
  rematchLastGame: () => void;
  hydrateTheme: () => void;
  createRoom: (settings?: Partial<GameSettings>, visibility?: RoomVisibility) => void;
  joinRoom: (roomCode: string, asSpectator?: boolean) => void;
  quickPlay: (difficulty?: BotDifficulty, settings?: Partial<GameSettings>) => void;
  playWithBots: (difficulty: BotDifficulty, botCount: number, settings?: Partial<GameSettings>) => void;
  startTournament: (nationCode: string, difficulty: BotDifficulty, options?: TournamentLaunchOptions) => void;
  addBot: (difficulty: BotDifficulty) => void;
  setReady: (ready: boolean) => void;
  startGame: () => void;
  nextRound: () => void;
  playCards: (cardIds: string[], declaredSuit?: Suit) => void;
  takeNextPlayerCards: () => void;
  drawCard: () => void;
  sendChat: (body: string) => void;
  sendReaction: (emoji: string) => void;
  updateRoomSettings: (settings: Partial<GameSettings>) => void;
  quitGame: (replaceWithBot?: boolean) => void;
  reclaimSeat: () => void;
  rejoinActiveGame: () => void;
  takeControl: () => void;
  setAutoPlay: (enabled: boolean) => void;
  leaveRoom: () => void;
  clearError: () => void;
  enterRoomFromSocial: (response: RoomJoinResponse) => void;
}

let socket: GameSocket | undefined;

export function getGameSocket(): GameSocket | undefined {
  return socket;
}

const initialTheme: ThemeMode = "dark";

function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.dataset.theme = theme;
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => {
      let matchLaunchGeneration = 0;
      let online: OnlineMatchmakingClient | undefined;
      const onlineController = () => {
        if (online) return online;
        const client = ensureSocket();
        online = new OnlineMatchmakingClient({
          connected: () => client.connected,
          connect: () => { client.connect(); },
          join: (payload, ack) => client.emit("matchmaking:join", payload, ack),
          leave: (payload, ack) => client.emit("matchmaking:leave", payload, ack)
        }, onlineSearch => set({ onlineSearch }), found => handleJoinResponse(found.room));
        return online;
      };

      const syncAudio = (overrides: Partial<GameStore> = {}): void => {
        const current = { ...get(), ...overrides };
        configureGameAudio({
          muted: current.muted,
          masterVolume: current.masterVolume,
          gameplayEnabled: current.gameplaySoundsEnabled,
          gameplayVolume: current.gameplaySoundsVolume,
          uiEnabled: current.uiSoundsEnabled,
          uiVolume: current.uiSoundsVolume,
          hapticsEnabled: current.hapticsEnabled
        });
      };

      const expireRoomSession = (message?: string): void => {
        matchLaunchGeneration += 1;
        set({
          screen: "home",
          roomCode: undefined,
          playerId: undefined,
          state: undefined,
          activeGame: undefined,
          matchLaunch: undefined,
          error: message
        });
      };

      const primeInteractiveAudio = (): void => {
        syncAudio();
        primeGameAudio();
        if (get().musicEnabled && !get().muted) {
          primeBackgroundMusic(get().musicVolume * get().masterVolume);
        }
      };

      const beginMatchLaunch = (kind: MatchLaunchKind): number => {
        primeInteractiveAudio();
        matchLaunchGeneration += 1;
        const startedAt = Date.now();
        set({ matchLaunch: { kind, startedAt }, error: undefined });
        return matchLaunchGeneration;
      };

      const isMissingRoomError = (message: string | undefined): boolean =>
        Boolean(message?.toLowerCase().includes("no room exists") || message?.toLowerCase().includes("room not found"));

      const handleJoinResponse = (
        response: RoomJoinResponse,
        options: { autoReconnect?: boolean; launchGeneration?: number } = {}
      ): void => {
        if (
          options.launchGeneration !== undefined &&
          options.launchGeneration !== matchLaunchGeneration
        ) {
          return;
        }
        if (!response.ok || !response.state || !response.roomCode || !response.playerId) {
          if (isMissingRoomError(response.error)) {
            expireRoomSession(
              options.autoReconnect
                ? undefined
                : "That room is no longer active. Create a new room or join a live code."
            );
            return;
          }

          set({ matchLaunch: undefined, error: response.error ?? "Unable to join room." });
          return;
        }

        set({
          roomCode: response.roomCode,
          playerId: response.playerId,
          sessionId: response.sessionId ?? get().sessionId,
          state: response.state,
          activeGame: undefined,
          lastMatchResult: undefined,
          matchRematchContext: undefined,
          matchResultOpen: false,
          matchResultPending: false,
          matchLaunch: undefined,
          screen: "room",
          error: undefined
        });
        playSound("click", get().muted);
      };

      const handleBasic = (response: BasicResponse, sound: "click" | "play" | "draw" | "none" = "click"): void => {
        if (!response.ok) {
          set({ error: response.error ?? "Action failed." });
          return;
        }

        if (sound !== "none") {
          playSound(sound, get().muted);
        }
      };

      const ensureSocket = (): GameSocket => {
        if (!socket) {
          socket = io(API_URL, {
            autoConnect: false,
            transports: ["websocket", "polling"]
          });

          socket.on("connect", () => {
            online?.connected();
            set({ socketStatus: "online", error: undefined });
            const {
              roomCode,
              sessionId,
              username,
              avatar,
              accountType,
              identityId,
              authToken,
              rankBadge
            } = get();
            socket?.emit("room:list", (rooms) => set({ rooms }));
            if (roomCode && sessionId) {
              socket?.emit(
                "reconnectPlayer",
                {
                  roomCode,
                  sessionId,
                  username,
                  avatar,
                  guestId: accountType === "guest" ? identityId : undefined,
                  accountType,
                  authToken,
                  profileId: accountType === "registered" ? identityId : undefined,
                  rankBadge
                },
                (response) => handleJoinResponse(response, { autoReconnect: true })
              );
            } else if (accountType === "registered" && authToken) {
              socket?.emit(
                "player:findActiveGame",
                {
                  username,
                  avatar,
                  accountType,
                  authToken,
                  profileId: identityId
                },
                (response) => {
                  if (response.ok) set({ activeGame: response.game });
                }
              );
            }
          });

          socket.on("disconnect", () => {
            online?.disconnected();
            set({ socketStatus: "offline" });
          });

          socket.on("connect_error", () => {
            // Socket.IO retries automatically. A single failed attempt is common
            // while the hosted server wakes and should not surface as a game error.
            set({ socketStatus: "offline" });
          });

          socket.on("room:state", (state) => {
            const previous = get().state;
            const becameGameOver =
              state.status !== previous?.status && state.status === "game_over";
            const startedNewHand =
              state.status === "playing" &&
              (previous?.status !== "playing" || previous.round !== state.round);
            const receivedRematchInvite = Boolean(
              state.rematch?.id && state.rematch.id !== previous?.rematch?.id
            );
            set((current) => ({
              state,
              screen: "room",
              error: undefined,
              matchLaunch: state.status === "playing" ? undefined : current.matchLaunch,
              matchResultOpen: startedNewHand
                ? false
                : receivedRematchInvite
                  ? true
                  : current.matchResultOpen,
              matchResultPending: startedNewHand ? false : current.matchResultPending
            }));
            if (state.tournament?.eventId && state.tournament.offline) {
              useEngagementStore.getState().syncOfflineCup(state.tournament);
            }
            if (becameGameOver) {
              const outcome = state.bhabhiId === get().playerId ? "bhabhi" : "win";
              playSound(outcome, get().muted, `outcome:${state.roomCode}:${state.round}:${state.status}`);
              gameAudio.duckForMajorEvent(2200);
            }
          });

          socket.on("matchmaking:update", update => online?.update(update));
          socket.on("matchmaking:rematch", ({ roomCode, requestId }) => {
            if (get().roomCode === roomCode && get().state?.roomMode === "online_quick_match") {
              const controller = onlineController();
              controller.prepare(profilePayload());
              controller.resumeRematch(requestId);
            }
          });
          socket.on("matchmaking:found", found => online?.found(found));
          socket.on("matchmaking:error", ({ requestId, error }) => online?.error(requestId, error));

          socket.on("game:thulla", (payload) => {
            if (payload.roomId !== get().roomCode) return;
            const received = payload.receiverPlayerId === get().playerId;
            playSound(received ? "thulla-received" : "thulla-given", get().muted, payload.eventId);
            gameAudio.duckForMajorEvent(1700);
            set({ lastThullaEvent: payload });
            window.setTimeout(() => {
              if (get().lastThullaEvent?.eventId === payload.eventId) {
                set({ lastThullaEvent: undefined });
              }
            }, 1500);
          });

          socket.on("room:error", (message) => {
            set({ matchLaunch: undefined, error: message });
          });

          socket.on("room:closed", (payload) => {
            if (get().roomCode !== payload.roomCode) {
              return;
            }

            stopBackgroundMusic();
            expireRoomSession(payload.reason === "match_complete" ? undefined : payload.message);
          });

          socket.on("gameError", (message) => {
            set({ matchLaunch: undefined, error: message });
          });

          socket.on("privateHand", ({ roomCode, playerId, hand }) => {
            set((current) => {
              if (!current.state || current.state.roomCode !== roomCode) {
                return {};
              }

              return {
                state: {
                  ...current.state,
                  players: current.state.players.map((player) =>
                    player.id === playerId
                      ? {
                          ...player,
                          hand,
                          handCount: hand.length,
                          isYou: true
                        }
                      : player
                  )
                }
              };
            });
          });

          socket.on("room:list", (rooms) => {
            set({ rooms });
          });

          socket.on("chat:message", (message) => {
            set((current) => ({
              state: current.state
                ? {
                    ...current.state,
                    chatMessages: current.state.chatMessages.some((item) => item.id === message.id)
                      ? current.state.chatMessages
                      : [message, ...current.state.chatMessages].slice(0, 60)
                  }
                : current.state
            }));
          });

          socket.on("reaction:message", (reaction) => {
            set((current) => ({
              state: current.state
                ? {
                    ...current.state,
                    reactions: current.state.reactions.some((item) => item.id === reaction.id)
                      ? current.state.reactions
                      : [reaction, ...current.state.reactions].slice(0, 20)
                  }
                : current.state
            }));
          });
        }

        if (!socket.connected) {
          set({ socketStatus: "connecting" });
          socket.connect();
        }

        return socket;
      };

      const profilePayload = () => ({
        username: get().username,
        avatar: get().avatar,
        sessionId: get().sessionId,
        guestId: get().accountType === "guest" ? get().identityId : undefined,
        accountType: get().accountType,
        authToken: get().authToken,
        profileId: get().accountType === "registered" ? get().identityId : undefined,
        rankBadge: get().rankBadge
      });

      const emitRoomAction = (
        event: "startGame" | "game:nextRound",
        sound: "click" | "deal" = "click"
      ): void => {
        const roomCode = get().roomCode;
        if (!roomCode) return;
        beginMatchLaunch(event === "startGame" ? "start" : "nextRound");
        ensureSocket().emit(event, { roomCode }, (response) => {
          if (!response.ok) set({ matchLaunch: undefined });
          handleBasic(response, sound === "deal" ? "click" : sound);
        });
      };

      return {
        cancelOnlineSearch: () => online?.cancel(),
        finishOnlineSearch: () => online?.finish(),
        socketStatus: "offline",
        screen: "home",
        username: "Guest",
        avatar: "Aero",
        accountType: "guest",
        rooms: [],
        matchResultOpen: false,
        matchResultPending: false,
        theme: initialTheme,
        muted: !DEFAULT_PLAYER_AUDIO_PREFERENCES.soundEnabled,
        masterVolume: DEFAULT_PLAYER_AUDIO_PREFERENCES.masterVolume,
        musicEnabled: DEFAULT_PLAYER_AUDIO_PREFERENCES.musicEnabled,
        musicVolume: DEFAULT_PLAYER_AUDIO_PREFERENCES.musicVolume,
        gameplaySoundsEnabled: DEFAULT_PLAYER_AUDIO_PREFERENCES.gameplaySoundsEnabled,
        gameplaySoundsVolume: DEFAULT_PLAYER_AUDIO_PREFERENCES.gameplaySoundsVolume,
        uiSoundsEnabled: DEFAULT_PLAYER_AUDIO_PREFERENCES.uiSoundsEnabled,
        uiSoundsVolume: DEFAULT_PLAYER_AUDIO_PREFERENCES.uiSoundsVolume,
        voiceEnabled: DEFAULT_PLAYER_AUDIO_PREFERENCES.voiceEnabled,
        voiceVolume: DEFAULT_PLAYER_AUDIO_PREFERENCES.voiceVolume,
        hapticsEnabled: DEFAULT_PLAYER_AUDIO_PREFERENCES.vibrationEnabled,
        cardStyle: "classic",
        tableTheme: "casino",
        tableLayout: "compact",
        weatherTheme: "sunny",
        goHome: () => {
          matchLaunchGeneration += 1;
          set({ screen: "home", matchLaunch: undefined, error: undefined });
        },
        returnHomeForNetworkProblem: () => {
          matchLaunchGeneration += 1;
          stopBackgroundMusic();
          socket?.disconnect();
          socket = undefined;
          set({
            socketStatus: "offline",
            screen: "home",
            roomCode: undefined,
            playerId: undefined,
            state: undefined,
            lastThullaEvent: undefined,
            activeGame: undefined,
            matchLaunch: undefined,
            error: "Network Problem. Try again."
          });
        },
        resumeGame: () => {
          if (get().state && get().roomCode) {
            set({ screen: "room", error: undefined });
          }
        },
        openTournaments: () => {
          set({ screen: "tournaments", error: undefined });
        },
        connect: () => {
          ensureSocket();
        },
        refreshRooms: () => {
          ensureSocket().emit("room:list", (rooms) => set({ rooms }));
        },
        updateProfile: (profile) => {
          set((current) => ({
            username: profile.username?.slice(0, 18) ?? current.username,
            avatar: profile.avatar?.slice(0, 24) ?? current.avatar
          }));
        },
        syncIdentity: (identity) => {
          set({
            username: identity.username.slice(0, 24),
            avatar: identity.avatar.slice(0, 24),
            accountType: identity.accountType,
            identityId: identity.identityId,
            authToken: identity.authToken,
            rankBadge: identity.rankBadge
          });
          if (identity.accountType === "registered" && identity.authToken) {
            ensureSocket().emit(
              "player:findActiveGame",
              {
                username: identity.username,
                avatar: identity.avatar,
                accountType: identity.accountType,
                authToken: identity.authToken,
                profileId: identity.identityId,
                rankBadge: identity.rankBadge
              },
              (response) => {
                if (response.ok) set({ activeGame: response.game });
              }
            );
          } else {
            set({ activeGame: undefined });
          }
        },
        setTheme: (theme) => {
          applyThemeToDocument(theme);
          set({ theme });
        },
        setMuted: (muted) => {
          set({ muted });
          syncAudio({ muted });
          if (muted) {
            stopBackgroundMusic();
          } else {
            playSound("click", false);
            if (get().musicEnabled && get().state?.status === "playing") {
              primeBackgroundMusic(get().musicVolume * get().masterVolume);
            }
          }
        },
        setMasterVolume: (masterVolume) => {
          const value = Math.max(0, Math.min(1, masterVolume));
          set({ masterVolume: value });
          syncAudio({ masterVolume: value });
        },
        setMusicEnabled: (musicEnabled) => {
          set({ musicEnabled });
          if (musicEnabled) {
            primeBackgroundMusic(get().musicVolume * get().masterVolume);
          } else {
            stopBackgroundMusic();
          }
        },
        setMusicVolume: (musicVolume) => {
          const value = Math.max(0, Math.min(1, musicVolume));
          set({ musicVolume: value });
          if (get().musicEnabled && !get().muted) {
            primeBackgroundMusic(value * get().masterVolume);
          }
        },
        setGameplaySoundsEnabled: (gameplaySoundsEnabled) => {
          set({ gameplaySoundsEnabled });
          syncAudio({ gameplaySoundsEnabled });
        },
        setGameplaySoundsVolume: (gameplaySoundsVolume) => {
          const value = Math.max(0, Math.min(1, gameplaySoundsVolume));
          set({ gameplaySoundsVolume: value });
          syncAudio({ gameplaySoundsVolume: value });
        },
        setUiSoundsEnabled: (uiSoundsEnabled) => {
          set({ uiSoundsEnabled });
          syncAudio({ uiSoundsEnabled });
        },
        setUiSoundsVolume: (uiSoundsVolume) => {
          const value = Math.max(0, Math.min(1, uiSoundsVolume));
          set({ uiSoundsVolume: value });
          syncAudio({ uiSoundsVolume: value });
        },
        setVoiceEnabled: (voiceEnabled) => set({ voiceEnabled }),
        setVoiceVolume: (voiceVolume) => set({ voiceVolume: Math.max(0, Math.min(1, voiceVolume)) }),
        setHapticsEnabled: (hapticsEnabled) => {
          set({ hapticsEnabled });
          syncAudio({ hapticsEnabled });
        },
        setCardStyle: (cardStyle) => {
          set({ cardStyle });
          playSound("click", get().muted);
        },
        setTableTheme: (tableTheme) => {
          set({ tableTheme });
          playSound("click", get().muted);
        },
        setTableLayout: (tableLayout) => {
          set({ tableLayout });
          playSound("click", get().muted);
        },
        setWeatherTheme: (weatherTheme) => {
          set({ weatherTheme });
          playSound("click", get().muted);
        },
        captureMatchResult: (lastMatchResult, matchRematchContext) => {
          const isNewResult = get().lastMatchResult?.publicMatchId !== lastMatchResult.publicMatchId;
          set({
            lastMatchResult,
            matchRematchContext,
            matchResultOpen: false,
            matchResultPending: isNewResult
          });
        },
        openMatchResult: () => {
          if (get().lastMatchResult) set({ matchResultOpen: true, matchResultPending: false });
        },
        closeMatchResult: () => set({ matchResultOpen: false, matchResultPending: false }),
        rematchLastGame: () => {
          const rematch = get().matchRematchContext;
          if (!rematch) {
            set({ matchResultOpen: false });
            return;
          }
          if (rematch.continueTournamentStage && get().roomCode && get().state) {
            set({ matchResultOpen: false });
            get().nextRound();
            return;
          }
          const roomCode = get().roomCode;
          if (!roomCode || get().state?.status !== "game_over") {
            set({
              matchResultOpen: false,
              error: "That table has already closed. Return to the lobby to start another match."
            });
            return;
          }
          ensureSocket().emit("game:rematch", { roomCode }, (response) => handleBasic(response));
        },
        hydrateTheme: () => {
          applyThemeToDocument(get().theme);
          syncAudio();
        },
        createRoom: (settings, visibility = "private") => {
          const launchGeneration = beginMatchLaunch("create");
          ensureSocket().emit(
            "createRoom",
            {
              ...profilePayload(),
              settings,
              visibility
            },
            (response) => handleJoinResponse(response, { launchGeneration })
          );
        },
        joinRoom: (roomCode, asSpectator = false) => {
          const launchGeneration = beginMatchLaunch("join");
          ensureSocket().emit(
            "joinRoom",
            {
              ...profilePayload(),
              roomCode,
              asSpectator
            },
            (response) => handleJoinResponse(response, { launchGeneration })
          );
        },
        quickPlay: (difficulty = "normal", settings) => {
          primeInteractiveAudio();
          onlineController().start(profilePayload());
        },
        playWithBots: (difficulty, botCount, settings) => {
          const launchGeneration = beginMatchLaunch("bots");
          ensureSocket().emit(
            "room:playWithBots",
            {
              ...profilePayload(),
              difficulty,
              botCount,
              settings
            },
            (response) => handleJoinResponse(response, { launchGeneration })
          );
        },
        startTournament: (nationCode, difficulty, options) => {
          const launchGeneration = beginMatchLaunch("tournament");
          ensureSocket().emit(
            "room:startTournament",
            {
              ...profilePayload(),
              nationCode,
              difficulty,
              ...options
            },
            (response) => handleJoinResponse(response, { launchGeneration })
          );
        },
        addBot: (difficulty) => {
          const roomCode = get().roomCode;
          if (!roomCode) return;
          ensureSocket().emit("room:addBot", { roomCode, difficulty }, (response) =>
            handleBasic(response)
          );
        },
        setReady: (ready) => {
          const roomCode = get().roomCode;
          if (!roomCode) return;
          ensureSocket().emit("playerReady", { roomCode, ready }, (response) =>
            handleBasic(response)
          );
        },
        startGame: () => emitRoomAction("startGame", "deal"),
        nextRound: () => emitRoomAction("game:nextRound", "deal"),
        playCards: (cardIds, declaredSuit) => {
          const roomCode = get().roomCode;
          if (!roomCode || cardIds.length === 0) return;
          primeInteractiveAudio();
          ensureSocket().emit(
            "playCard",
            {
              roomCode,
              cardId: cardIds[0]!,
              declaredSuit,
              turnId: get().state?.turnId
            },
            (response) => handleBasic(response, "none")
          );
        },
        takeNextPlayerCards: () => {
          const roomCode = get().roomCode;
          if (!roomCode) return;
          ensureSocket().emit(
            "game:takeNextPlayerCards",
            { roomCode, turnId: get().state?.turnId },
            (response) => handleBasic(response, "draw")
          );
        },
        drawCard: () => {
          const roomCode = get().roomCode;
          if (!roomCode) return;
          ensureSocket().emit(
            "game:move",
            {
              roomCode,
              turnId: get().state?.turnId,
              move: {
                type: "draw"
              }
            },
            (response) => handleBasic(response, "draw")
          );
        },
        sendChat: (body) => {
          const roomCode = get().roomCode;
          if (!roomCode) return;
          ensureSocket().emit("chat:send", { roomCode, body }, (response) =>
            handleBasic(response)
          );
        },
        sendReaction: (emoji) => {
          const roomCode = get().roomCode;
          if (!roomCode) return;
          ensureSocket().emit("reaction:send", { roomCode, emoji }, (response) =>
            handleBasic(response)
          );
        },
        updateRoomSettings: (settings) => {
          const roomCode = get().roomCode;
          if (!roomCode) return;
          ensureSocket().emit("settings:update", { roomCode, settings }, (response) =>
            handleBasic(response)
          );
        },
        quitGame: (replaceWithBot = false) => {
          const roomCode = get().roomCode;
          if (!roomCode) return;
          ensureSocket().emit("leaveRoom", { roomCode, replaceWithBot }, (response: QuitRoomResponse) => {
            if (!response.ok) {
              set({ error: response.error ?? "Could not quit the game." });
              return;
            }

            playSound("click", get().muted);
            if (replaceWithBot && response.stayedAsSpectator && response.state && response.roomCode && response.playerId) {
              set({
                screen: "room",
                roomCode: response.roomCode,
                playerId: response.playerId,
                sessionId: response.sessionId ?? get().sessionId,
                state: response.state,
                error: undefined
              });
              return;
            }

            set({
              screen: "home",
              roomCode: undefined,
              playerId: undefined,
              state: undefined,
              error: undefined
            });
          });
        },
        reclaimSeat: () => {
          const roomCode = get().roomCode;
          if (!roomCode) return;
          ensureSocket().emit("room:reclaimSeat", { roomCode }, (response) => {
            if (!response.ok || !response.state || !response.roomCode || !response.playerId) {
              set({ error: response.error ?? "Could not rejoin your seat." });
              return;
            }

            playSound("click", get().muted);
            set({
              screen: "room",
              roomCode: response.roomCode,
              playerId: response.playerId,
              sessionId: response.sessionId ?? get().sessionId,
              state: response.state,
              error: undefined
            });
          });
        },
        rejoinActiveGame: () => {
          if (get().accountType !== "registered" || !get().authToken) return;
          const launchGeneration = beginMatchLaunch("rejoin");
          ensureSocket().emit("player:rejoinActive", profilePayload(), (response) => {
            handleJoinResponse(response, { launchGeneration });
          });
        },
        takeControl: () => {
          const roomCode = get().roomCode;
          if (!roomCode) return;
          ensureSocket().emit(
            "player:takeControl",
            { roomCode, turnId: get().state?.turnId },
            (response) => handleBasic(response)
          );
        },
        setAutoPlay: (enabled) => {
          const roomCode = get().roomCode;
          if (!roomCode) return;
          ensureSocket().emit(
            "player:setAutoPlay",
            { roomCode, turnId: get().state?.turnId, enabled },
            (response) => handleBasic(response)
          );
        },
        leaveRoom: () => {
          matchLaunchGeneration += 1;
          stopBackgroundMusic();
          socket?.disconnect();
          set({
            screen: "home",
            roomCode: undefined,
            playerId: undefined,
            state: undefined,
            lastThullaEvent: undefined,
            matchLaunch: undefined,
            error: undefined
          });
        },
        clearError: () => set({ error: undefined }),
        enterRoomFromSocial: (response) => handleJoinResponse(response)
      };
    },
    {
      name: "getaway-cards-session",
      storage: createJSONStorage(() => localStorage),
      version: 2,
      migrate: (persistedState, version) => {
        const state = persistedState as Partial<GameStore>;
        if (version >= 2) return state;

        return {
          ...state,
          theme: state.theme ?? "dark",
          cardStyle: state.cardStyle ?? "classic",
          tableTheme: state.tableTheme ?? "casino",
          tableLayout: state.tableLayout ?? "compact",
          masterVolume: DEFAULT_PLAYER_AUDIO_PREFERENCES.masterVolume,
          musicVolume: DEFAULT_PLAYER_AUDIO_PREFERENCES.musicVolume,
          gameplaySoundsEnabled: DEFAULT_PLAYER_AUDIO_PREFERENCES.gameplaySoundsEnabled,
          gameplaySoundsVolume: DEFAULT_PLAYER_AUDIO_PREFERENCES.gameplaySoundsVolume,
          uiSoundsEnabled: DEFAULT_PLAYER_AUDIO_PREFERENCES.uiSoundsEnabled,
          uiSoundsVolume: DEFAULT_PLAYER_AUDIO_PREFERENCES.uiSoundsVolume,
          voiceEnabled: DEFAULT_PLAYER_AUDIO_PREFERENCES.voiceEnabled,
          voiceVolume: DEFAULT_PLAYER_AUDIO_PREFERENCES.voiceVolume,
          hapticsEnabled: DEFAULT_PLAYER_AUDIO_PREFERENCES.vibrationEnabled,
          matchResultOpen: false,
          matchResultPending: false
        };
      },
      partialize: (state) => ({
        username: state.username,
        avatar: state.avatar,
        accountType: state.accountType,
        identityId: state.identityId,
        sessionId: state.sessionId,
        roomCode: state.roomCode,
        theme: state.theme,
        muted: state.muted,
        masterVolume: state.masterVolume,
        musicEnabled: state.musicEnabled,
        musicVolume: state.musicVolume,
        gameplaySoundsEnabled: state.gameplaySoundsEnabled,
        gameplaySoundsVolume: state.gameplaySoundsVolume,
        uiSoundsEnabled: state.uiSoundsEnabled,
        uiSoundsVolume: state.uiSoundsVolume,
        voiceEnabled: state.voiceEnabled,
        voiceVolume: state.voiceVolume,
        hapticsEnabled: state.hapticsEnabled,
        cardStyle: state.cardStyle,
        tableTheme: state.tableTheme,
        tableLayout: state.tableLayout,
        weatherTheme: state.weatherTheme,
        lastMatchResult: state.lastMatchResult,
        matchRematchContext: state.matchRematchContext
      }),
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...(persistedState as Partial<GameStore>),
        matchResultOpen: false,
        matchResultPending: false
      })
    }
  )
);

export type { ChatMessage, ReactionMessage };
