import type {
  Card,
  PublicGameState,
  PublicPlayerState,
  Rank,
  Suit
} from "@getaway-cards/shared";

const now = Date.now();

function player(
  id: string,
  username: string,
  avatar: string,
  handCount: number,
  isYou = false
): PublicPlayerState {
  return {
    id,
    username,
    avatar,
    profileImageVisibility: "everyone",
    level: isYou ? 18 : 12,
    score: 0,
    roundWins: 0,
    connected: true,
    connectionState: "online",
    controlState: "human",
    autoPlayEnabled: false,
    consecutiveTimeouts: 0,
    ready: true,
    isBot: !isYou,
    botDifficulty: isYou ? undefined : "hard",
    accountType: isYou ? "guest" : "bot",
    joinedAt: now,
    lastSeenAt: now,
    handCount,
    isYou
  };
}

const ROSTER = [
  player("you", "Hamza", "HA", 12, true),
  player("knox", "Knox Bot", "KB", 11),
  player("mara", "Mara Bot", "MB", 10),
  player("vega", "Vega Bot", "VB", 12),
  player("sol", "Sol Bot", "SB", 9),
  player("iris", "Iris Bot", "IB", 8)
];

const suits: Suit[] = ["spades", "hearts", "diamonds", "clubs"];
const ranks: Rank[] = ["4", "6", "8", "J", "A", "3", "7", "9", "Q", "K", "5", "10", "2"];

export const DEMO_HAND: Card[] = ranks.map((rank, index) => ({
  id: `demo-${index}`,
  rank,
  suit: suits[Math.floor(index / 4) % suits.length] ?? "spades"
}));

function trickCard(index: number): Card {
  const trickRanks: Rank[] = ["9", "J", "K", "6", "8", "Q"];
  return {
    id: `trick-${index}`,
    rank: trickRanks[index] ?? "7",
    suit: index % 2 === 0 ? "hearts" : "diamonds"
  };
}

export function createDemoState(playerCount = 4): PublicGameState {
  const count = Math.min(6, Math.max(2, playerCount));
  const players = [ROSTER[0]!, ...ROSTER.slice(1, count)];
  const trick = players.map((candidate, index) => ({
    playerId: candidate.id,
    username: candidate.username,
    card: trickCard(index),
    offSuit: false
  }));

  return {
    roomCode: "BT7K9Q",
    matchId: "native-landscape-preview",
    roomMode: "quick",
    hostId: "you",
    status: "playing",
    settings: {
      maxPlayers: count,
      handSize: 13,
      targetScore: 1,
      turnSeconds: 20,
      allowSpectators: true,
      voiceEnabled: true,
      funMode: "classic"
    },
    players,
    spectators: [],
    deckCount: 0,
    discardPile: [],
    trick,
    timedOutPlayerIds: [],
    leadSuit: "hearts",
    trickLeaderId: players[1]?.id,
    openingLeadRequired: false,
    escapeOrder: [],
    activePlayerId: "you",
    direction: -1,
    dealerIndex: 0,
    pendingDraw: 0,
    turnStartedAt: now,
    turnDeadline: now + 20_000,
    turnEndsAt: now + 20_000,
    turnId: "demo-turn-1",
    round: 1,
    roundSummaries: [],
    history: [],
    chatMessages: [],
    reactions: [],
    updatedAt: now
  };
}
