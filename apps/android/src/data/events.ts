import type { BotDifficulty } from "@getaway-cards/shared";
import type { MaterialCommunityIcons } from "@expo/vector-icons";

export interface NativeTournament {
  id: string;
  name: string;
  description: string;
  mode: "Classic" | "Marathon" | "Turbo";
  players: string;
  registered: number;
  capacity: number;
  reward: string;
  starts: string;
  difficulty: BotDifficulty;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  requirements: string[];
  schedule: Array<{ stage: string; time: string; status: "complete" | "live" | "upcoming" }>;
}

export const nativeTournaments: NativeTournament[] = [
  {
    id: "daily",
    name: "Daily Thulla Cup",
    description: "A fast daily national circuit. Escape each server-validated table to progress from group play to the final.",
    mode: "Classic",
    players: "38/64",
    registered: 38,
    capacity: 64,
    reward: "1,200 coins",
    starts: "Starts in 37m",
    difficulty: "hard",
    icon: "trophy-outline",
    requirements: ["Any registered or guest player", "Classic rules", "Single hand per stage"],
    schedule: [
      { stage: "Group Stage", time: "Today · 18:00", status: "live" },
      { stage: "Quarter-final", time: "Today · 18:25", status: "upcoming" },
      { stage: "Semi-final", time: "Today · 18:45", status: "upcoming" },
      { stage: "Final", time: "Today · 19:05", status: "upcoming" }
    ]
  },
  {
    id: "weekly",
    name: "Weekly Championship",
    description: "The long-form championship for patient players. Every table contributes season points to the weekly standings.",
    mode: "Marathon",
    players: "112/128",
    registered: 112,
    capacity: 128,
    reward: "5,000 coins",
    starts: "Live",
    difficulty: "hard",
    icon: "crown-outline",
    requirements: ["Level 2 or higher", "Marathon rules", "Reconnect protection enabled"],
    schedule: [
      { stage: "Qualifiers", time: "Live now", status: "live" },
      { stage: "Round of 16", time: "Friday · 20:00", status: "upcoming" },
      { stage: "Final", time: "Sunday · 20:00", status: "upcoming" }
    ]
  },
  {
    id: "weekend",
    name: "Weekend Knockout",
    description: "Ten-second turns and no second chances. A compact knockout made for decisive play.",
    mode: "Turbo",
    players: "48/64",
    registered: 48,
    capacity: 64,
    reward: "Gold chest",
    starts: "Saturday",
    difficulty: "hard",
    icon: "sword-cross",
    requirements: ["Turbo mode", "10-second turns", "No entry fee"],
    schedule: [
      { stage: "Round 1", time: "Saturday · 17:00", status: "upcoming" },
      { stage: "Knockout", time: "Saturday · 17:30", status: "upcoming" },
      { stage: "Final", time: "Saturday · 18:00", status: "upcoming" }
    ]
  },
  {
    id: "private",
    name: "Private Tournament",
    description: "A private bracket for friends. Invite players, choose the table options, and keep every match in your room.",
    mode: "Classic",
    players: "Invite only",
    registered: 1,
    capacity: 16,
    reward: "Custom",
    starts: "On demand",
    difficulty: "normal",
    icon: "account-lock-outline",
    requirements: ["Invitation or room code", "Host controls start", "Spectators optional"],
    schedule: [{ stage: "Private bracket", time: "Starts when host is ready", status: "upcoming" }]
  }
];

export function tournamentById(id?: string): NativeTournament | undefined {
  return nativeTournaments.find((event) => event.id === id);
}
