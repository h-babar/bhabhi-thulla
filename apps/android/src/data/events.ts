import type { BotDifficulty } from "@getaway-cards/shared";

export const MIN_EVENT_PLAYERS = 4;

export interface EventStage {
  name: string;
  players: number;
  difficulty: BotDifficulty;
  turnSeconds: number;
  goal: "escape" | "first";
}

export interface NativeEvent {
  id: string;
  kind: "daily" | "circuit";
  name: string;
  tagline: string;
  description: string;
  icon: string;
  tone: "emerald" | "ruby" | "gold";
  rewardStars: number;
  prerequisiteId?: string;
  stages: EventStage[];
}

export const eventCircuits: NativeEvent[] = [
  {
    id: "rookie-road", kind: "circuit", name: "Rookie Road", tagline: "Find your rhythm.",
    description: "Two bot tables to build your confidence. Escape each hand by emptying your cards before the Bhabhi.",
    icon: "cards-playing-outline", tone: "emerald", rewardStars: 3,
    stages: [
      { name: "First Steps", players: 4, difficulty: "easy", turnSeconds: 30, goal: "escape" },
      { name: "The Full Table", players: 4, difficulty: "normal", turnSeconds: 20, goal: "escape" }
    ]
  },
  {
    id: "quickfire-cup", kind: "circuit", name: "Quickfire Cup", tagline: "Trust your first instinct.",
    description: "Three stages with ten-second turns. Escape every table to complete the cup. Your first completion earns five Club Stars.",
    icon: "lightning-bolt-outline", tone: "ruby", rewardStars: 5, prerequisiteId: "rookie-road",
    stages: [
      { name: "Quick Start", players: 4, difficulty: "normal", turnSeconds: 10, goal: "escape" },
      { name: "Under Pressure", players: 5, difficulty: "normal", turnSeconds: 10, goal: "escape" },
      { name: "Final Sprint", players: 6, difficulty: "hard", turnSeconds: 10, goal: "escape" }
    ]
  },
  {
    id: "royal-gauntlet", kind: "circuit", name: "Royal Gauntlet", tagline: "Earn your place at the top.",
    description: "Four demanding bot tables. Escape the first three, then finish first out at the six-player final. The final has ten-second turns.",
    icon: "crown-outline", tone: "gold", rewardStars: 8, prerequisiteId: "quickfire-cup",
    stages: [
      { name: "The Challenger", players: 4, difficulty: "hard", turnSeconds: 20, goal: "escape" },
      { name: "Five at the Table", players: 5, difficulty: "hard", turnSeconds: 20, goal: "escape" },
      { name: "The Royal Six", players: 6, difficulty: "hard", turnSeconds: 20, goal: "escape" },
      { name: "The Crown", players: 6, difficulty: "hard", turnSeconds: 10, goal: "first" }
    ]
  }
];

const dailyChallenges: Array<Pick<NativeEvent, "name" | "tagline" | "description" | "icon" | "tone"> & { stage: EventStage }> = [
  {
    name: "Daily Warmup", tagline: "A little practice, every day.",
    description: "A relaxed four-player bot hand. Empty your cards to complete today's challenge.",
    icon: "cards-outline", tone: "emerald",
    stage: { name: "Daily Warmup", players: 4, difficulty: "easy", turnSeconds: 30, goal: "escape" }
  },
  {
    name: "Daily Table", tagline: "Read the table. Find your exit.",
    description: "Take on three tactical bots. Escape the hand to complete today's challenge.",
    icon: "calendar-check-outline", tone: "emerald",
    stage: { name: "Daily Table", players: 4, difficulty: "normal", turnSeconds: 20, goal: "escape" }
  },
  {
    name: "Daily Dash", tagline: "Ten seconds. One good decision.",
    description: "A four-player bot hand with ten-second turns. Escape to complete today's challenge.",
    icon: "timer-outline", tone: "ruby",
    stage: { name: "Daily Dash", players: 4, difficulty: "normal", turnSeconds: 10, goal: "escape" }
  },
  {
    name: "Daily Crown", tagline: "Today's challenge: first out.",
    description: "A four-player table against hard bots. Finish first out to complete today's challenge.",
    icon: "crown-outline", tone: "gold",
    stage: { name: "Daily Crown", players: 4, difficulty: "hard", turnSeconds: 20, goal: "first" }
  }
];

export function getDailyEvent(now = Date.now()): NativeEvent {
  if (!Number.isFinite(now)) throw new Error("The event date is invalid.");
  const day = Math.floor(now / 86_400_000);
  const challenge = dailyChallenges[((day % dailyChallenges.length) + dailyChallenges.length) % dailyChallenges.length]!;
  return {
    id: "daily", kind: "daily", name: challenge.name, tagline: challenge.tagline,
    description: challenge.description, icon: challenge.icon, tone: challenge.tone, rewardStars: 2,
    stages: [{ ...challenge.stage }]
  };
}

export function getEventById(id?: string, now = Date.now()): NativeEvent | undefined {
  return id === "daily" ? getDailyEvent(now) : eventCircuits.find(event => event.id === id);
}
