import assert from "node:assert/strict";
import test from "node:test";
import { eventCircuits, getDailyEvent, getEventById, MIN_EVENT_PLAYERS } from "../src/data/events.ts";
import {
  abandonEventRun, advanceEventStage, bindEventMatch, claimEventReward, createEventProgress,
  isEventUnlocked, recoverInterruptedEventRun, settleEventMatch, startEventRun, upgradeLegacyEventProgress, utcDayKey
} from "../src/game/eventProgress.ts";

const now = Date.UTC(2026, 10, 30, 12);
const record = { completedAt: now - 100, rewardClaimedAt: now - 50, bestStage: 4, bestFirstOut: 2, attempts: 1 };
function completedTable(progress, { first = true, escaped = true, ...overrides } = {}) {
  const run = progress.run;
  const players = Array.from({ length: run.event.stages[run.stageIndex].players }, (_, index) => ({
    id: index ? `bot-${index}` : "me", isYou: index === 0, isBot: index !== 0, handCount: 0
  }));
  const botIds = players.slice(1).map(player => player.id);
  return {
    matchId: run.matchId, status: "game_over", players,
    bhabhiId: escaped ? botIds.at(-1) : "me",
    escapeOrder: escaped ? first ? ["me", ...botIds.slice(0, -1)] : [botIds[0], "me", ...botIds.slice(1, -1)] : botIds,
    ...overrides
  };
}
function readyRookie(id = "rookie-attempt") {
  return startEventRun(createEventProgress(), "rookie-road", id, now);
}
function winRun(progress, stamp = now + 100) {
  let next = progress;
  while (next.run.status === "ready") {
    next = bindEventMatch(next, `${next.run.id}-stage-${next.run.stageIndex}`);
    next = settleEventMatch(next, completedTable(next), stamp++);
    if (next.run.status === "stage_complete") next = advanceEventStage(next, stamp++);
  }
  return next;
}

test("the catalog contains distinct achievable bot stages and an explicit first-out final", () => {
  assert.deepEqual(eventCircuits.map(event => [event.id, event.rewardStars, event.stages.length]), [
    ["rookie-road", 3, 2], ["quickfire-cup", 5, 3], ["royal-gauntlet", 8, 4]
  ]);
  assert.deepEqual(eventCircuits[0].stages.map(stage => [stage.players, stage.difficulty, stage.turnSeconds]), [[4, "easy", 30], [4, "normal", 20]]);
  assert.deepEqual(eventCircuits[1].stages.map(stage => [stage.players, stage.difficulty, stage.turnSeconds]), [[4, "normal", 10], [5, "normal", 10], [6, "hard", 10]]);
  assert.equal(eventCircuits[2].stages.at(-1).goal, "first");
  assert.equal(eventCircuits[2].stages.at(-1).players, 6);
  assert.equal(getEventById("missing", now), undefined);
});

test("every circuit and every UTC daily rotation starts with at least four players", () => {
  assert.equal(MIN_EVENT_PLAYERS, 4);
  const daily = Array.from({ length: 4 }, (_, index) => getDailyEvent(now + index * 86_400_000));
  for (const event of [...eventCircuits, ...daily]) {
    assert.ok(event.stages.length > 0);
    for (const stage of event.stages) {
      assert.ok(Number.isInteger(stage.players) && stage.players >= MIN_EVENT_PLAYERS && stage.players <= 6,
        `${event.name}/${stage.name} must have four to six players`);
    }
  }
  assert.deepEqual(daily.map(event => event.stages[0].players), [4, 4, 4, 4]);
  assert.ok(daily.some(event => event.name === "Daily Warmup"));
  assert.ok(daily.every(event => !/duel|two-player|three-player/i.test(`${event.name} ${event.description}`)));
});

function legacySnapshot(eventId = "quickfire-cup", status = "ready", stageIndex = 1) {
  const fresh = startEventRun({ ...createEventProgress(), records: { "rookie-road": record } }, eventId, `legacy-${eventId}`, now);
  const seats = eventId === "rookie-road" ? [2, 4] : [3, 4, 4];
  return {
    ...fresh, stars: 7, dailyClaims: ["2026-11-27"], processedMatches: ["an-earned-table"],
    records: { ...fresh.records, [eventId]: { ...record, bestStage: stageIndex, attempts: 4 } },
    run: { ...fresh.run, stageIndex, status, matchId: status === "playing" ? "legacy-live-table" : undefined,
      firstOutCount: 1, event: { ...fresh.run.event, stages: fresh.run.event.stages.map((stage, index) => ({ ...stage, players: seats[index] })) } }
  };
}

test("legacy saved snapshots upgrade their remaining tables without resetting earned progress", () => {
  for (const status of ["ready", "stage_complete", "won", "lost", "abandoned"]) {
    const saved = legacySnapshot("quickfire-cup", status);
    const before = structuredClone(saved);
    const upgraded = upgradeLegacyEventProgress(saved);
    assert.deepEqual(upgraded.run.event.stages.map(stage => stage.players), [4, 5, 6]);
    assert.deepEqual({ ...upgraded, run: undefined }, { ...saved, run: undefined });
    assert.deepEqual({ ...upgraded.run, event: undefined }, { ...saved.run, event: undefined });
    assert.deepEqual(saved, before, "Migration must not mutate the stored snapshot");
    assert.equal(upgradeLegacyEventProgress(upgraded), upgraded);
  }
  const ready = legacySnapshot("rookie-road", "ready", 0);
  assert.deepEqual(bindEventMatch(ready, "new-four-seat-table").run.event.stages.map(stage => stage.players), [4, 4]);
  const completed = legacySnapshot("quickfire-cup", "stage_complete", 1);
  const advanced = advanceEventStage(completed);
  assert.equal(advanced.run.stageIndex, 2);
  assert.equal(advanced.run.event.stages[2].players, 6);
});

test("a live legacy table retains its dealt seats and settles before the next stage upgrades", () => {
  for (const [eventId, stageIndex, expectedSeats] of [["rookie-road", 0, [2, 4]], ["quickfire-cup", 0, [3, 5, 6]], ["quickfire-cup", 1, [4, 4, 6]]]) {
    const saved = legacySnapshot(eventId, "playing", stageIndex);
    const originalTable = completedTable(saved);
    const live = recoverInterruptedEventRun(saved, saved.run.matchId);
    assert.equal(live.run.status, "playing");
    assert.equal(live.run.matchId, saved.run.matchId);
    assert.equal(live.run.event.stages[stageIndex], saved.run.event.stages[stageIndex]);
    assert.deepEqual(live.run.event.stages.map(stage => stage.players), expectedSeats);
    assert.equal(upgradeLegacyEventProgress(live), live, "Migration is stable while the table is live");
    const settled = settleEventMatch(live, originalTable, now + 1);
    assert.equal(settled.run.status, "stage_complete");
    assert.equal(settled.lastOutcome.totalPlayers, originalTable.players.length);
    assert.equal(settled.lastOutcome.qualified, true);
    const next = advanceEventStage(settled);
    assert.ok(next.run.event.stages[next.run.stageIndex].players >= MIN_EVENT_PLAYERS);
    assert.equal(next.stars, saved.stars);
  }
});

test("a missing legacy table recovers the same stage with four or more seats", () => {
  for (const [eventId, stageIndex, seats] of [["rookie-road", 0, 4], ["quickfire-cup", 0, 4], ["quickfire-cup", 1, 5]]) {
    const saved = legacySnapshot(eventId, "playing", stageIndex);
    for (const activeMatchId of [undefined, "a-separate-practice-table"]) {
      const recovered = recoverInterruptedEventRun(saved, activeMatchId);
      assert.equal(recovered.run.status, "ready");
      assert.equal(recovered.run.matchId, undefined);
      assert.equal(recovered.run.stageIndex, stageIndex);
      assert.equal(recovered.run.event.stages[stageIndex].players, seats);
      assert.deepEqual(recovered.records, saved.records);
      assert.equal(recovered.stars, saved.stars);
      assert.equal(recovered.run.firstOutCount, saved.run.firstOutCount);
      assert.deepEqual(recovered.processedMatches, saved.processedMatches);
    }
  }
});

test("legacy daily migration preserves its original challenge date and unclaimed reward", () => {
  const warmupDate = Array.from({ length: 4 }, (_, index) => now + index * 86_400_000)
    .find(stamp => getDailyEvent(stamp).name === "Daily Warmup");
  const fresh = startEventRun(createEventProgress(), "daily", "legacy-daily", warmupDate);
  const saved = { ...fresh, stars: 5, run: { ...fresh.run, status: "won", event: { ...fresh.run.event,
    name: "Daily Duel", description: "A relaxed two-player bot hand.", stages: [{ ...fresh.run.event.stages[0], name: "Daily Duel", players: 2 }] } } };
  const upgraded = upgradeLegacyEventProgress(saved);
  assert.equal(upgraded.run.event.name, "Daily Warmup");
  assert.equal(upgraded.run.event.stages[0].players, 4);
  assert.equal(upgraded.run.dailyKey, saved.run.dailyKey);
  assert.equal(upgraded.run.startedAt, warmupDate);
  const claimed = claimEventReward(upgraded, warmupDate + 86_400_000);
  assert.equal(claimed.stars, 7);
  assert.deepEqual(claimed.dailyClaims, [saved.run.dailyKey]);
  assert.equal(claimEventReward(claimed), claimed);
});

test("new progress is empty and starting a run does not mutate it or the catalog", () => {
  const original = createEventProgress();
  const next = startEventRun(original, "rookie-road", "attempt-1", now);
  assert.deepEqual(original, { stars: 0, records: {}, dailyClaims: [], processedMatches: [] });
  assert.equal(next.records["rookie-road"].attempts, 1);
  assert.equal(next.run.status, "ready");
  assert.notEqual(next.run.event, eventCircuits[0]);
  assert.notEqual(next.run.event.stages[0], eventCircuits[0].stages[0]);
});

test("circuit prerequisites require completion and invalid transitions explain the next action", () => {
  const empty = createEventProgress();
  assert.equal(isEventUnlocked(empty, getDailyEvent(now)), true);
  assert.equal(isEventUnlocked(empty, eventCircuits[0]), true);
  assert.equal(isEventUnlocked(empty, eventCircuits[1]), false);
  assert.throws(() => startEventRun(empty, "quickfire-cup", "locked", now), /previous circuit/);
  assert.throws(() => startEventRun(empty, "missing", "none", now), /unavailable/);
  assert.throws(() => startEventRun(empty, "rookie-road", " ", now), /identifier/);
  assert.throws(() => advanceEventStage(readyRookie()), /Complete this stage/);
  assert.throws(() => claimEventReward(readyRookie(), now), /Complete this event/);
  assert.throws(() => bindEventMatch(empty, "table"), /Start an event/);
  assert.throws(() => startEventRun(readyRookie(), "daily", "another", now), /current event/);
});

test("binding is idempotent only for the same active table", () => {
  const playing = bindEventMatch(readyRookie(), "table-1");
  assert.equal(bindEventMatch(playing, "table-1"), playing);
  assert.throws(() => bindEventMatch(playing, "table-2"), /not ready/);
  assert.throws(() => bindEventMatch(readyRookie(), ""), /identifier/);
});

test("only the bound finished table with the local player and correct stage size settles", () => {
  const playing = bindEventMatch(readyRookie(), "bound-table");
  const correct = completedTable(playing);
  for (const mismatch of [
    { ...correct, status: "playing" }, { ...correct, matchId: "unrelated" },
    { ...correct, players: correct.players.map(player => ({ ...player, isYou: false })) },
    { ...correct, players: correct.players.map(player => ({ ...player, isBot: true })) },
    { ...correct, players: [...correct.players, { id: "extra", isBot: true }] }
  ]) assert.equal(settleEventMatch(playing, mismatch, now), playing);
  assert.equal(settleEventMatch(readyRookie(), correct, now).run.status, "ready");
});

test("escape stages accept a second-place escape and reject Bhabhi without awarding stars", () => {
  const stageOne = bindEventMatch(readyRookie(), "rookie-first");
  const passed = settleEventMatch(stageOne, completedTable(stageOne), now + 1);
  assert.equal(passed.run.status, "stage_complete");
  assert.equal(passed.records["rookie-road"].bestStage, 1);
  const stageTwo = bindEventMatch(advanceEventStage(passed), "rookie-second");
  const escaped = settleEventMatch(stageTwo, completedTable(stageTwo, { first: false }), now + 2);
  assert.equal(escaped.run.status, "won");
  assert.equal(escaped.lastOutcome.position, 2);
  assert.equal(escaped.lastOutcome.firstOut, false);
  assert.equal(escaped.records["rookie-road"].bestStage, 2);
  assert.equal(escaped.stars, 0);
  const lost = settleEventMatch(stageTwo, completedTable(stageTwo, { escaped: false }), now + 2);
  assert.equal(lost.run.status, "lost");
  assert.equal(lost.lastOutcome.qualified, false);
  assert.equal(lost.records["rookie-road"].bestStage, 1);
  assert.equal(lost.stars, 0);
});

test("the Royal final requires first out even when the local player escaped", () => {
  let progress = startEventRun({ ...createEventProgress(), records: { "rookie-road": record, "quickfire-cup": record } }, "royal-gauntlet", "royal-run", now);
  for (let index = 0; index < 3; index++) {
    progress = bindEventMatch(progress, `royal-stage-${index}`);
    progress = advanceEventStage(settleEventMatch(progress, completedTable(progress), now + index));
  }
  progress = bindEventMatch(progress, "royal-final");
  const runnerUp = settleEventMatch(progress, completedTable(progress, { first: false }), now + 10);
  assert.equal(runnerUp.run.status, "lost");
  assert.equal(runnerUp.lastOutcome.position, 2);
  assert.equal(runnerUp.records["royal-gauntlet"].bestStage, 3);
  const winner = settleEventMatch(progress, completedTable(progress), now + 10);
  assert.equal(winner.run.status, "won");
  assert.equal(winner.records["royal-gauntlet"].bestStage, 4);
  assert.equal(winner.run.firstOutCount, 4);
  assert.equal(claimEventReward(winner, now + 11).stars, 8);
});

test("a settled match cannot advance or reward the same stage twice or be reused", () => {
  const playing = bindEventMatch(readyRookie(), "once-only");
  const table = completedTable(playing);
  const settled = settleEventMatch(playing, table, now);
  assert.equal(settleEventMatch(settled, table, now + 1), settled);
  assert.equal(settled.processedMatches.length, 1);
  const next = advanceEventStage(settled);
  assert.throws(() => bindEventMatch(next, "once-only"), /cannot be reused/);
  assert.equal(settleEventMatch(next, table, now + 2), next);
});

test("first completion unlocks the next circuit and its reward can be claimed exactly once", () => {
  const won = winRun(readyRookie());
  assert.equal(isEventUnlocked(won, eventCircuits[1]), true);
  assert.equal(won.records["rookie-road"].completedAt, now + 102);
  assert.throws(() => startEventRun(won, "daily", "before-claim", now), /Claim/);
  const claimed = claimEventReward(won, now + 200);
  assert.equal(claimed.stars, 3);
  assert.equal(claimed.records["rookie-road"].rewardClaimedAt, now + 200);
  assert.equal(claimEventReward(claimed, now + 300), claimed);
  assert.equal(won.stars, 0);
});

test("replays retain completion, improve personal best, and never farm circuit stars", () => {
  let firstAttempt = bindEventMatch(readyRookie("first-run"), "first-run-table-0");
  firstAttempt = advanceEventStage(settleEventMatch(firstAttempt, completedTable(firstAttempt), now + 1));
  firstAttempt = bindEventMatch(firstAttempt, "first-run-table-1");
  const firstWin = claimEventReward(settleEventMatch(firstAttempt, completedTable(firstAttempt, { first: false }), now + 2), now + 200);
  assert.equal(firstWin.records["rookie-road"].bestFirstOut, 1);
  const secondWin = winRun(startEventRun(firstWin, "rookie-road", "second-run", now + 300));
  assert.equal(secondWin.records["rookie-road"].attempts, 2);
  assert.equal(secondWin.records["rookie-road"].completedAt, firstWin.records["rookie-road"].completedAt);
  assert.equal(secondWin.records["rookie-road"].bestFirstOut, 2);
  assert.equal(secondWin.run.rewardClaimed, true);
  assert.equal(claimEventReward(secondWin, now + 400), secondWin);
  assert.equal(secondWin.stars, 3);
});

test("daily rotation follows UTC and repeats deterministically after four days", () => {
  const midnight = Date.UTC(2026, 10, 30);
  assert.equal(utcDayKey(midnight - 1), "2026-11-29");
  assert.equal(utcDayKey(midnight), "2026-11-30");
  assert.deepEqual(getDailyEvent(midnight), getDailyEvent(midnight + 86_399_999));
  assert.equal(new Set(Array.from({ length: 4 }, (_, index) => getDailyEvent(midnight + index * 86_400_000).name)).size, 4);
  assert.deepEqual(getDailyEvent(midnight), getDailyEvent(midnight + 4 * 86_400_000));
  assert.throws(() => utcDayKey(NaN), /invalid/);
});

test("daily runs freeze their stage across midnight and credit their original UTC day", () => {
  const justBeforeMidnight = Date.UTC(2026, 10, 30, 23, 59, 59);
  const nextDay = justBeforeMidnight + 2_000;
  const started = startEventRun(createEventProgress(), "daily", "late-daily", justBeforeMidnight);
  assert.notEqual(started.run.event.name, getDailyEvent(nextDay).name);
  const claimed = claimEventReward(winRun(started, nextDay), nextDay + 100);
  assert.equal(claimed.stars, 2);
  assert.deepEqual(claimed.dailyClaims, ["2026-11-30"]);
  const today = claimEventReward(winRun(startEventRun(claimed, "daily", "new-daily", nextDay), nextDay + 200), nextDay + 300);
  assert.equal(today.stars, 4);
  assert.deepEqual(today.dailyClaims, ["2026-11-30", "2026-12-01"]);
});

test("repeating today's daily is allowed for practice but pays no additional stars", () => {
  const claimed = claimEventReward(winRun(startEventRun(createEventProgress(), "daily", "daily-1", now)), now + 200);
  const repeated = winRun(startEventRun(claimed, "daily", "daily-2", now + 300));
  assert.equal(repeated.run.rewardClaimed, true);
  assert.equal(claimEventReward(repeated, now + 400), repeated);
  assert.equal(repeated.stars, 2);
  assert.equal(repeated.dailyClaims.length, 1);
});

test("abandoning an unfinished run preserves earned progress without granting a reward", () => {
  const started = bindEventMatch(readyRookie("abandon-run"), "abandon-table");
  const wonStage = settleEventMatch(started, completedTable(started), now + 1);
  const abandoned = abandonEventRun(wonStage, now + 2);
  assert.equal(abandoned.run.status, "abandoned");
  assert.equal(abandoned.records["rookie-road"].bestStage, 1);
  assert.equal(abandoned.stars, 0);
  assert.equal(abandonEventRun(abandoned, now + 3), abandoned);
  assert.throws(() => claimEventReward(abandoned, now + 3), /Complete/);
  assert.equal(settleEventMatch(abandoned, completedTable(started), now + 4), abandoned);
  const retry = startEventRun(abandoned, "rookie-road", "retry-run", now + 5);
  assert.equal(retry.run.stageIndex, 0);
  assert.equal(retry.records["rookie-road"].bestStage, 1);
  assert.equal(retry.records["rookie-road"].attempts, 2);
});
