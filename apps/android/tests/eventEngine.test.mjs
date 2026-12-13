import assert from "node:assert/strict";
import test from "node:test";
import {
  applyMove, chooseBotMove, createGameState, createPlayer, startRound,
  toPublicGameState, TRICK_REVEAL_MS
} from "../../../packages/shared/dist/index.js";
import {
  advanceEventStage, bindEventMatch, claimEventReward, createEventProgress,
  settleEventMatch, startEventRun
} from "../src/game/eventProgress.ts";
import { getDailyEvent } from "../src/data/events.ts";

const began = Date.UTC(2026, 11, 1, 12);
function randomFor(seed) {
  let value = seed >>> 0;
  return () => ((value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 0x100000000);
}

// Exercise the same shared deck, rules, legal moves and public projection used
// by the native offline table, advancing virtual time through presentation holds.
function playHand(stage, seed, caseId) {
  const random = randomFor(seed);
  const beforeRandom = Math.random;
  Math.random = random;
  try {
    const local = createPlayer({ id: "local", username: "Player", avatar: "avatar_01", accountType: "guest" }, began);
    local.ready = true;
    let state = createGameState("OFFLINE", local, {
      maxPlayers: stage.players, targetScore: 1, turnSeconds: stage.turnSeconds,
      funMode: stage.turnSeconds === 10 ? "turbo" : "classic", allowSpectators: false, voiceEnabled: false
    }, began);
    state.roomMode = "bots";
    state.matchId = `${caseId}:${state.matchId}`;
    for (let index = 1; index < stage.players; index++) state.players.push(createPlayer({
      id: `bot-${index}`, username: `Bot ${index}`, avatar: "avatar_02",
      accountType: "bot", isBot: true, botDifficulty: stage.difficulty
    }, began));
    state = startRound(state, began, random);
    let now = began;
    let moves = 0;
    while (state.status === "playing" && moves < 10_000) {
      now = Math.max(now + 1, state.dealEndsAt ?? 0, state.turnStartedAt ?? 0,
        state.lastTrick ? state.lastTrick.resolvedAt + TRICK_REVEAL_MS : 0,
        state.winCelebration?.endsAt ?? 0);
      const actor = state.activePlayerId;
      assert.ok(actor, "An active game must identify a player");
      const action = chooseBotMove(state, actor, actor === local.id ? "hard" : stage.difficulty);
      assert.equal(action.type, "play", "Every engine turn has a legal card; no synthetic completion");
      state = applyMove(state, actor, action, now, random);
      moves++;
    }
    assert.equal(state.status, "game_over", `The seeded ${stage.players}-seat game must finish within the move bound`);
    assert.ok(moves >= 26, "The result must come from playing a dealt hand");
    assert.equal(state.players.length, stage.players);
    assert.equal(state.settings.turnSeconds, stage.turnSeconds);
    assert.equal(state.escapeOrder.length, stage.players - 1);
    const publicState = toPublicGameState(state, local.id);
    assert.ok(publicState.players.find(player => player.isYou && !player.isBot));
    return publicState;
  } finally { Math.random = beforeRandom; }
}

function finishRookie(progress, id) {
  let next = progress;
  const tables = [];
  for (const seed of [1, 2]) {
    const stage = next.run.event.stages[next.run.stageIndex];
    const table = playHand(stage, seed, `${id}-stage-${next.run.stageIndex}`);
    tables.push(table);
    next = bindEventMatch(next, table.matchId);
    next = settleEventMatch(next, table, began + tables.length);
    assert.equal(next.lastOutcome.qualified, true, `Fixture seed ${seed} should produce a genuine local escape; order=${table.escapeOrder.join(",")}`);
    if (next.run.status === "stage_complete") next = advanceEventStage(next);
  }
  return { progress: next, tables };
}

test("actual dealt bot games complete both Rookie stages, then award the journey once", () => {
  const ready = startEventRun(createEventProgress(), "rookie-road", "engine-rookie", began);
  const { progress: won, tables } = finishRookie(ready, "first-run");
  assert.notEqual(tables[0].matchId, tables[1].matchId);
  assert.deepEqual(tables.map(table => table.players.length), [4, 4]);
  assert.equal(won.run.status, "won");
  assert.equal(won.records["rookie-road"].bestStage, 2);
  assert.equal(won.processedMatches.length, 2);
  assert.equal(won.stars, 0, "Completion does not silently auto-claim the reward");
  const claimed = claimEventReward(won, began + 100);
  assert.equal(claimed.stars, 3);
  assert.equal(claimEventReward(claimed, began + 200), claimed);
  assert.equal(settleEventMatch(claimed, tables[1], began + 300), claimed);
});

test("replaying actual Rookie tables preserves medals and cannot farm first-clear stars", () => {
  const first = claimEventReward(finishRookie(startEventRun(createEventProgress(), "rookie-road", "engine-first", began), "earned").progress, began + 100);
  const originalCompletion = first.records["rookie-road"].completedAt;
  const replay = finishRookie(startEventRun(first, "rookie-road", "engine-replay", began + 200), "replay").progress;
  assert.equal(replay.run.status, "won");
  assert.equal(replay.run.rewardClaimed, true);
  assert.equal(replay.records["rookie-road"].completedAt, originalCompletion);
  assert.equal(replay.records["rookie-road"].attempts, 2);
  assert.equal(claimEventReward(replay, began + 300).stars, 3);
  assert.equal(replay.processedMatches.length, 4);
});

test("actual Quickfire tables progress through four, five and six seats with ten-second turns", () => {
  const cleared = { completedAt: began - 10, rewardClaimedAt: began - 5, bestStage: 2, bestFirstOut: 1, attempts: 1 };
  let progress = startEventRun({ ...createEventProgress(), stars: 3, records: { "rookie-road": cleared } }, "quickfire-cup", "engine-quickfire", began);
  const tables = [];
  // Fixed dealt hands include a second-place escape and a third-place escape,
  // proving the cup's goal stays escape as the table grows.
  for (const [index, seed] of [1, 1, 2].entries()) {
    const stage = progress.run.event.stages[index];
    assert.equal(stage.players, index + 4);
    assert.equal(stage.turnSeconds, 10);
    const table = playHand(stage, seed, `quickfire-${index}`);
    assert.ok(table.escapeOrder.includes("local"), `Fixture ${index} must produce a genuine local escape`);
    tables.push(table);
    progress = settleEventMatch(bindEventMatch(progress, table.matchId), table, began + index + 1);
    assert.equal(progress.lastOutcome.qualified, true);
    if (progress.run.status === "stage_complete") progress = advanceEventStage(progress);
  }
  assert.deepEqual(tables.map(table => table.players.length), [4, 5, 6]);
  assert.equal(progress.run.status, "won");
  assert.equal(progress.lastOutcome.position, 3);
  const claimed = claimEventReward(progress, began + 100);
  assert.equal(claimed.stars, 8);
  assert.equal(claimEventReward(claimed), claimed);
});

test("the actual four-seat Daily Crown accepts first out and rejects a later escape", () => {
  const crownDate = Array.from({ length: 4 }, (_, index) => began + index * 86_400_000)
    .find(stamp => getDailyEvent(stamp).name === "Daily Crown");
  const ready = startEventRun(createEventProgress(), "daily", "engine-daily-crown", crownDate);
  const stage = ready.run.event.stages[0];
  assert.equal(stage.players, 4);
  for (const [seed, qualified] of [[1, false], [2, true]]) {
    const table = playHand(stage, seed, `daily-crown-${seed}`);
    assert.ok(table.escapeOrder.includes("local"));
    assert.equal(table.escapeOrder[0] === "local", qualified);
    const settled = settleEventMatch(bindEventMatch(ready, table.matchId), table, crownDate + 100);
    assert.equal(settled.lastOutcome.qualified, qualified);
    assert.equal(settled.run.status, qualified ? "won" : "lost");
    if (qualified) {
      const claimed = claimEventReward(settled, crownDate + 200);
      assert.equal(claimed.stars, 2);
      assert.deepEqual(claimed.dailyClaims, [ready.run.dailyKey]);
    } else assert.throws(() => claimEventReward(settled), /Complete this event/);
  }
});

test("the actual six-seat Royal final uses first-out qualification rather than any escape", () => {
  const cleared = { completedAt: began - 10, rewardClaimedAt: began - 5, bestStage: 3, bestFirstOut: 1, attempts: 1 };
  let ready = startEventRun({ ...createEventProgress(), records: { "quickfire-cup": cleared } }, "royal-gauntlet", "engine-final", began);
  ready = { ...ready, run: { ...ready.run, stageIndex: 3 } };
  const stage = ready.run.event.stages[3];
  assert.equal(stage.goal, "first");
  const table = playHand(stage, 8, "six-seat-final");
  assert.ok(table.escapeOrder.includes("local"), `The seeded final fixture must genuinely escape: ${table.escapeOrder.join(",")}`);
  assert.notEqual(table.escapeOrder[0], "local", "This fixture must escape after another player so an ordinary escape still fails the final goal");
  const firstOut = table.escapeOrder[0] === "local";
  const settled = settleEventMatch(bindEventMatch(ready, table.matchId), table, began + 100);
  assert.equal(settled.lastOutcome.qualified, firstOut);
  assert.equal(settled.run.status, firstOut ? "won" : "lost");
  if (!firstOut) {
    assert.throws(() => claimEventReward(settled), /Complete this event/);
    assert.equal(settled.stars, 0);
  }
});
