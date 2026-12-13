import type { GameSettings } from "@getaway-cards/shared";

export const DEFAULT_SETTINGS: GameSettings = {
  maxPlayers: 4,
  handSize: 13,
  targetScore: 1,
  turnSeconds: 20,
  allowSpectators: true,
  voiceEnabled: true,
  funMode: "classic"
};
