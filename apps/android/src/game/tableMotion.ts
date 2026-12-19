import { TRICK_REVIEW_MS, TRICK_REVEAL_MS, type PublicGameState } from "@getaway-cards/shared";

export const TABLE_CLEAR_HOLD_MS = TRICK_REVIEW_MS;
export const TABLE_CLEAR_STAGGER_MS = 34;
export const TABLE_CLEAR_SWEEP_MS = 1_420;

export type TablePhase = "dealing" | "reviewing" | "clearing" | "celebrating";

export function getTablePhase(state: PublicGameState, now: number): TablePhase | undefined {
  if ((state.dealEndsAt ?? 0) > now) return "dealing";
  if (state.lastTrick) {
    const age = now - state.lastTrick.resolvedAt;
    if (age < TRICK_REVIEW_MS) return "reviewing";
    if (age < TRICK_REVEAL_MS) return "clearing";
  }
  if ((state.winCelebration?.endsAt ?? 0) > now) return "celebrating";
  return undefined;
}

// Use the opening part of the shared deal window to mount the board, hand
// and audio. A late join picks up the current flight without delaying a turn.
export const DEAL_RUN_MS = 2_000;
export function dealTiming(endsAt: number, now: number) {
  const remaining = Math.max(0, endsAt - now);
  return {
    prepare: Math.max(0, remaining - DEAL_RUN_MS),
    elapsed: Math.max(0, DEAL_RUN_MS - remaining),
    duration: Math.min(DEAL_RUN_MS, remaining)
  };
}

export function seatFlight(elapsed: number, seat: number, seats: number, passes: number) {
  "worklet";
  const period = DEAL_RUN_MS / passes;
  const flight = Math.min(410, period * 0.85);
  const offset = elapsed - seat * (period - flight) / seats;
  if (offset < 0 || offset >= passes * period) return 0;
  const t = Math.min(1, (offset % period) / flight);
  return 1 - (1 - t) ** 2;
}

// Reuse a fixed set of native views. The last card lands at the shared deadline.
export function dealFrame(elapsed:number,lane:number,lanes:number,total:number){
  "worklet";
  const duration=lanes===6?194:260;
  const interval=(DEAL_RUN_MS-duration)/(total-1);
  const index=lane+lanes*Math.max(0,Math.floor((elapsed/interval-lane)/lanes));
  const t=Math.min(1,Math.max(0,(elapsed-index*interval)/duration));
  return {index,progress:index>=total?1:t*(1.36-.36*t)};
}
