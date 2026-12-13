import assert from "node:assert/strict";
import test from "node:test";
import { isLocalHumanTurn } from "../src/game/turnAttention.ts";

const now = 10_000;
const local = { id: "me", isYou: true, handCount: 5, connected: true, connectionState: "online", controlState: "human", autoPlayEnabled: false, isBot: false };
const state = () => ({ status: "playing", activePlayerId: "me", players: [{ ...local }], escapeOrder: [], turnStartedAt: now, turnDeadline: now + 20_000 });

test("the human player's actionable turn is highlighted, including an AFK player who can act", () => {
  assert.equal(isLocalHumanTurn(state(), undefined, now), true);
  const afk = state();
  afk.players[0].connectionState = "afk";
  assert.equal(isLocalHumanTurn(afk, undefined, now), true);
});

test("no your-turn cue during dealing, trick review, clearing or escape celebrations", () => {
  for (const phase of ["dealing", "reviewing", "clearing", "celebrating"]) assert.equal(isLocalHumanTurn(state(), phase, now), false, phase);
});

test("the cue begins exactly when the turn is available and ends at its deadline", () => {
  const next = state();
  assert.equal(isLocalHumanTurn(next, undefined, now - 1), false);
  assert.equal(isLocalHumanTurn(next, undefined, now), true);
  assert.equal(isLocalHumanTurn(next, undefined, next.turnDeadline - 1), true);
  assert.equal(isLocalHumanTurn(next, undefined, next.turnDeadline), false);
});

test("spectators and another player's turn never receive a local-turn cue", () => {
  const spectator = state();
  spectator.players[0].isYou = false;
  assert.equal(isLocalHumanTurn(spectator, undefined, now), false);
  const other = state();
  other.activePlayerId = "other";
  assert.equal(isLocalHumanTurn(other, undefined, now), false);
  assert.equal(isLocalHumanTurn(null, undefined, now), false);
});

test("auto-play and temporary bots do not ask the human to play", () => {
  for (const patch of [{ controlState: "auto-play" }, { controlState: "temporary-bot" }, { autoPlayEnabled: true }, { isBot: true }]) {
    const next = state();
    Object.assign(next.players[0], patch);
    assert.equal(isLocalHumanTurn(next, undefined, now), false, JSON.stringify(patch));
  }
});

test("disconnected, escaped and finished players do not receive turn attention", () => {
  for (const patch of [{ connected: false }, { connectionState: "disconnected" }, { connectionState: "reconnecting" }, { handCount: 0 }]) {
    const next = state();
    Object.assign(next.players[0], patch);
    assert.equal(isLocalHumanTurn(next, undefined, now), false, JSON.stringify(patch));
  }
  const escaped = state();
  escaped.escapeOrder = ["me"];
  assert.equal(isLocalHumanTurn(escaped, undefined, now), false);
  for (const status of ["lobby", "game_over"]) assert.equal(isLocalHumanTurn({ ...state(), status }, undefined, now), false);
});
