import type { PublicGameState } from "@getaway-cards/shared";
import { getEventById, MIN_EVENT_PLAYERS, type NativeEvent } from "../data/events.ts";

export interface EventRecord {
  completedAt?: number;
  rewardClaimedAt?: number;
  bestStage: number;
  bestFirstOut: number;
  attempts: number;
}

export interface EventRun {
  id: string;
  eventId: string;
  event: NativeEvent;
  dailyKey?: string;
  stageIndex: number;
  status: "ready" | "playing" | "stage_complete" | "won" | "lost" | "abandoned";
  startedAt: number;
  matchId?: string;
  firstOutCount: number;
  rewardClaimed?: boolean;
}

export interface EventOutcome {
  runId: string;
  eventId: string;
  stageIndex: number;
  matchId: string;
  qualified: boolean;
  firstOut: boolean;
  position: number;
  totalPlayers: number;
  completedAt: number;
}

export interface EventProgress {
  stars: number;
  records: Record<string, EventRecord>;
  dailyClaims: string[];
  run?: EventRun;
  lastOutcome?: EventOutcome;
  processedMatches: string[];
}

export function createEventProgress(): EventProgress {
  return { stars: 0, records: {}, dailyClaims: [], processedMatches: [] };
}

/** Upgrade old event snapshots without changing a table that is already dealt.
 * Daily snapshots use their original date, preserving the challenge and claim day.
 * An interrupted playing stage is upgraded when recovery returns it to ready.
 */
export function upgradeLegacyEventProgress(progress: EventProgress): EventProgress {
  const run = progress.run;
  if (!run || !run.event.stages.some(stage => stage.players < MIN_EVENT_PLAYERS)) return progress;
  const current = getEventById(run.eventId, run.startedAt);
  const stages = run.event.stages.map((stage, index) => {
    if (run.status === "playing" && run.matchId && index === run.stageIndex) return stage;
    const updated = current?.stages[index] ?? { ...stage, players: Math.max(MIN_EVENT_PLAYERS, stage.players) };
    return stage.name === updated.name && stage.players === updated.players && stage.difficulty === updated.difficulty
      && stage.turnSeconds === updated.turnSeconds && stage.goal === updated.goal ? stage : { ...updated };
  });
  const event = { ...run.event, ...current, rewardStars: run.event.rewardStars, stages };
  if (stages.every((stage, index) => stage === run.event.stages[index]) && event.name === run.event.name
    && event.tagline === run.event.tagline && event.description === run.event.description) return progress;
  return { ...progress, run: { ...run, event } };
}

/** Preserve a matching live table; replay only a table that no longer exists. */
export function recoverInterruptedEventRun(progress: EventProgress, activeMatchId?: string): EventProgress {
  const run = progress.run;
  const recovered = run?.status === "playing" && (!run.matchId || run.matchId !== activeMatchId)
    ? { ...progress, run: { ...run, status: "ready" as const, matchId: undefined } }
    : progress;
  return upgradeLegacyEventProgress(recovered);
}

export function utcDayKey(now = Date.now()): string {
  const date = new Date(now);
  if (!Number.isFinite(date.getTime())) throw new Error("The event date is invalid.");
  return date.toISOString().slice(0, 10);
}

export function isEventUnlocked(progress: EventProgress, event: NativeEvent): boolean {
  return !event.prerequisiteId || progress.records[event.prerequisiteId]?.completedAt !== undefined;
}

const emptyRecord = (): EventRecord => ({ bestStage: 0, bestFirstOut: 0, attempts: 0 });
const unfinished = (run: EventRun) => run.status === "ready" || run.status === "playing" || run.status === "stage_complete";
const hasClaimedReward = (progress: EventProgress, run: EventRun) => run.event.kind === "daily"
  ? Boolean(run.dailyKey && progress.dailyClaims.includes(run.dailyKey))
  : progress.records[run.eventId]?.rewardClaimedAt !== undefined;

export function startEventRun(progress: EventProgress, eventId: string, runId: string, now = Date.now()): EventProgress {
  const event = getEventById(eventId, now);
  if (!event) throw new Error("This event is unavailable.");
  if (!runId.trim()) throw new Error("The event attempt needs an identifier.");
  if (!isEventUnlocked(progress, event)) throw new Error("Complete the previous circuit to unlock this event.");
  if (progress.run && unfinished(progress.run)) throw new Error("Finish or leave your current event before starting another.");
  if (progress.run?.status === "won" && !hasClaimedReward(progress, progress.run)) throw new Error("Claim your completed event reward before starting another event.");
  const record = progress.records[eventId] ?? emptyRecord();
  return {
    ...progress,
    records: { ...progress.records, [eventId]: { ...record, attempts: record.attempts + 1 } },
    run: {
      id: runId, eventId, event: { ...event, stages: event.stages.map(stage => ({ ...stage })) },
      dailyKey: event.kind === "daily" ? utcDayKey(now) : undefined,
      stageIndex: 0, status: "ready", startedAt: now, firstOutCount: 0
    },
    lastOutcome: undefined
  };
}

export function bindEventMatch(progress: EventProgress, matchId: string): EventProgress {
  progress = upgradeLegacyEventProgress(progress);
  const run = progress.run;
  if (!run) throw new Error("Start an event before entering its table.");
  if (run.status === "playing" && run.matchId === matchId) return progress;
  if (run.status !== "ready") throw new Error("This event is not ready for a new table.");
  if (!matchId.trim()) throw new Error("The event table needs a match identifier.");
  const alreadySettled = progress.processedMatches.some(key => {
    try { return (JSON.parse(key) as [string, number, string])[2] === matchId; } catch { return false; }
  });
  if (alreadySettled) throw new Error("This completed table cannot be reused for another event stage.");
  return { ...progress, run: { ...run, status: "playing", matchId } };
}

export function settleEventMatch(progress: EventProgress, state: PublicGameState, now = Date.now()): EventProgress {
  const run = progress.run;
  if (!run || run.status !== "playing" || !run.matchId || run.matchId !== state.matchId || state.status !== "game_over") return progress;
  const stage = run.event.stages[run.stageIndex];
  const player = state.players.find(candidate => candidate.isYou && !candidate.isBot);
  if (!stage || !player || state.players.length !== stage.players) return progress;
  const key = JSON.stringify([run.id, run.stageIndex, state.matchId]);
  if (progress.processedMatches.includes(key)) return progress;
  const escapeIndex = state.escapeOrder.indexOf(player.id);
  const escaped = escapeIndex >= 0 && player.id !== state.bhabhiId;
  const firstOut = escaped && escapeIndex === 0;
  const qualified = stage.goal === "first" ? firstOut : escaped;
  const won = qualified && run.stageIndex === run.event.stages.length - 1;
  const firstOutCount = run.firstOutCount + (firstOut ? 1 : 0);
  const record = progress.records[run.eventId] ?? emptyRecord();
  return upgradeLegacyEventProgress({
    ...progress,
    records: {
      ...progress.records,
      [run.eventId]: {
        ...record,
        bestStage: Math.max(record.bestStage, run.stageIndex + (qualified ? 1 : 0)),
        bestFirstOut: Math.max(record.bestFirstOut, firstOutCount),
        completedAt: won ? record.completedAt ?? now : record.completedAt
      }
    },
    run: { ...run, status: won ? "won" : qualified ? "stage_complete" : "lost", firstOutCount, rewardClaimed: won ? hasClaimedReward(progress, run) : run.rewardClaimed },
    lastOutcome: {
      runId: run.id, eventId: run.eventId, stageIndex: run.stageIndex, matchId: state.matchId,
      qualified, firstOut, position: escaped ? escapeIndex + 1 : state.players.length,
      totalPlayers: state.players.length, completedAt: now
    },
    processedMatches: [...progress.processedMatches, key]
  });
}

export function advanceEventStage(progress: EventProgress, _now = Date.now()): EventProgress {
  const run = progress.run;
  if (!run || run.status !== "stage_complete") throw new Error("Complete this stage before moving to the next table.");
  if (!run.event.stages[run.stageIndex + 1]) throw new Error("This circuit has no remaining stages.");
  return upgradeLegacyEventProgress({ ...progress, run: { ...run, stageIndex: run.stageIndex + 1, status: "ready", matchId: undefined } });
}

export function abandonEventRun(progress: EventProgress, _now = Date.now()): EventProgress {
  const run = progress.run;
  if (!run || !unfinished(run)) return progress;
  return { ...progress, run: { ...run, status: "abandoned" } };
}

export function claimEventReward(progress: EventProgress, now = Date.now()): EventProgress {
  const run = progress.run;
  if (!run || run.status !== "won") throw new Error("Complete this event before claiming its Club Stars.");
  if (run.rewardClaimed) return progress;
  if (hasClaimedReward(progress, run)) return { ...progress, run: { ...run, rewardClaimed: true } };
  const record = progress.records[run.eventId] ?? emptyRecord();
  return {
    ...progress,
    stars: progress.stars + run.event.rewardStars,
    records: {
      ...progress.records,
      [run.eventId]: run.event.kind === "daily" ? record : { ...record, rewardClaimedAt: now }
    },
    dailyClaims: run.event.kind === "daily" && run.dailyKey ? [...progress.dailyClaims, run.dailyKey] : progress.dailyClaims,
    run: { ...run, rewardClaimed: true }
  };
}
