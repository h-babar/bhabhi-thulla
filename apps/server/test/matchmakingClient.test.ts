import assert from "node:assert/strict";
import test from "node:test";
import { OnlineMatchmakingClient, type MatchmakingFound, type MatchmakingJoinPayload, type MatchmakingResponse, type OnlineSearchState } from "@getaway-cards/shared";

function fixture(timeouts: { connectionMs?: number; matchStartGraceMs?: number } = {}) {
  let connected = false;
  let state: OnlineSearchState | undefined;
  let matched = 0;
  const joins: Array<{ payload: MatchmakingJoinPayload; ack: (response: MatchmakingResponse) => void }> = [];
  const leaves: Array<{ payload: { requestId: string }; ack: (response: MatchmakingResponse) => void }> = [];
  const client = new OnlineMatchmakingClient({ connected: () => connected, connect: () => {}, join: (payload, ack) => joins.push({ payload, ack }), leave: (payload, ack) => leaves.push({ payload, ack }) }, value => { state = value; }, () => { matched++; }, timeouts);
  return {
    client, joins, leaves, state: () => state, matched: () => matched,
    connect: () => { connected = true; client.connected(); },
    disconnect: () => { connected = false; client.disconnected(); }
  };
}
const profile = { username: "Test human", avatar: "Aero", sessionId: "private-session" };

test("cancel before connection never sends a buffered join", t => {
  const f = fixture(); t.after(() => f.client.finish());
  f.client.start(profile); f.client.start(profile);
  assert.equal(f.joins.length, 0);
  f.client.cancel(); f.connect();
  assert.equal(f.joins.length, 0);
  assert.equal(f.state(), undefined);
});

test("duplicate start and connect events produce one request; obsolete updates are ignored", t => {
  const f = fixture(); t.after(() => f.client.finish());
  f.client.start(profile); f.connect(); f.client.start(profile); f.connect();
  assert.equal(f.joins.length, 1);
  f.client.update({ requestId: "obsolete", ticketId: "old", status: "searching", targetPlayers: 4, humansFound: 4, players: [], fillAt: 0, serverNow: 0 });
  assert.equal(f.state()!.phase, "connecting");
});

test("events from an obsolete ticket are ignored even when they reuse the current request id", t => {
  const f = fixture(); t.after(() => f.client.finish());
  f.client.start(profile); f.connect();
  const requestId = f.joins[0]!.payload.requestId;
  f.client.update({ requestId, ticketId: "current-ticket", status: "searching", targetPlayers: 4, humansFound: 1, players: [], fillAt: 0, serverNow: 0 });
  f.client.update({ requestId, ticketId: "obsolete-ticket", status: "searching", targetPlayers: 4, humansFound: 4, players: [], fillAt: 0, serverNow: 0 });
  const obsoleteFound: MatchmakingFound = { requestId, ticketId: "obsolete-ticket", status: "matched", targetPlayers: 4, humansFound: 4, players: [], fillAt: 0, startsAt: 0, serverNow: 0, room: { ok: true, roomCode: "OLD123" } };
  f.client.found(obsoleteFound);
  assert.equal(f.state()!.phase, "searching");
  assert.equal(f.state()!.update?.ticketId, "current-ticket");
  assert.equal(f.state()!.update?.humansFound, 1);
  assert.equal(f.matched(), 0);
});

test("cancel race adopts an already-matched authoritative room once", t => {
  const f = fixture(); t.after(() => f.client.finish());
  f.client.start(profile); f.connect();
  const found: MatchmakingFound = { requestId: f.joins[0]!.payload.requestId, ticketId: "ticket", status: "matched", targetPlayers: 4, humansFound: 4, players: [], fillAt: 0, startsAt: 0, serverNow: 0, room: { ok: true, roomCode: "ABCDEF" } };
  f.client.cancel(); f.leaves[0]!.ack({ ok: true, found }); f.client.found(found);
  assert.equal(f.state()!.phase, "matched");
  assert.equal(f.matched(), 1);
});

test("retry cancels an uncertain earlier request before creating a new one", t => {
  const f = fixture(); t.after(() => f.client.finish());
  f.client.start(profile); f.connect();
  const old = f.joins[0]!.payload.requestId;
  f.client.error(old, "Temporary error"); f.client.start(profile);
  assert.equal(f.joins.length, 1);
  f.client.update({ requestId: old, ticketId: "old-ticket", status: "cancelled", targetPlayers: 4, humansFound: 1, players: [], fillAt: 0, serverNow: 0 });
  assert.notEqual(f.state(), undefined, "retry must keep the search screen mounted until the leave acknowledgement");
  f.client.start(profile);
  assert.equal(f.leaves.length, 1, "repeated retry taps must share one cancellation");
  f.leaves[0]!.ack({ ok: true });
  assert.equal(f.joins.length, 2);
  assert.notEqual(f.joins[1]!.payload.requestId, old);
});

test("a disconnect during Match Found exposes recovery and rejoins the same room once", t => {
  const f = fixture(); t.after(() => f.client.finish());
  f.client.start(profile); f.connect();
  const found: MatchmakingFound = { requestId: f.joins[0]!.payload.requestId, ticketId: "ticket", status: "matched", targetPlayers: 4, humansFound: 4, players: [], fillAt: 0, startsAt: Date.now() + 2_500, serverNow: Date.now(), room: { ok: true, roomCode: "ABCDEF" } };
  f.client.found(found);
  f.disconnect();
  assert.equal(f.state()!.phase, "error");
  assert.match(f.state()!.error!, /Reconnect|try again/i);
  f.connect();
  assert.equal(f.joins.length, 2);
  f.joins[1]!.ack({ ok: true, found });
  assert.equal(f.state()!.phase, "matched");
  assert.equal(f.matched(), 1, "recovering the same room must not run the join side effect twice");
});

test("a restarted server can replace the ticket that existed before Match Found disconnected", t => {
  const f = fixture(); t.after(() => f.client.finish());
  f.client.start(profile); f.connect();
  const requestId = f.joins[0]!.payload.requestId;
  const found: MatchmakingFound = { requestId, ticketId: "ticket-before-restart", status: "matched", targetPlayers: 4, humansFound: 4, players: [], fillAt: 0, startsAt: Date.now() + 2_500, serverNow: Date.now(), room: { ok: true, roomCode: "OLDROOM" } };
  f.client.found(found);
  f.disconnect(); f.connect();
  const replacement = { requestId, ticketId: "ticket-after-restart", status: "searching" as const, targetPlayers: 4, humansFound: 1, players: [], fillAt: Date.now() + 10_000, serverNow: Date.now() };
  f.joins[1]!.ack({ ok: true, update: replacement });
  assert.equal(f.state()!.phase, "searching");
  assert.equal(f.state()!.update?.ticketId, "ticket-after-restart");
  assert.equal(f.state()!.found, undefined, "the removed room must not remain attached to the replacement search");
});

test("a recovered online rematch joins after its profile is rehydrated", t => {
  const f = fixture(); t.after(() => f.client.finish());
  f.client.resumeRematch("recovered-rematch");
  f.connect();
  assert.equal(f.joins.length, 0, "a restored screen must not send an untrusted placeholder identity");
  f.client.prepare(profile);
  assert.equal(f.joins.length, 1);
  assert.equal(f.joins[0]!.payload.requestId, "recovered-rematch");
  assert.equal(f.joins[0]!.payload.sessionId, profile.sessionId);
});

test("Match Found becomes recoverable if authoritative play never starts", async t => {
  const f = fixture({ matchStartGraceMs: 5 }); t.after(() => f.client.finish());
  f.client.start(profile); f.connect();
  const now = Date.now();
  const found: MatchmakingFound = { requestId: f.joins[0]!.payload.requestId, ticketId: "stalled-ticket", status: "matched", targetPlayers: 4, humansFound: 1, players: [], fillAt: 0, startsAt: now, serverNow: now, room: { ok: true, roomCode: "STALLED" } };
  f.client.found(found);
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(f.state()!.phase, "error");
  assert.match(f.state()!.error!, /did not start/i);
});
