import type { PublicGameState } from "@getaway-cards/shared";
import type { TablePhase } from "./tableMotion";

// Presentation readiness: the active seat may already point at the next player
// while the table is still dealing, reviewing or clearing the previous trick.
export function isLocalHumanTurn(state: PublicGameState | null, phase?: TablePhase, now = Date.now()): boolean {
  if (!state || state.status !== "playing" || phase) return false;
  const player = state.players.find(candidate => candidate.isYou);
  return Boolean(player && player.id === state.activePlayerId && player.handCount > 0
    && player.connected && (player.connectionState === "online" || player.connectionState === "afk")
    && player.controlState === "human" && !player.autoPlayEnabled && !player.isBot
    && !state.escapeOrder.includes(player.id)
    && (state.turnStartedAt ?? 0) <= now
    && (state.turnDeadline === undefined || state.turnDeadline > now));
}
