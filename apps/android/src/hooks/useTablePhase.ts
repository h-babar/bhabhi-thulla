import { TRICK_REVEAL_MS, type PublicGameState } from "@getaway-cards/shared";
import { useEffect, useReducer } from "react";

import { getTablePhase, TABLE_CLEAR_HOLD_MS } from "@/game/tableMotion";

export function useTablePhase(state: PublicGameState | null) {
  const [revision, refresh] = useReducer((value: number) => value + 1, 0);
  useEffect(() => {
    const now = Date.now();
    const boundaries = [
      state?.dealEndsAt,
      state?.turnStartedAt,
      state?.turnDeadline,
      state?.lastTrick && state.lastTrick.resolvedAt + TABLE_CLEAR_HOLD_MS,
      state?.lastTrick && state.lastTrick.resolvedAt + TRICK_REVEAL_MS,
      state?.winCelebration?.endsAt
    ].filter((value): value is number => typeof value === "number" && value > now);
    if (!boundaries.length) return;
    const timer = setTimeout(refresh, Math.max(1, Math.min(...boundaries) - now));
    return () => clearTimeout(timer);
  }, [revision, state?.dealEndsAt, state?.turnStartedAt, state?.turnDeadline, state?.lastTrick?.resolvedAt, state?.winCelebration?.endsAt]);
  return state ? getTablePhase(state, Date.now()) : undefined;
}
