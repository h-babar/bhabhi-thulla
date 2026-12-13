import assert from "node:assert/strict";
import test from "node:test";
import { spawn } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { io, type Socket } from "socket.io-client";
import { isCardPlayableForState, type ClientToServerEvents, type ServerToClientEvents, type PublicGameState, type MatchmakingResponse, type RoomJoinResponse, type BasicResponse } from "@getaway-cards/shared";

async function until(condition: () => boolean, timeout = 15_000): Promise<void> {
  const end = Date.now() + timeout;
  while (!condition()) {
    if (Date.now() >= end) throw new Error("Timed out waiting for network state");
    await new Promise(resolve => setTimeout(resolve, 20));
  }
}

test("separate real network clients share one match, private hands, plays, cleanup, recovery, and private-room regression", { timeout: 90_000 }, async t => {
  const directory = await mkdtemp(join(tmpdir(), "bhabhi-network-"));
  const child = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    env: { ...process.env, PORT: "0", SQLITE_PATH: join(directory, "test.sqlite"), SEED_DEMO: "false", ONLINE_BOT_FILL_DELAY_MS: "10000", ONLINE_MATCH_COUNTDOWN_MS: "100" },
    stdio: ["ignore", "pipe", "pipe"], windowsHide: true
  });
  const clients: Socket<ServerToClientEvents, ClientToServerEvents>[] = [];
  t.after(() => { for (const client of clients) client.disconnect(); child.kill(); });
  let output = "";
  child.stdout.on("data", chunk => { output += String(chunk); });
  child.stderr.on("data", chunk => { output += String(chunk); });
  await until(() => /listening on http:\/\/localhost:(\d+)/.test(output) || child.exitCode !== null, 45_000);
  const port = output.match(/listening on http:\/\/localhost:(\d+)/)?.[1];
  assert.ok(port, output);
  const states = new Map<number, PublicGameState>();
  for (let i = 0; i < 4; i++) {
    const client: Socket<ServerToClientEvents, ClientToServerEvents> = io(`http://localhost:${port}`, { transports: ["websocket"], forceNew: true, reconnection: false });
    client.on("room:state", state => states.set(i, state));
    clients.push(client);
  }
  await until(() => clients.every(c => c.connected));
  const payload = (i: number) => ({ username: `Network Human ${i}`, avatar: "Aero", guestId: `network-${i}`, sessionId: `network-session-${i}`, requestId: `network-request-${i}`, protocolVersion: 1 });
  const joinQueue = (i: number) => new Promise<MatchmakingResponse>(resolve => clients[i]!.emit("matchmaking:join", payload(i), resolve));
  const first = await joinQueue(0);
  assert.equal(first.update?.humansFound, 1);
  const whileSearching = await new Promise<RoomJoinResponse>(resolve => clients[0]!.emit("room:create", payload(0), resolve));
  assert.equal(whileSearching.ok, false, "a searching player cannot create a second room");
  const cancelled = await new Promise<MatchmakingResponse>(resolve => clients[0]!.emit("matchmaking:leave", { requestId: payload(0).requestId, ticketId: first.update!.ticketId }, resolve));
  assert.equal(cancelled.update?.status, "cancelled");
  const again = await joinQueue(0);
  assert.notEqual(again.update?.ticketId, first.update?.ticketId);
  for (let i = 1; i < 4; i++) assert.equal((await joinQueue(i)).ok, true);
  await until(() => states.size === 4 && [...states.values()].every(s => s.status === "playing"));
  const roomCode = states.get(0)!.roomCode;
  assert.equal(new Set([...states.values()].map(s => s.roomCode)).size, 1);
  const initialMatchId = states.get(0)!.matchId;
  for (let i = 0; i < 4; i++) {
    const state = states.get(i)!;
    assert.equal(state.players.length, 4);
    assert.equal(state.players.filter(p => p.isBot).length, 0);
    assert.equal(state.players.filter(p => p.hand).length, 1);
    assert.equal(state.players.find(p => p.isYou)!.id, `network-${i}`);
    assert.equal(state.players.find(p => p.isYou)!.hand!.length, 13);
    assert.ok(state.players.every(p => !("sessionId" in p) && !("profileId" in p)));
  }
  const totalCards = [...states.values()].flatMap(s => s.players.find(p => p.isYou)!.hand!.map(c => c.id));
  assert.equal(new Set(totalCards).size, 52);
  await until(() => Date.now() >= states.get(0)!.dealEndsAt!);
  for (let move = 0; move < 4; move++) {
    const current = states.get(0)!;
    if (current.lastTrick) break;
    const actor = Number(current.activePlayerId!.split("-").at(-1));
    const view = states.get(actor)!;
    const hand = view.players.find(p => p.isYou)!.hand!;
    const card = hand.find(c => isCardPlayableForState(view, hand, c))!;
    const response = await new Promise<{ ok: boolean; error?: string }>(resolve => clients[actor]!.emit("playCard", { roomCode, cardId: card.id, turnId: view.turnId }, resolve));
    assert.equal(response.ok, true, response.error);
    await until(() => [...states.values()].every(s => s.trick.some(p => p.card.id === card.id) || Boolean(s.lastTrick?.plays.some(p => p.card.id === card.id))));
  }
  assert.ok(states.get(0)!.lastTrick);
  assert.equal(new Set([...states.values()].map(s => s.lastTrick!.id)).size, 1);
  const startsAt = states.get(0)!.turnStartedAt!;
  assert.ok(startsAt >= states.get(0)!.lastTrick!.resolvedAt + 5_200);
  await until(() => [...states.values()].every(s => !s.lastTrick), 10_000);
  assert.ok([...states.values()].every(s => s.turnDeadline! - s.turnStartedAt! === 20_000));
  const savedHand = states.get(0)!.players.find(p => p.isYou)!.hand!;
  clients[0]!.disconnect();
  await until(() => states.get(1)!.players.find(p => p.id === "network-0")!.connectionState === "disconnected");
  clients[0]!.connect();
  await until(() => clients[0]!.connected);
  const rejoined = await new Promise<MatchmakingResponse>(resolve => clients[0]!.emit("matchmaking:join", { ...payload(0), requestId: "reconnect-request" }, resolve));
  assert.equal(rejoined.found?.room.roomCode, roomCode);
  assert.equal(rejoined.found?.room.state?.matchId, initialMatchId);
  assert.deepEqual(rejoined.found?.room.state?.players.find(p => p.isYou)!.hand, savedHand);
  const control = await new Promise<{ ok: boolean }>(resolve => clients[0]!.emit("player:takeControl", { roomCode }, resolve));
  assert.equal(control.ok, true);

  const whilePlaying = await new Promise<RoomJoinResponse>(resolve => clients[0]!.emit("room:create", payload(0), resolve));
  assert.equal(whilePlaying.ok, false, "an active online seat protects against a second room");
  for (const i of [0, 1]) {
    const quit = await new Promise<BasicResponse>(resolve => clients[i]!.emit("room:quit", { roomCode, replaceWithBot: false }, resolve));
    assert.equal(quit.ok, true);
  }
  const privateRoom = await new Promise<RoomJoinResponse>(resolve => clients[0]!.emit("room:create", { ...payload(0), visibility: "private", settings: { maxPlayers: 2 } }, resolve));
  assert.equal(privateRoom.ok, true, privateRoom.error);
  assert.notEqual(privateRoom.roomCode, roomCode);
  const friend = await new Promise<RoomJoinResponse>(resolve => clients[1]!.emit("room:join", { ...payload(1), roomCode: privateRoom.roomCode! }, resolve));
  assert.equal(friend.ok, true, friend.error);
  const ready = await new Promise<BasicResponse>(resolve => clients[1]!.emit("playerReady", { roomCode: privateRoom.roomCode!, ready: true }, resolve));
  assert.equal(ready.ok, true);
  const started = await new Promise<BasicResponse>(resolve => clients[0]!.emit("startGame", { roomCode: privateRoom.roomCode! }, resolve));
  assert.equal(started.ok, true, started.error);
  await until(() => [0, 1].every(i => states.get(i)?.roomCode === privateRoom.roomCode && states.get(i)?.status === "playing"));
  for (const i of [0, 1]) {
    const state = states.get(i)!;
    assert.equal(state.players.length, 2, "private room player count remains configurable");
    assert.notEqual(state.roomMode, "online_quick_match");
    assert.equal(state.players.filter(p => p.hand).length, 1);
    assert.equal(state.players.find(p => p.isYou)!.hand!.length, 26);
  }
});

test("real socket clients receive one- and two-human bot-filled matches with private hands and synchronized bot actions", { timeout: 75_000 }, async t => {
  const directory = await mkdtemp(join(tmpdir(), "bhabhi-bot-network-"));
  const child = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    env: { ...process.env, PORT: "0", SQLITE_PATH: join(directory, "test.sqlite"), SEED_DEMO: "false", ONLINE_BOT_FILL_DELAY_MS: "1000", ONLINE_MATCH_COUNTDOWN_MS: "50" },
    stdio: ["ignore", "pipe", "pipe"], windowsHide: true
  });
  const clients: Socket<ServerToClientEvents, ClientToServerEvents>[] = [];
  t.after(() => { for (const client of clients) client.disconnect(); child.kill(); });
  let output = "";
  child.stdout.on("data", chunk => { output += String(chunk); });
  child.stderr.on("data", chunk => { output += String(chunk); });
  await until(() => /listening on http:\/\/localhost:(\d+)/.test(output) || child.exitCode !== null, 45_000);
  const port = output.match(/listening on http:\/\/localhost:(\d+)/)?.[1];
  assert.ok(port, output);

  const states = new Map<number, PublicGameState>();
  const observedBotCards = new Map<number, Set<string>>([[0, new Set()], [1, new Set()]]);
  for (let i = 0; i < 2; i++) {
    const client: Socket<ServerToClientEvents, ClientToServerEvents> = io(`http://localhost:${port}`, { transports: ["websocket"], forceNew: true, reconnection: false });
    client.on("room:state", state => {
      states.set(i, state);
      const botIds = new Set(state.players.filter(player => player.isBot).map(player => player.id));
      const plays = [...state.trick, ...(state.lastTrick?.plays ?? [])];
      for (const play of plays) if (botIds.has(play.playerId)) observedBotCards.get(i)!.add(play.card.id);
    });
    clients.push(client);
  }
  await until(() => clients.every(client => client.connected));

  const payload = (i: number, requestId: string) => ({
    username: `Bot Fill Human ${i}`,
    avatar: "Aero",
    guestId: `bot-fill-${i}`,
    sessionId: `bot-fill-session-${i}`,
    requestId,
    protocolVersion: 1
  });
  const joinQueue = (i: number, requestId: string) => new Promise<MatchmakingResponse>(resolve => clients[i]!.emit("matchmaking:join", payload(i, requestId), resolve));

  const solo = await joinQueue(0, "solo-request");
  assert.equal(solo.update?.humansFound, 1);
  await until(() => states.get(0)?.status === "playing" && states.get(0)?.players.some(player => player.id === "bot-fill-0"));
  const soloState = states.get(0)!;
  const soloRoom = soloState.roomCode;
  assert.equal(soloState.roomMode, "online_quick_match");
  assert.equal(soloState.players.length, 4);
  assert.equal(soloState.players.filter(player => player.isBot).length, 3);
  assert.equal(soloState.players.filter(player => player.hand).length, 1, "the only socket receives only its private hand");
  assert.equal(soloState.players.find(player => player.isYou)!.hand!.length, 13);
  assert.ok(soloState.players.filter(player => player.isBot).every(player => player.accountType === "bot" && player.isBot));
  const soloQuit = await new Promise<BasicResponse>(resolve => clients[0]!.emit("room:quit", { roomCode: soloRoom, replaceWithBot: false }, resolve));
  assert.equal(soloQuit.ok, true);

  const first = await joinQueue(0, "pair-request-0");
  const second = await joinQueue(1, "pair-request-1");
  assert.equal(first.update?.humansFound, 1);
  assert.equal(second.update?.humansFound, 2);
  await until(() => [0, 1].every(i => states.get(i)?.status === "playing" && states.get(i)?.roomCode !== soloRoom));
  const roomCode = states.get(0)!.roomCode;
  assert.equal(states.get(1)!.roomCode, roomCode);
  for (let i = 0; i < 2; i++) {
    const state = states.get(i)!;
    assert.equal(state.roomMode, "online_quick_match");
    assert.equal(state.players.length, 4);
    assert.equal(state.players.filter(player => player.isBot).length, 2);
    assert.equal(state.players.filter(player => player.hand).length, 1, "each socket receives only its own private hand");
    assert.equal(state.players.find(player => player.isYou)!.hand!.length, 13);
    assert.ok(state.players.every(player => !player.isBot || player.accountType === "bot"));
  }
  const privateCards = [0, 1].flatMap(i => states.get(i)!.players.find(player => player.isYou)!.hand!.map(card => card.id));
  assert.equal(new Set(privateCards).size, 26, "the two private hands do not overlap");

  await until(() => Date.now() >= states.get(0)!.dealEndsAt!);
  for (let move = 0; move < 16; move++) {
    const sharedBotCard = [...observedBotCards.get(0)!].find(cardId => observedBotCards.get(1)!.has(cardId));
    if (sharedBotCard) break;
    const state = states.get(0)!;
    if (state.status !== "playing") break;
    const active = state.players.find(player => player.id === state.activePlayerId)!;
    const previousTurn = state.turnId;
    if (active.isBot) {
      await until(() => states.get(0)?.turnId !== previousTurn || states.get(0)?.status !== "playing", 8_000);
      continue;
    }
    const actor = active.id === "bot-fill-0" ? 0 : 1;
    // Each socket receives its private snapshot separately; wait for the actor's view of this turn.
    await until(() => {
      const view = states.get(actor);
      return view?.roomCode === roomCode && view.status === "playing" && view.turnId === previousTurn && view.activePlayerId === active.id
        && Date.now() >= (view.dealEndsAt ?? 0) + 50;
    });
    const view = states.get(actor)!;
    const hand = view.players.find(player => player.isYou)!.hand!;
    const card = hand.find(candidate => isCardPlayableForState(view, hand, candidate));
    assert.ok(card, "the active human has a legal card");
    const response = await new Promise<BasicResponse>(resolve => clients[actor]!.emit("playCard", { roomCode, cardId: card.id, turnId: view.turnId }, resolve));
    assert.equal(response.ok, true, response.error);
    await until(() => states.get(0)?.turnId !== previousTurn || states.get(0)?.status !== "playing", 5_000);
  }
  const sharedBotCard = [...observedBotCards.get(0)!].find(cardId => observedBotCards.get(1)!.has(cardId));
  assert.ok(sharedBotCard, "both human sockets observed the same authoritative bot card action");
});
