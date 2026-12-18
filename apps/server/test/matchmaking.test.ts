import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { ONLINE_MATCH_PROTOCOL, type GameState, type MatchmakingFound, type MatchmakingUpdate } from "@getaway-cards/shared";
import { MatchmakingService } from "../src/matchmaking.js";
import { RoomManager } from "../src/roomManager.js";

function fixture(t: TestContext, onError: (id: string, requestId: string, error: string) => void = () => assert.fail("Unexpected matchmaking error")) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 10_000 });
  const connected = new Set<string>();
  const found = new Map<string, MatchmakingFound>();
  const updates = new Map<string, MatchmakingUpdate>();
  const states = new Map<string, GameState>();
  const rooms = new RoomManager({ recordSnapshot: state => states.set(state.roomCode, state), deleteRoomSnapshot: code => states.delete(code) }, () => undefined);
  const service = new MatchmakingService(rooms, {
    connected: id => connected.has(id), update: (id, value) => updates.set(id, value),
    found: (id, value) => found.set(id, value), error: onError,
    attach: (id, code, player) => rooms.attachSocket(id, code, player)
  });
  t.after(() => service.dispose());
  const profile = (id: string) => ({ identityId: id, guestId: id, sessionId: `session-${id}`, accountType: "guest" as const, username: `Human ${id}`, avatar: "Aero", profileImageVisibility: "everyone" as const });
  const join = (id: string) => { connected.add(id); return service.join(id, `request-${id}`, ONLINE_MATCH_PROTOCOL, profile(id)); };
  return { connected, found, updates, states, rooms, service, profile, join };
}

for (const humans of [1, 2, 3]) test(`${humans} humans share one timeout then receive exactly ${4 - humans} bots`, t => {
  const f = fixture(t);
  f.join("0");
  t.mock.timers.tick(2_000);
  for (let i = 1; i < humans; i++) f.join(String(i));
  assert.equal(f.updates.get("0")!.humansFound, humans);
  assert.ok(f.updates.get("0")!.players.every(p => !p.isBot));
  t.mock.timers.tick(7_999);
  assert.equal(f.found.size, 0);
  t.mock.timers.tick(1);
  assert.equal(f.found.size, humans);
  const results = [...f.found.values()];
  assert.equal(new Set(results.map(r => r.room.roomCode)).size, 1);
  const game = results[0]!.room.state!;
  assert.equal(game.players.length, 4);
  assert.equal(game.players.filter(p => p.isBot).length, 4 - humans);
  assert.equal(game.status, "lobby");
  t.mock.timers.tick(2_500);
  for (const result of results) {
    const state = f.rooms.getPublicState(result.room.roomCode!, result.room.playerId!)!;
    assert.equal(state.status, "playing");
    assert.equal(state.players.filter(p => p.hand !== undefined).length, 1);
    assert.equal(state.players.find(p => p.isYou)!.hand!.length, 13);
    assert.equal(state.roomMode, "online_quick_match");
    assert.equal(state.turnStartedAt, state.dealEndsAt);
  }
});

test("four humans start immediately; eight humans create two FIFO tables with no duplicate seats", t => {
  const f = fixture(t);
  for (let i = 0; i < 8; i++) f.join(String(i));
  assert.equal(f.found.size, 8);
  assert.equal(new Set([...f.found.values()].map(r => r.room.roomCode)).size, 2);
  assert.deepEqual(f.found.get("0")!.players.map(p => p.username), ["Human 0", "Human 1", "Human 2", "Human 3"]);
  assert.ok([...f.found.values()].every(r => r.humansFound === 4 && r.players.every(p => !p.isBot)));
});

test("the fifth human remains in a fresh FIFO group", t => {
  const f = fixture(t);
  for (let i = 0; i < 5; i++) f.join(String(i));
  assert.equal(f.found.size, 4);
  assert.equal(f.updates.get("4")!.humansFound, 1);
  assert.equal(f.service.isSearching("4"), true);
});

test("duplicate requests are idempotent and another socket cannot queue the same guest", t => {
  const f = fixture(t);
  const first = f.join("a");
  assert.equal(f.join("a").update!.ticketId, first.update!.ticketId);
  f.connected.add("other");
  assert.equal(f.service.join("other", "other-request", 1, f.profile("a")).ok, false);
  assert.equal(f.updates.get("a")!.humansFound, 1);
});

test("one player session cannot occupy two matchmaking seats under different guest IDs", t => {
  const f = fixture(t);
  assert.equal(f.join("a").ok, true);
  f.connected.add("b");
  const duplicateSession = { ...f.profile("b"), sessionId: "session-a" };
  const response = f.service.join("b", "request-b", ONLINE_MATCH_PROTOCOL, duplicateSession);
  assert.equal(response.ok, false);
  assert.match(response.error ?? "", /session is already/i);
  assert.equal(f.updates.get("a")!.humansFound, 1);
  assert.equal(f.service.isSearching("b"), false);
});

test("cancel removes ticket; late cancel cannot undo a reserved match", t => {
  const f = fixture(t);
  const first = f.join("a");
  assert.equal(f.service.leave("a", "request-a", first.update!.ticketId).ok, true);
  const second = f.join("a");
  assert.notEqual(first.update!.ticketId, second.update!.ticketId);
  for (const id of ["b", "c", "d"]) f.join(id);
  assert.equal(f.service.leave("a", "request-a", second.update!.ticketId).found!.room.roomCode, f.found.get("a")!.room.roomCode);
});

test("cancel or retry refreshes a live match and discards a finished Match Found ticket", t => {
  const f = fixture(t);
  for (const id of ["a", "b", "c", "d"]) f.join(id);
  const matched = f.found.get("a")!;
  t.mock.timers.tick(2_500);
  const live = f.service.leave("a", "request-a", matched.ticketId);
  assert.equal(live.found?.room.state?.status, "playing");
  assert.equal(live.found?.serverNow, Date.now());

  f.states.get(matched.room.roomCode!)!.status = "game_over";
  const finished = f.service.leave("a", "request-a", matched.ticketId);
  assert.equal(finished.ok, true);
  assert.equal(finished.found, undefined);
  const fresh = f.join("a");
  assert.equal(fresh.ok, true);
  assert.notEqual(fresh.update?.ticketId, matched.ticketId);
});

test("a vanished matched room is cleaned instead of returning stale Match Found", t => {
  const f = fixture(t);
  for (const id of ["a", "b", "c", "d"]) f.join(id);
  const matched = f.found.get("a")!;
  f.states.get(matched.room.roomCode!)!.status = "game_over";
  for (const id of ["a", "b", "c", "d"]) assert.equal(f.rooms.quitRoom(matched.room.roomCode!, id, false).ok, true);
  assert.equal(f.rooms.getPublicState(matched.room.roomCode!), undefined);
  const response = f.service.leave("a", "request-a", matched.ticketId);
  assert.equal(response.ok, true);
  assert.equal(response.found, undefined);
});

test("a countdown start exception is reported without escaping the timer callback", t => {
  const errors: Array<{ id: string; requestId: string; error: string }> = [];
  const f = fixture(t, (id, requestId, error) => errors.push({ id, requestId, error }));
  for (const id of ["a", "b", "c", "d"]) f.join(id);
  f.rooms.startOnlineMatch = () => { throw new Error("simulated start failure"); };
  assert.doesNotThrow(() => t.mock.timers.tick(2_500));
  assert.equal(errors.length, 4);
  assert.ok(errors.every(entry => /could not start/i.test(entry.error)));
  const failedRoomCode = f.found.get("a")!.room.roomCode!;
  assert.equal(f.rooms.getPublicState(failedRoomCode), undefined);
  assert.equal(f.service.isSearching("a"), false);
  const retry = f.join("a");
  assert.equal(retry.ok, true);
  assert.equal(retry.update?.humansFound, 1);
  assert.notEqual(retry.update?.ticketId, f.found.get("a")!.ticketId);
});

test("abortOnlineMatch never closes a match that has started playing", t => {
  const f = fixture(t);
  f.join("a");
  t.mock.timers.tick(10_000);
  t.mock.timers.tick(2_500);
  const roomCode = f.found.get("a")!.room.roomCode!;
  assert.equal(f.rooms.getPublicState(roomCode)?.status, "playing");
  assert.equal(f.rooms.abortOnlineMatch(roomCode), false);
  assert.equal(f.rooms.getPublicState(roomCode)?.status, "playing");
});

test("disconnect removes waiting humans, so no ghost or bot-only table is created", t => {
  const f = fixture(t);
  f.join("a"); f.connected.delete("a"); f.service.disconnect("a");
  t.mock.timers.tick(20_000);
  assert.equal(f.found.size, 0);
  assert.equal(f.states.size, 0);
});

test("incompatible versions and active matches are rejected", t => {
  const f = fixture(t);
  f.connected.add("a");
  assert.equal(f.service.join("a", "old", 0, f.profile("a")).ok, false);
  const room = f.rooms.createRoom(f.profile("a"));
  assert.equal(room.ok, true);
  assert.equal(f.join("a").ok, false);
});

test("disconnect after found retains four seats and reconnect restores the same hand", t => {
  const f = fixture(t);
  for (const id of ["a", "b", "c", "d"]) f.join(id);
  const matched = f.found.get("a")!;
  f.connected.delete("a"); f.service.disconnect("a"); f.rooms.disconnectSocket("a");
  t.mock.timers.tick(2_500);
  const before = f.rooms.getPublicState(matched.room.roomCode!, matched.room.playerId!)!;
  assert.equal(before.players.length, 4);
  assert.equal(before.players.find(p => p.isYou)!.controlState, "temporary-bot");
  f.connected.add("a2");
  const resumed = f.service.join("a2", "reconnect", 1, f.profile("a"));
  assert.equal(resumed.found!.room.roomCode, matched.room.roomCode);
  assert.deepEqual(resumed.found!.room.state!.players.find(p => p.isYou)!.hand, before.players.find(p => p.isYou)!.hand);
  assert.equal(f.rooms.takeControl(matched.room.roomCode!, matched.room.playerId!).ok, true);
  const repeated = f.service.join("a2", "reconnect", 1, f.profile("a"));
  assert.equal(repeated.found!.room.state!.players.find(p => p.isYou)!.controlState, "human", "duplicate requests must not put a connected human back into bot control");
});

test("online settings cannot change seat count and full quit leaves a fallback bot", t => {
  const f = fixture(t);
  for (const id of ["a", "b", "c", "d"]) f.join(id);
  const matched = f.found.get("a")!.room;
  assert.equal(f.rooms.updateSettings({ roomCode: matched.roomCode!, settings: { maxPlayers: 2 } }, matched.playerId!).ok, false);
  assert.equal(f.rooms.startGame(matched.roomCode!, matched.playerId!).ok, false);
  assert.equal(f.rooms.quitRoom(matched.roomCode!, matched.playerId!, false).ok, true);
  assert.equal(f.rooms.getPublicState(matched.roomCode!)!.players.length, 4);
  assert.equal(f.rooms.findActiveGame(undefined, "session-a"), undefined);
});

test("a hundred simultaneous humans receive exactly one seat each", t => {
  const f = fixture(t);
  for (let i = 0; i < 100; i++) f.join(String(i));
  assert.equal(f.found.size, 100);
  assert.equal(new Set([...f.found.values()].map(r => r.room.roomCode)).size, 25);
  assert.equal(new Set([...f.found.values()].map(r => r.room.playerId)).size, 100);
  assert.equal([...f.found.keys()].some(id => f.service.isSearching(id)), false);
});

test("one human and fallback bots finish a complete authoritative game with card conservation", t => {
  const f = fixture(t);
  f.join("a"); t.mock.timers.tick(10_000); t.mock.timers.tick(2_500);
  const roomCode = f.found.get("a")!.room.roomCode!;
  f.rooms.setAutoPlay(roomCode, "a", true);
  let sawThulla = false;
  for (let tick = 0; tick < 4_000; tick++) {
    const state = f.states.get(roomCode)!;
    const cards = [...state.players.flatMap(p => p.hand), ...state.trick.map(p => p.card), ...state.discardPile];
    assert.equal(cards.length, 52);
    assert.equal(new Set(cards.map(c => c.id)).size, 52);
    sawThulla ||= Boolean(state.lastTrick?.hasThulla);
    if (state.status === "game_over") {
      assert.ok(state.bhabhiId);
      assert.equal(state.escapeOrder.length, 3);
      assert.equal(state.players.length, 4);
      assert.ok(sawThulla);
      return;
    }
    t.mock.timers.tick(1_000);
  }
  assert.fail("Match did not finish");
});

test("consenting rematch humans search for replacement humans when a seat is empty", t => {
  const f = fixture(t);
  f.rooms.setOnlineRematchHandler(code => f.service.requeueRematch(code));
  for (const id of ["a", "b", "c", "d"]) f.join(id);
  const oldCode = f.found.get("a")!.room.roomCode!;
  f.states.get(oldCode)!.status = "game_over";
  f.rooms.quitRoom(oldCode, "d", false);
  for (const id of ["a", "b", "c"]) assert.equal(f.rooms.requestRematch(oldCode, id).ok, true);
  assert.equal(f.updates.get("a")!.humansFound, 3);
  assert.equal(f.found.get("a")!.room.roomCode, oldCode);
  f.join("e");
  const nextCode = f.found.get("a")!.room.roomCode;
  assert.notEqual(nextCode, oldCode);
  assert.equal(f.found.get("b")!.room.roomCode, nextCode);
  assert.equal(f.found.get("c")!.room.roomCode, nextCode);
  assert.equal(f.found.get("e")!.room.roomCode, nextCode);
  assert.equal(f.found.get("a")!.players.filter(p => p.isBot).length, 0);
});

test("two bot-covered games allow targeted recovery but block a third", t=>{
  const f=fixture(t);
  const codes:string[]=[];
  for (const n of [1,2]) {
    f.connected.add("a");
    const joined=f.service.join("a","new-"+n,ONLINE_MATCH_PROTOCOL,f.profile("a"));
    assert.ok(joined.ok,joined.error);
    t.mock.timers.tick(10000);
    t.mock.timers.tick(2500);
    const room=f.found.get("a")!.room;
    codes.push(room.roomCode!);
    assert.ok(f.rooms.quitRoom(room.roomCode!,room.playerId!,true).ok);
  }
  assert.equal(new Set(codes).size,2);
  assert.equal(f.rooms.findActiveGames(undefined,"session-a").length,2);
  assert.match(f.service.join("a","new-3",ONLINE_MATCH_PROTOCOL,f.profile("a")).error!,/two matches/);
  const restored=f.rooms.rejoinActive({...f.profile("a"),targetRoomCode:codes[0]});
  assert.equal(restored.roomCode,codes[0]);
  assert.equal(restored.state?.players.find(p=>p.isYou)?.isBot,false);
});

test("4, 5 and 6 seat queues fill independently and deal every card",t=>{
 const f=fixture(t);
 for(const n of [4,5,6]){
  const id="seat"+n;
  f.connected.add(id);
  f.service.join(id,"request-"+id,ONLINE_MATCH_PROTOCOL,f.profile(id),0,n);
  assert.equal(f.updates.get(id)?.targetPlayers,n);
 }
 t.mock.timers.tick(10000);
 t.mock.timers.tick(2500);
 for(const n of [4,5,6]){
  const room=f.found.get("seat"+n)!.room;
  const state=f.states.get(room.roomCode!)!;
  assert.equal(state.players.length,n);
  assert.equal(state.status,"playing");
  assert.equal(state.players.reduce((total,p)=>total+p.hand.length,0),52);
 }
});
