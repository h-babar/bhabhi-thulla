import type { PublicGameState } from "@getaway-cards/shared";

type TrickState = Pick<PublicGameState, "trick" | "lastTrick">;

export function hasNewCardPlay(before: TrickState, after: TrickState): boolean {
  if (after.trick.length > before.trick.length) return true;
  // The final play resolves the trick in the same state update, emptying `trick`.
  return Boolean(after.lastTrick
    && after.lastTrick.id !== before.lastTrick?.id
    && after.lastTrick.plays.length > before.trick.length);
}
