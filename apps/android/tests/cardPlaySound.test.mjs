import assert from "node:assert/strict";
import test from "node:test";
import { hasNewCardPlay } from "../src/game/cardPlaySound.ts";

const plays = [{ card: { id: "a" } }, { card: { id: "b" } }, { card: { id: "c" } }, { card: { id: "d" } }];
const resolved = { trick: [], lastTrick: { id: "trick-1", plays } };

test("ordinary card plays trigger a sound", () => {
  assert.equal(hasNewCardPlay({ trick: [] }, { trick: plays.slice(0, 1) }), true);
});

test("the final card triggers a sound even though the active trick is emptied", () => {
  assert.equal(hasNewCardPlay({ trick: plays.slice(0, 3) }, resolved), true);
});

test("a Thulla card resolving the trick early also triggers a sound", () => {
  assert.equal(hasNewCardPlay({ trick: plays.slice(0, 1) }, {
    trick: [], lastTrick: { id: "thulla", plays: plays.slice(0, 2) }
  }), true);
});

test("repeated updates and cleanup do not replay the card sound", () => {
  assert.equal(hasNewCardPlay(resolved, structuredClone(resolved)), false);
  assert.equal(hasNewCardPlay(resolved, { trick: [] }), false);
  assert.equal(hasNewCardPlay({ trick: plays }, resolved), false);
});

test("the match-ending card still triggers its sound", () => {
  assert.equal(hasNewCardPlay({ status: "playing", trick: plays.slice(0, 3) }, {
    ...resolved, status: "game_over"
  }), true);
});
