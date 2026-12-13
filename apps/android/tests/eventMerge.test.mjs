import assert from "node:assert/strict";
import test from "node:test";
import { mergeEventProgress } from "../src/game/mergeEventProgress.ts";
import { advanceEventStage, bindEventMatch, claimEventReward, createEventProgress, settleEventMatch, startEventRun } from "../src/game/eventProgress.ts";

const now = Date.UTC(2026, 11, 1, 12);
function table(progress) {
  const players = Array.from({ length: progress.run.event.stages[progress.run.stageIndex].players }, (_, i) => ({ id: i ? `bot-${i}` : "me", isYou: !i, isBot: Boolean(i), handCount: i === progress.run.event.stages[progress.run.stageIndex].players - 1 ? 10 : 0 }));
  return { matchId: progress.run.matchId, status: "game_over", players, bhabhiId: players.at(-1).id, escapeOrder: players.slice(0, -1).map(player => player.id) };
}
function wonRookie(id) {
  let progress = startEventRun(createEventProgress(), "rookie-road", id, now);
  for (let stage = 0; stage < 2; stage++) {
    progress = bindEventMatch(progress, `${id}-${stage}`);
    progress = settleEventMatch(progress, table(progress), now + stage + 1);
    if (stage === 0) progress = advanceEventStage(progress);
  }
  return progress;
}
function record(overrides = {}) { return { bestStage: 1, bestFirstOut: 1, attempts: 1, ...overrides }; }
function freeze(value) { if (value && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }

test("guest claims, completed circuits and stars transfer to an empty profile", () => {
  const guest = claimEventReward(wonRookie("guest"), now + 10);
  guest.dailyClaims = ["2026-11-29", "2026-11-30"];
  guest.stars += 4;
  const merged = mergeEventProgress(createEventProgress(), guest);
  assert.equal(merged.stars, 7);
  assert.equal(merged.records["rookie-road"].completedAt, guest.records["rookie-road"].completedAt);
  assert.equal(merged.records["rookie-road"].rewardClaimedAt, now + 10);
  assert.deepEqual(merged.dailyClaims, guest.dailyClaims);
  assert.equal(merged.run.rewardClaimed, true);
  assert.deepEqual(merged.lastOutcome, guest.lastOutcome);
});

test("overlapping daily and circuit claims are paid once across identities", () => {
  const destination = { ...createEventProgress(), stars: 7, dailyClaims: ["2026-11-29"], records: { "quickfire-cup": record({ completedAt: 30, rewardClaimedAt: 40 }) } };
  const source = { ...createEventProgress(), stars: 7, dailyClaims: ["2026-11-29", "2026-11-30"], records: { "rookie-road": record({ completedAt: 10, rewardClaimedAt: 20 }) } };
  const merged = mergeEventProgress(destination, source);
  assert.equal(merged.stars, 12);
  assert.deepEqual(merged.dailyClaims, ["2026-11-29", "2026-11-30"]);
  assert.equal(mergeEventProgress(merged, source).stars, 12);
});

test("repeated merge preserves inputs, maxima and earliest dates without adding attempts", () => {
  const destination = freeze({ ...createEventProgress(), stars: 50, records: { "rookie-road": record({ completedAt: 20, rewardClaimedAt: 30, attempts: 4, bestStage: 1 }) }, processedMatches: ["a"] });
  const source = freeze({ ...createEventProgress(), stars: 3, records: { "rookie-road": record({ completedAt: 10, rewardClaimedAt: 0, attempts: 2, bestStage: 2, bestFirstOut: 2 }) }, processedMatches: ["a", "b"] });
  const beforeDestination = structuredClone(destination);
  const beforeSource = structuredClone(source);
  const merged = mergeEventProgress(destination, source);
  assert.equal(merged.stars, 50);
  assert.deepEqual(merged.records["rookie-road"], { completedAt: 10, rewardClaimedAt: 0, bestStage: 2, bestFirstOut: 2, attempts: 4 });
  assert.deepEqual(merged.processedMatches, ["a", "b"]);
  assert.deepEqual(mergeEventProgress(merged, source), merged);
  assert.deepEqual(destination, beforeDestination);
  assert.deepEqual(source, beforeSource);
});

test("an existing profile active run takes priority over a guest run or reward", () => {
  const destination = bindEventMatch(startEventRun(createEventProgress(), "rookie-road", "profile-active", now), "profile-match");
  const source = wonRookie("guest-win");
  const merged = mergeEventProgress(destination, source);
  assert.equal(merged.run.id, "profile-active");
  assert.equal(merged.run.status, "playing");
  assert.equal(merged.run.matchId, "profile-match");
  assert.equal(merged.lastOutcome, undefined);
  assert.notEqual(merged.run.event, destination.run.event);
});

test("an empty profile retains a guest's pending stage and matching last outcome", () => {
  let source = startEventRun(createEventProgress(), "rookie-road", "guest-partial", now);
  source = bindEventMatch(source, "guest-first-stage");
  source = settleEventMatch(source, table(source), now + 1);
  const merged = mergeEventProgress(createEventProgress(), source);
  assert.equal(merged.run.status, "stage_complete");
  assert.equal(merged.run.id, source.run.id);
  assert.deepEqual(merged.lastOutcome, source.lastOutcome);
  assert.equal(merged.records["rookie-road"].bestStage, 1);
  assert.deepEqual(mergeEventProgress(merged, source), merged);
});

test("a pending reward survives conversion and remains claimable exactly once", () => {
  const source = wonRookie("guest-unclaimed");
  const merged = mergeEventProgress(createEventProgress(), source);
  assert.equal(merged.run.status, "won");
  assert.equal(merged.run.rewardClaimed, false);
  const claimed = claimEventReward(merged, now + 99);
  assert.equal(claimed.stars, 3);
  const remerged = mergeEventProgress(claimed, source);
  assert.equal(remerged.stars, 3);
  assert.equal(remerged.run.rewardClaimed, true);
  assert.equal(claimEventReward(remerged, now + 100).stars, 3);
});

test("without pending runs the newest run and only its matching outcome are retained", () => {
  const destination = claimEventReward(wonRookie("old"), now + 10);
  const source = claimEventReward(wonRookie("new"), now + 20);
  source.run.startedAt += 100;
  const merged = mergeEventProgress(destination, source);
  assert.equal(merged.run.id, "new");
  assert.equal(merged.lastOutcome.runId, "new");
  assert.equal(merged.stars, 3);
});

test("a reward already claimed by the other identity does not displace its active run or change on remerge", () => {
  const destination = wonRookie("profile-pending-duplicate");
  const guestClaimed = claimEventReward(wonRookie("guest-claimed"), now + 20);
  const source = startEventRun(guestClaimed, "rookie-road", "guest-current", now + 30);
  const merged = mergeEventProgress(destination, source);
  assert.equal(merged.run.id, "guest-current");
  assert.equal(merged.stars, 3);
  assert.deepEqual(mergeEventProgress(merged, source), merged);
});
