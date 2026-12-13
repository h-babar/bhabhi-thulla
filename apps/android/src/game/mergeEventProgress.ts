import { eventCircuits } from "../data/events.ts";
import type { EventOutcome, EventProgress, EventRecord, EventRun } from "./eventProgress.ts";

function earliest(left?: number, right?: number): number | undefined {
  if (left === undefined) return right;
  if (right === undefined) return left;
  return Math.min(left, right);
}
function claimed(progress: Pick<EventProgress, "records" | "dailyClaims">, run: EventRun): boolean {
  return run.event.kind === "daily"
    ? Boolean(run.dailyKey && progress.dailyClaims.includes(run.dailyKey))
    : progress.records[run.eventId]?.rewardClaimedAt !== undefined;
}
function protectedRun(progress: EventProgress, ledger: Pick<EventProgress, "records" | "dailyClaims">): EventRun | undefined {
  const run = progress.run;
  return run && (["ready", "playing", "stage_complete"].includes(run.status)
    || (run.status === "won" && !run.rewardClaimed && !claimed(ledger, run))) ? run : undefined;
}
function latestRun(destination?: EventRun, source?: EventRun): EventRun | undefined {
  if (!destination) return source;
  if (!source) return destination;
  return source.startedAt > destination.startedAt ? source : destination;
}

/** Merge a converted guest's local Events progress without replaying its claims. */
export function mergeEventProgress(destination: EventProgress, source: EventProgress): EventProgress {
  const records: Record<string, EventRecord> = {};
  for (const id of new Set([...Object.keys(destination.records), ...Object.keys(source.records)])) {
    const left = destination.records[id];
    const right = source.records[id];
    records[id] = {
      completedAt: earliest(left?.completedAt, right?.completedAt),
      rewardClaimedAt: earliest(left?.rewardClaimedAt, right?.rewardClaimedAt),
      bestStage: Math.max(left?.bestStage ?? 0, right?.bestStage ?? 0),
      bestFirstOut: Math.max(left?.bestFirstOut ?? 0, right?.bestFirstOut ?? 0),
      attempts: Math.max(left?.attempts ?? 0, right?.attempts ?? 0)
    };
  }
  const dailyClaims = [...new Set([...destination.dailyClaims, ...source.dailyClaims])].sort();
  const processedMatches = [...new Set([...destination.processedMatches, ...source.processedMatches])].sort();
  const ledgerStars = dailyClaims.length * 2 + eventCircuits.reduce((total, event) =>
    total + (records[event.id]?.rewardClaimedAt !== undefined ? event.rewardStars : 0), 0);
  const ledger = { records, dailyClaims };
  const pickedRun = protectedRun(destination, ledger) ?? protectedRun(source, ledger) ?? latestRun(destination.run, source.run);
  const run = pickedRun ? {
    ...pickedRun,
    event: { ...pickedRun.event, stages: pickedRun.event.stages.map(stage => ({ ...stage })) },
    rewardClaimed: pickedRun.status === "won" ? Boolean(pickedRun.rewardClaimed || claimed({ records, dailyClaims }, pickedRun)) : pickedRun.rewardClaimed
  } : undefined;
  const matchingOutcomes = [destination.lastOutcome, source.lastOutcome]
    .filter((outcome): outcome is EventOutcome => Boolean(outcome && run && outcome.runId === run.id));
  const outcome = matchingOutcomes.sort((left, right) => right.completedAt - left.completedAt)[0];
  return {
    stars: Math.max(destination.stars, source.stars, ledgerStars), records, dailyClaims, processedMatches,
    run, lastOutcome: outcome ? { ...outcome } : undefined
  };
}
