import assert from "node:assert/strict";
import test from "node:test";
import { applyMove, chooseBotMove, createGameState, createPlayer, startRound, toPublicGameState, TRICK_REVEAL_MS } from "../../../packages/shared/dist/index.js";
import { celebrationQueue, thullaSoundDelay, collectTableMoments, createTableMomentCursor } from "../src/game/tableMoments.ts";

const now = 10_000;
const table = () => ({ roomCode: "ROOM", matchId: "match", round: 1, escapeOrder: [], history: [],
  players: [{ id: "me", username: "Alex", handCount: 3 }, { id: "bot", username: "Vega", handCount: 4 },
    { id: "other", username: "Mara", handCount: 5 }, { id: "last", username: "Knox", handCount: 6 }] });
const thulla = { eventId: "thulla-1", roomId: "ROOM", trickId: "trick-1", turnId: "turn-1", giverPlayerId: "me", receiverPlayerId: "bot", at: now };
const thullaTable = () => ({ ...table(), lastTrick: { id: "trick-1", hasThulla: true, pickedUpById: "bot", cardCount: 4 } });
const escaped = (playerId = "me", rank = 1) => ({ ...table(), escapeOrder: rank === 1 ? [playerId] : ["other", playerId],
  players: table().players.map(player => ({ ...player, handCount: player.id === playerId ? 0 : player.handCount })),
  winCelebration: { id: "win-1", playerId, rank, startedAt: now, endsAt: now + 2_000 } });

test("mount, reconnect, match and round changes seed the baseline without replaying history", () => {
  const state = { ...escaped(), ...thullaTable(), escapeOrder: ["me"] };
  for (const previous of [undefined, { ...createTableMomentCursor(table()), tableKey: "old-match" }]) {
    const result = collectTableMoments(previous, state, thulla, now);
    assert.deepEqual(result.moments, []);
    assert.deepEqual(collectTableMoments(result.cursor, state, thulla, now + 100).moments, []);
  }
  const cursor = createTableMomentCursor(table());
  assert.deepEqual(collectTableMoments(cursor, { ...escaped(), round: 2 }, thulla, now).moments, []);
});

test("a live Thulla identifies its actual giver, receiver and collected card count only once", () => {
  const before = createTableMomentCursor(table());
  const result = collectTableMoments(before, thullaTable(), thulla, now + 100);
  assert.equal(result.moments.length, 1);
  assert.deepEqual(result.moments[0], { kind: "thulla", id: "thulla-1", giverId: "me", giverName: "Alex", receiverId: "bot", receiverName: "Vega", cardCount: 4, startedAt: now + 100, endsAt: now + 2_900 });
  assert.deepEqual(collectTableMoments(result.cursor, thullaTable(), thulla, now + 200).moments, []);
  assert.deepEqual(before.seenThulla, []);
});

test("a Thulla socket event arriving before its state waits for the matching trick", () => {
  const early = collectTableMoments(createTableMomentCursor(table()), table(), thulla, now);
  assert.deepEqual(early.moments, []);
  assert.equal(collectTableMoments(early.cursor, thullaTable(), thulla, now + 100).moments[0].kind, "thulla");
});

test("stale, foreign and mismatched Thulla events do not animate", () => {
  for (const payload of [{ ...thulla, at: now - 2_900 }, { ...thulla, roomId: "OTHER" }, { ...thulla, trickId: "old" }, { ...thulla, receiverPlayerId: "other" }, { ...thulla, giverPlayerId: "missing" }, { ...thulla, at: now + 1_000 }]) {
    assert.deepEqual(collectTableMoments(createTableMomentCursor(table()), thullaTable(), payload, now).moments, []);
  }
});

test("fresh empty-hand escapes include their rank and never replay on another snapshot", () => {
  const result = collectTableMoments(createTableMomentCursor(table()), escaped("bot", 2), undefined, now);
  assert.equal(result.moments.length, 1);
  assert.equal(result.moments[0].name, "Vega");
  assert.equal(result.moments[0].rank, 2);
  assert.deepEqual(collectTableMoments(result.cursor, escaped("bot", 2), undefined, now + 100).moments, []);
});

test("expired celebrations, nonempty hands and the remaining Bhabhi never celebrate", () => {
  const cases = [
    { ...escaped(), winCelebration: { ...escaped().winCelebration, endsAt: now } },
    { ...escaped(), players: table().players },
    { ...escaped(), bhabhiId: "me" },
    { ...escaped("last", 4), escapeOrder: ["me", "bot", "other", "last"] }
  ];
  for (const state of cases) assert.deepEqual(collectTableMoments(createTableMomentCursor(table()), state, undefined, now).moments, []);
});

test("simultaneous escapes retain their own authoritative history and can accompany a Thulla", () => {
  const state = { ...thullaTable(), escapeOrder: ["me", "other"],
    players: table().players.map(player => ({ ...player, handCount: ["me", "other"].includes(player.id) ? 0 : player.handCount })),
    history: [{ id: "e1", type: "round", playerId: "me", at: now }, { id: "e2", type: "round", playerId: "other", at: now }] };
  const result = collectTableMoments(createTableMomentCursor(table()), state, thulla, now);
  assert.deepEqual(result.moments.map(moment => moment.kind), ["thulla", "escape", "escape"]);
  assert.deepEqual(result.moments.filter(moment => moment.kind === "escape").map(moment => moment.rank), [1, 2]);
});

test("a real dealt four-player offline hand emits live Thulla impacts and all three escape celebrations", () => {
  let seed = 1;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000);
  const originalRandom = Math.random;
  Math.random = random;
  try {
    let clock = Date.UTC(2026, 11, 4, 12);
    const local = createPlayer({ id: "local", username: "Alex", avatar: "avatar_01", accountType: "guest" }, clock);
    let state = createGameState("OFFLINE", local, { maxPlayers: 4, targetScore: 1, turnSeconds: 20, funMode: "classic", allowSpectators: false, voiceEnabled: false }, clock);
    state.roomMode = "bots";
    for (let index = 1; index < 4; index++) state.players.push(createPlayer({ id: `bot-${index}`, username: `Bot ${index}`, avatar: "avatar_02", accountType: "bot", isBot: true, botDifficulty: "normal" }, clock));
    state = startRound(state, clock, random);
    let cursor = createTableMomentCursor(toPublicGameState(state, local.id));
    let lastThulla;
    let previousThullaTrick;
    const effects = [];
    let moves = 0;
    while (state.status === "playing" && moves < 10_000) {
      clock = Math.max(clock + 1, state.dealEndsAt ?? 0, state.turnStartedAt ?? 0,
        state.lastTrick ? state.lastTrick.resolvedAt + TRICK_REVEAL_MS : 0, state.winCelebration?.endsAt ?? 0);
      const actor = state.activePlayerId;
      assert.ok(actor);
      const action = chooseBotMove(state, actor, actor === local.id ? "hard" : "normal");
      assert.equal(action.type, "play");
      state = applyMove(state, actor, action, clock, random);
      const trick = state.lastTrick;
      // This is the actual payload construction used by publishOfflineGame.
      if (trick?.hasThulla && trick.id !== previousThullaTrick && trick.pickedUpById) {
        const giver = trick.plays.find(play => play.offSuit)?.playerId ?? trick.plays.at(-1)?.playerId;
        assert.ok(giver);
        previousThullaTrick = trick.id;
        lastThulla = { eventId: `offline-${trick.id}`, roomId: state.roomCode, trickId: trick.id,
          turnId: state.turnId ?? trick.id, giverPlayerId: giver, receiverPlayerId: trick.pickedUpById, at: trick.resolvedAt };
      }
      const publicState = toPublicGameState(state, local.id);
      const result = collectTableMoments(cursor, publicState, lastThulla, clock + 1);
      cursor = result.cursor;
      effects.push(...result.moments);
      // A duplicate public snapshot cannot create an additional celebration.
      assert.deepEqual(collectTableMoments(cursor, publicState, lastThulla, clock + 2).moments, []);
      moves++;
    }
    assert.equal(state.status, "game_over");
    assert.ok(moves >= 26);
    assert.ok(effects.some(moment => moment.kind === "thulla"), "The dealt hand must actually produce a Thulla effect");
    const escapes = effects.filter(moment => moment.kind === "escape");
    assert.equal(escapes.length, 3);
    assert.deepEqual(escapes.map(moment => moment.playerId), state.escapeOrder);
    assert.deepEqual(escapes.map(moment => moment.rank), [1, 2, 3]);
    assert.ok(!escapes.some(moment => moment.playerId === state.bhabhiId));
    assert.ok(effects.every(moment => moment.endsAt > moment.startedAt));
  } finally { Math.random = originalRandom; }
});

test("one pickup has one notice even with different event IDs and a late event on rejoin", () => {
  const live = collectTableMoments(createTableMomentCursor(table()),thullaTable(),thulla,now);
  const duplicate = {...thulla, eventId:"second-source"};
  assert.equal(collectTableMoments(live.cursor,thullaTable(),duplicate,now+450).moments.length,0);
  const rejoin = createTableMomentCursor(thullaTable());
  assert.equal(collectTableMoments(rejoin,thullaTable(),duplicate,now+450).moments.length,0);
});

test("Thulla audio leaves a full second after the card even on delayed snapshots", () => {
  for (const latency of [0, 150, 600, 1200]) {
    const played = now + latency;
    for (const elapsed of [0, 100, 540, 1050, 1400]) {
      const wait = thullaSoundDelay(now, played, played + elapsed);
      assert.ok(wait >= 0 && wait + elapsed >= 1000);
    }
  }
});

test("a full set of celebration designs plays before repeats",()=>{
 for(const count of [4,6]){
   const next=celebrationQueue(count,()=>.42);
   let last=-1;
   for(let pass=0;pass<10;pass++){
     const picks=Array.from({length:count},next);
     assert.notEqual(picks[0],last);
     assert.equal(new Set(picks).size,count);
     last=picks.at(-1);
   }
 }
});
test("late events cannot cover the following turn",()=>{
 const before=createTableMomentCursor(table());
 assert.equal(collectTableMoments(before,escaped(),undefined,now+1200).moments[0].endsAt,now+2000);
 assert.equal(collectTableMoments(before,thullaTable(),thulla,now+1400).moments[0].endsAt,now+2900);
});
