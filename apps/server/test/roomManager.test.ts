import {
  applyMove,
  applyTemporaryBotMove,
  applyTimeoutAutoPlay,
  chooseBotMove,
  createGameState,
  createPlayer,
  TRICK_REVIEW_MS,
  TRICK_REVEAL_MS,
  type Card,
  type GameState,
  type TournamentState
} from "@getaway-cards/shared";
import assert from "node:assert/strict";
import test from "node:test";
import { getRoomCleanupPlan, getThullaEvent, RoomManager } from "../src/roomManager.js";

class FakeDatabase {
  readonly deletedRooms: string[] = [];
  readonly snapshots: GameState[] = [];

  recordSnapshot(state: GameState): void {
    this.snapshots.push(state);
  }

  deleteRoomSnapshot(roomCode: string): void {
    this.deletedRooms.push(roomCode);
  }
}

function makeState(): GameState {
  const now = Date.now();
  const player = createPlayer({
    id: "player-1",
    sessionId: "session-1",
    username: "Tester",
    avatar: "Aero"
  }, now);
  return createGameState("ABC123", player, undefined, now);
}

test("classic turns advance anticlockwise around the player array", () => {
  const state = makeState();
  const players = ["north", "east", "south", "west"].map((id) => createPlayer({
    id,
    sessionId: `${id}-session`,
    username: id,
    avatar: "Aero"
  }));
  players.forEach((player, index) => {
    player.hand = [{ id: `${player.id}-heart`, rank: String(index + 2) as Card["rank"], suit: "hearts" }];
  });
  state.players = players;
  state.status = "playing";
  state.activePlayerId = players[0]!.id;
  state.openingLeadRequired = false;
  state.dealEndsAt = undefined;

  const next = applyMove(state, players[0]!.id, { type: "play", cardIds: [players[0]!.hand[0]!.id] });

  assert.equal(state.direction, -1);
  assert.equal(next.activePlayerId, players[3]!.id);
});

function makeTournament(status: TournamentState["status"]): TournamentState {
  const now = Date.now();
  return {
    id: "tournament-1",
    status,
    playerId: "player-1",
    playerNationCode: "GB",
    playerNationName: "United Kingdom",
    difficulty: "normal",
    stageIndex: 0,
    stages: [],
    startedAt: now,
    updatedAt: now
  };
}

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

function makeTimeoutState(): GameState {
  const now = Date.now() - 10_000;
  const human = createPlayer({
    id: "human",
    sessionId: "human-session",
    username: "Ali",
    avatar: "Aero"
  }, now);
  const bot = createPlayer({
    id: "bot",
    username: "Knox Bot",
    avatar: "Aero",
    isBot: true,
    botDifficulty: "normal"
  }, now);
  const cards: Record<string, Card> = {
    low: { id: "low", rank: "2", suit: "hearts" },
    high: { id: "high", rank: "10", suit: "hearts" },
    spare: { id: "spare", rank: "A", suit: "clubs" },
    lead: { id: "lead", rank: "7", suit: "hearts" },
    botSpare: { id: "bot-spare", rank: "4", suit: "clubs" }
  };
  human.hand = [cards.high!, cards.low!, cards.spare!];
  bot.hand = [cards.botSpare!];
  const state = createGameState("AFK123", human, { turnSeconds: 10 }, now);
  state.players.push(bot);
  state.status = "playing";
  state.activePlayerId = human.id;
  state.leadSuit = "hearts";
  state.trickLeaderId = bot.id;
  state.trick = [{ playerId: bot.id, username: bot.username, card: cards.lead!, offSuit: false }];
  state.turnId = "turn-one";
  state.turnStartedAt = now;
  state.turnDeadline = now + 10_000;
  state.turnEndsAt = state.turnDeadline;
  return state;
}

test("first timeout auto-plays the lowest legal card without changing identity", () => {
  const state = makeTimeoutState();
  const next = applyTimeoutAutoPlay(state, "human", 2, Date.now());
  const player = next.players.find((candidate) => candidate.id === "human")!;

  assert.equal(player.hand.some((card) => card.id === "low"), false);
  assert.equal(player.username, "Ali");
  assert.equal(player.isBot, false);
  assert.equal(player.controlState, "auto-play");
  assert.equal(player.consecutiveTimeouts, 1);
  assert.notEqual(next.turnId, state.turnId);
  assert.match(next.history[0]!.message, /Time expired - Auto Play/);
});

test("timeout Dhulla gives the pickup player the most troublesome legal card", () => {
  const state = makeTimeoutState();
  const human = state.players.find((player) => player.id === "human")!;
  const bot = state.players.find((player) => player.id === "bot")!;
  human.hand = [
    { id: "small-dhulla", rank: "2", suit: "spades" },
    { id: "dangerous-dhulla", rank: "A", suit: "clubs" }
  ];
  bot.hand.push({ id: "bot-club", rank: "6", suit: "clubs" });

  const next = applyTimeoutAutoPlay(state, human.id, 2, Date.now());
  const punished = next.players.find((player) => player.id === bot.id)!;

  assert.equal(punished.hand.some((card) => card.id === "dangerous-dhulla"), true);
  assert.equal(next.lastTrick?.hasThulla, true);
  assert.equal(next.lastTrick?.pickedUpById, bot.id);
  assert.equal(next.recentPickup?.leadSuit, "hearts");
});

test("resolved Dhulla creates one authoritative receiver-aware event", () => {
  const state = makeTimeoutState();
  const human = state.players.find((player) => player.id === "human")!;
  human.hand = [
    { id: "forced-thulla", rank: "A", suit: "clubs" },
    { id: "spare-thulla", rank: "2", suit: "spades" }
  ];
  const next = applyTimeoutAutoPlay(state, "human", 2, Date.now());
  const event = getThullaEvent(state.roomCode, state, next);

  assert.equal(event?.roomId, state.roomCode);
  assert.equal(event?.turnId, state.turnId);
  assert.equal(event?.giverPlayerId, "human");
  assert.equal(event?.receiverPlayerId, "bot");
  assert.match(event?.eventId ?? "", /^thulla:AFK123:/);
  assert.equal(getThullaEvent(state.roomCode, next, next), undefined);
});

test("bots avoid leading the suit that just caused their Dhulla pickup", () => {
  const state = makeTimeoutState();
  const bot = state.players.find((player) => player.id === "bot")!;
  bot.hand = [
    { id: "trouble-heart", rank: "4", suit: "hearts" },
    { id: "fresh-club", rank: "6", suit: "clubs" }
  ];
  state.activePlayerId = bot.id;
  state.trick = [];
  state.leadSuit = undefined;
  state.trickLeaderId = undefined;
  state.openingLeadRequired = false;
  state.recentPickup = {
    playerId: bot.id,
    cardIds: ["trouble-heart"],
    leadSuit: "hearts",
    at: Date.now()
  };

  const move = chooseBotMove(state, bot.id, "hard");
  assert.equal(move.type, "play");
  assert.deepEqual(move.type === "play" ? move.cardIds : [], ["fresh-club"]);
});

test("a bot remembers its troublesome suit after another player picks up", () => {
  const state = makeTimeoutState();
  const bot = state.players.find((player) => player.id === "bot")!;
  bot.hand = [
    { id: "trouble-heart", rank: "A", suit: "hearts" },
    { id: "fresh-club", rank: "2", suit: "clubs" }
  ];
  bot.botAvoidSuit = "hearts";
  state.activePlayerId = bot.id;
  state.trick = [];
  state.leadSuit = undefined;
  state.trickLeaderId = undefined;
  state.openingLeadRequired = false;
  state.recentPickup = {
    playerId: "human",
    cardIds: [],
    leadSuit: "diamonds",
    at: Date.now()
  };

  const move = chooseBotMove(state, bot.id, "hard");
  assert.equal(move.type, "play");
  assert.deepEqual(move.type === "play" ? move.cardIds : [], ["fresh-club"]);
});

test("second consecutive timeout enables temporary bot control on the human seat", () => {
  const state = makeTimeoutState();
  state.players[0]!.consecutiveTimeouts = 1;
  state.players[0]!.missedTurnStreak = 1;
  const next = applyTimeoutAutoPlay(state, "human", 2, Date.now());
  const player = next.players.find((candidate) => candidate.id === "human")!;

  assert.equal(player.controlState, "temporary-bot");
  assert.equal(player.consecutiveTimeouts, 2);
  assert.equal(player.sessionId, "human-session");
  assert.equal(player.isBot, false);
  assert.match(next.history[0]!.message, /temporarily taken over/);
});

test("temporary bot moves preserve the human seat control and reliability state", () => {
  const state = makeTimeoutState();
  const player = state.players[0]!;
  player.controlState = "temporary-bot";
  player.connectionState = "afk";
  player.consecutiveTimeouts = 2;
  player.missedTurnStreak = 2;
  const next = applyTemporaryBotMove(
    state,
    player.id,
    { type: "play", cardIds: ["low"] },
    Date.now()
  );
  const updated = next.players.find((candidate) => candidate.id === player.id)!;

  assert.equal(updated.controlState, "temporary-bot");
  assert.equal(updated.connectionState, "afk");
  assert.equal(updated.consecutiveTimeouts, 2);
  assert.equal(updated.username, "Ali");
});

test("explicit Auto Play stays enabled through repeated turns and trick cleanup", () => {
  let state = makeTimeoutState();
  const human = state.players[0]!;
  const bot = state.players[1]!;
  human.hand = (["2", "4", "6", "8", "J", "K"] as Card["rank"][]).map((rank) => ({ id: `human-${rank}`, rank, suit: "hearts" }));
  bot.hand = (["3", "5", "7", "9", "10", "Q"] as Card["rank"][]).map((rank) => ({ id: `bot-${rank}`, rank, suit: "hearts" }));
  human.autoPlayEnabled = true;
  human.controlState = "auto-play";
  state.trick = [];
  state.leadSuit = undefined;
  state.trickLeaderId = undefined;
  let automatedTurns = 0;
  let now = Date.now();

  for (let turn = 0; turn < 8; turn += 1) {
    now = Math.max(now + 100, (state.lastTrick?.resolvedAt ?? 0) + TRICK_REVEAL_MS + 100);
    const actor = state.players.find((player) => player.id === state.activePlayerId)!;
    const move = chooseBotMove(state, actor.id, "normal");
    state = actor.isBot ? applyMove(state, actor.id, move, now) : applyTemporaryBotMove(state, actor.id, move, now);
    if (!actor.isBot) automatedTurns += 1;
    const controlled = state.players.find((player) => player.id === human.id)!;
    assert.equal(controlled.autoPlayEnabled, true);
    assert.equal(controlled.controlState, "auto-play");
    assert.equal(controlled.reliability.turnTimeouts, 0);
  }
  assert.equal(automatedTurns, 4);
});

test("Take Control cancels a scheduled Auto Play move", async () => {
  const db = new FakeDatabase();
  const manager = new RoomManager(db, () => undefined, () => undefined, { botActionDelayMs: 250, reconnectGraceMs: 1 });
  const created = manager.createRoom({ username: "Human", avatar: "Aero" });
  const state = db.snapshots.at(-1)!;
  const human = state.players[0]!;
  human.hand = [{ id: "manual-card", rank: "4", suit: "hearts" }, { id: "spare", rank: "7", suit: "clubs" }];
  state.players.push(createPlayer({ id: "opponent", username: "Opponent", avatar: "Aero", isBot: true }));
  state.players[1]!.hand = [{ id: "bot-card", rank: "6", suit: "hearts" }, { id: "bot-spare", rank: "8", suit: "clubs" }];
  state.status = "playing";
  state.activePlayerId = human.id;
  state.turnId = "take-control-turn";
  state.turnDeadline = Date.now() + 10_000;

  try {
    assert.equal(manager.setAutoPlay(created.roomCode!, human.id, true).ok, true);
    assert.equal(manager.takeControl(created.roomCode!, human.id, state.turnId).ok, true);
    await wait(320);
    const resumed = manager.getPublicState(created.roomCode!, human.id)!;
    const player = resumed.players.find((candidate) => candidate.id === human.id)!;
    assert.equal(player.autoPlayEnabled, false);
    assert.equal(player.controlState, "human");
    assert.equal(player.handCount, 2);
    assert.equal(resumed.trick.length, 0);
  } finally {
    manager.quitRoom(created.roomCode!, "opponent", false);
    manager.quitRoom(created.roomCode!, human.id, false);
    await wait(15);
  }
});

test("a resolved trick reserves three seconds to review and a full turn after cleanup", () => {
  const state = makeTimeoutState();
  const now = Date.now();
  const resolved = applyMove(state, "human", { type: "play", cardIds: ["high"] }, now);
  assert.equal(TRICK_REVIEW_MS, 3_000);
  assert.equal(resolved.lastTrick?.plays.length, 2);
  assert.equal(resolved.turnStartedAt, now + TRICK_REVEAL_MS);
  assert.equal(resolved.turnDeadline! - resolved.turnStartedAt!, state.settings.turnSeconds * 1_000);
  const move = chooseBotMove(resolved, resolved.activePlayerId!, "normal");
  assert.throws(() => applyMove(resolved, resolved.activePlayerId!, move, now + TRICK_REVIEW_MS), /trick|table|clearing/i);
  assert.doesNotThrow(() => applyMove(resolved, resolved.activePlayerId!, move, resolved.turnStartedAt!));
});

test("Take Control during cleanup preserves the next player's full turn timer", async () => {
  const db = new FakeDatabase();
  const manager = new RoomManager(db, () => undefined, () => undefined, { reconnectGraceMs: 1 });
  const created = manager.createRoom({ username: "Human", avatar: "Aero" });
  const room = db.snapshots.at(-1)!;
  const fixture = makeTimeoutState();
  fixture.players[0]!.id = created.playerId!;
  fixture.activePlayerId = created.playerId;
  const now = Date.now();
  const resolved = applyMove(fixture, created.playerId!, { type: "play", cardIds: ["high"] }, now);
  Object.assign(room, resolved, { roomCode: created.roomCode, hostId: created.playerId });
  try {
    assert.equal(manager.takeControl(created.roomCode!, created.playerId!).ok, true);
    const resumed = manager.getPublicState(created.roomCode!, created.playerId!)!;
    assert.equal(resumed.turnStartedAt, now + TRICK_REVEAL_MS);
    assert.equal(resumed.turnDeadline! - resumed.turnStartedAt!, fixture.settings.turnSeconds * 1_000);
  } finally {
    manager.quitRoom(created.roomCode!, "bot", false);
    manager.quitRoom(created.roomCode!, created.playerId!, false);
    await wait(15);
  }
});

test("completed matches receive a short cleanup window", () => {
  const state = makeState();
  state.status = "game_over";

  assert.deepEqual(getRoomCleanupPlan(state, { matchResultsMs: 250 }), {
    delayMs: 250,
    reason: "match_complete",
    message: "Match complete. The room closed automatically."
  });
});

test("all human players accept a rematch in the same room", async () => {
  const db = new FakeDatabase();
  const manager = new RoomManager(db, () => undefined, () => undefined, {
    matchResultsMs: 5,
    reconnectGraceMs: 5
  });
  const host = manager.createRoom({ username: "Host", avatar: "Aero", settings: { maxPlayers: 2 } });
  const guest = manager.joinRoom({ roomCode: host.roomCode!, username: "Guest", avatar: "Bolt" });
  const completed = db.snapshots.at(-1)!;
  const originalMatchId = completed.matchId;
  completed.status = "game_over";
  completed.championId = host.playerId;
  completed.updatedAt = Date.now();

  const requested = manager.requestRematch(host.roomCode!, host.playerId!);
  const invitation = manager.getPublicState(host.roomCode!, host.playerId!)?.rematch;

  assert.equal(requested.ok, true);
  assert.equal(invitation?.requestedById, host.playerId);
  assert.deepEqual(invitation?.acceptedPlayerIds, [host.playerId]);
  assert.equal(invitation?.requiredPlayerIds.length, 2);

  const accepted = manager.requestRematch(host.roomCode!, guest.playerId!);
  const restarted = manager.getPublicState(host.roomCode!, host.playerId!);

  assert.equal(accepted.ok, true);
  assert.equal(restarted?.roomCode, host.roomCode);
  assert.equal(restarted?.status, "playing");
  assert.equal(restarted?.round, 1);
  assert.equal(restarted?.rematch, undefined);
  assert.notEqual(restarted?.matchId, originalMatchId);
  assert.deepEqual(restarted?.players.map((player) => player.id), [host.playerId, guest.playerId]);

  manager.quitRoom(host.roomCode!, guest.playerId!, false);
  manager.quitRoom(host.roomCode!, host.playerId!, false);
  await wait(15);
});

test("an active tournament stage remains available for progression", () => {
  const state = makeState();
  state.status = "game_over";
  state.tournament = makeTournament("active");

  assert.equal(getRoomCleanupPlan(state), undefined);
});

test("an abandoned room is hidden immediately and then deleted", async () => {
  const db = new FakeDatabase();
  const closed: string[] = [];
  const manager = new RoomManager(
    db,
    () => undefined,
    (payload) => closed.push(payload.reason),
    { reconnectGraceMs: 20 }
  );
  const created = manager.createRoom({ username: "Tester", avatar: "Aero", visibility: "public" });

  assert.equal(created.ok, true);
  manager.attachSocket("socket-1", created.roomCode!, created.playerId!);
  manager.disconnectSocket("socket-1");

  assert.equal(manager.listRooms().length, 0);
  await wait(50);
  assert.equal(manager.getPublicState(created.roomCode!), undefined);
  assert.deepEqual(db.deletedRooms, [created.roomCode]);
  assert.deepEqual(closed, ["abandoned"]);
});

test("rejoining within the grace window cancels room deletion", async () => {
  const db = new FakeDatabase();
  const manager = new RoomManager(
    db,
    () => undefined,
    () => undefined,
    { reconnectGraceMs: 35 }
  );
  const created = manager.createRoom({ username: "Tester", avatar: "Aero", visibility: "public" });

  manager.attachSocket("socket-1", created.roomCode!, created.playerId!);
  manager.disconnectSocket("socket-1");
  await wait(10);

  const rejoined = manager.joinRoom({
    roomCode: created.roomCode!,
    sessionId: created.sessionId,
    username: "Tester",
    avatar: "Aero"
  });
  manager.attachSocket("socket-2", rejoined.roomCode!, rejoined.playerId!);

  await wait(55);
  assert.equal(rejoined.ok, true);
  assert.ok(manager.getPublicState(created.roomCode!));
  assert.deepEqual(db.deletedRooms, []);
  assert.equal(manager.listRooms().length, 1);
});

test("disconnecting an old socket keeps a player with another socket online", () => {
  const db = new FakeDatabase();
  const manager = new RoomManager(db, () => undefined);
  const created = manager.createRoom({ username: "Tester", avatar: "Aero", visibility: "public" });

  manager.attachSocket("socket-old", created.roomCode!, created.playerId!);
  manager.attachSocket("socket-new", created.roomCode!, created.playerId!);
  manager.disconnectSocket("socket-old");

  assert.equal(manager.listRooms().length, 1);
  assert.equal(
    manager.getPublicState(created.roomCode!, created.playerId!)?.players[0]?.connected,
    true
  );
});

test("disconnect reserves the human seat under temporary bot control", () => {
  const db = new FakeDatabase();
  const manager = new RoomManager(db, () => undefined, () => undefined, {
    playerReconnectGraceMs: 120_000,
    reconnectGraceMs: 5
  });
  const created = manager.createRoom({ username: "Ali", avatar: "Aero" });
  manager.attachSocket("socket-1", created.roomCode!, created.playerId!);
  manager.disconnectSocket("socket-1");

  const player = manager.getPublicState(created.roomCode!, created.playerId!)?.players[0];
  assert.equal(player?.connected, false);
  assert.equal(player?.connectionState, "disconnected");
  assert.equal(player?.controlState, "temporary-bot");
  assert.ok((player?.reconnectDeadline ?? 0) > Date.now());
});

test("registered players can recover an active seat from another device", async () => {
  const db = new FakeDatabase();
  const manager = new RoomManager(db, () => undefined, () => undefined, {
    reconnectGraceMs: 100,
    matchResultsMs: 5
  });
  const created = manager.createRoom({
    username: "Ali",
    avatar: "Aero",
    accountType: "registered",
    identityId: "profile-ali",
    profileId: "profile-ali"
  });
  manager.addBot({ roomCode: created.roomCode!, difficulty: "normal" }, created.playerId!);
  manager.startGame(created.roomCode!, created.playerId!);
  manager.attachSocket("laptop", created.roomCode!, created.playerId!);
  manager.disconnectSocket("laptop");

  const active = manager.findActiveGame("profile-ali");
  assert.equal(active?.roomCode, created.roomCode);

  const rejoined = manager.rejoinActive({
    username: "Ali",
    avatar: "Aero",
    accountType: "registered",
    identityId: "profile-ali",
    profileId: "profile-ali"
  });
  manager.attachSocket("phone", rejoined.roomCode!, rejoined.playerId!);
  const player = rejoined.state?.players.find((candidate) => candidate.isYou);

  assert.equal(rejoined.ok, true);
  assert.equal(player?.connectionState, "reconnecting");
  assert.equal(player?.controlState, "temporary-bot");
  assert.equal(player?.username, "Ali");
  assert.equal(manager.getSocketSeat("laptop"), undefined);
  assert.equal(manager.getSocketSeat("phone")?.participantId, created.playerId);

  const tookControl = manager.takeControl(created.roomCode!, created.playerId!, rejoined.state?.turnId);
  const controlledPlayer = manager.getPublicState(created.roomCode!, created.playerId!)?.players.find(
    (candidate) => candidate.isYou
  );
  assert.equal(tookControl.ok, true);
  assert.equal(controlledPlayer?.controlState, "human");
  assert.equal(controlledPlayer?.connectionState, "online");
  manager.quitRoom(created.roomCode!, created.playerId!, false);
  await wait(15);
});

test("guests can rejoin a protected seat and automatically take control", () => {
  const manager = new RoomManager(new FakeDatabase(), () => undefined);
  const created = manager.createRoom({
    username: "Guest",
    avatar: "Aero",
    accountType: "guest",
    identityId: "guest-player",
    sessionId: "guest-session",
    settings: { maxPlayers: 2 }
  });
  manager.addBot(
    { roomCode: created.roomCode!, difficulty: "normal" },
    created.playerId!
  );
  manager.startGame(created.roomCode!, created.playerId!);

  const protectedSeat = manager.quitRoom(created.roomCode!, created.playerId!, true);
  const active = manager.findActiveGame(undefined, "guest-session");
  assert.equal(protectedSeat.stayedAsSpectator, true);
  assert.equal(active?.roomCode, created.roomCode);

  const rejoined = manager.rejoinActive({
    username: "Guest",
    avatar: "Aero",
    accountType: "guest",
    identityId: "guest-player",
    sessionId: "guest-session"
  });
  const restored = rejoined.state?.players.find((player) => player.isYou);
  assert.equal(rejoined.ok, true);
  assert.equal(restored?.id, created.playerId);
  assert.equal(restored?.isBot, false);
  assert.equal(restored?.controlState, "human");
  assert.equal(rejoined.state?.spectators.length, 0);
  manager.quitRoom(created.roomCode!, rejoined.playerId!, false);
  const remaining = manager.getPublicState(created.roomCode!)?.players[0];
  if (remaining) manager.quitRoom(created.roomCode!, remaining.id, false);
});

test("registered players reclaim a protected seat with a new device session", () => {
  const manager = new RoomManager(new FakeDatabase(), () => undefined);
  const created = manager.createRoom({
    username: "Ali",
    avatar: "Aero",
    accountType: "registered",
    identityId: "profile-ali",
    profileId: "profile-ali",
    sessionId: "old-device-session",
    settings: { maxPlayers: 2 }
  });
  manager.addBot({ roomCode: created.roomCode!, difficulty: "normal" }, created.playerId!);
  manager.startGame(created.roomCode!, created.playerId!);
  manager.quitRoom(created.roomCode!, created.playerId!, true);

  const rejoined = manager.rejoinActive({
    username: "Ali",
    avatar: "Aero",
    accountType: "registered",
    identityId: "profile-ali",
    profileId: "profile-ali",
    sessionId: "new-device-session"
  });
  assert.equal(rejoined.ok, true);
  assert.equal(rejoined.state?.players.find((player) => player.isYou)?.isBot, false);
  assert.equal(rejoined.state?.spectators.length, 0);

  manager.quitRoom(created.roomCode!, rejoined.playerId!, false);
  const remaining = manager.getPublicState(created.roomCode!)?.players[0];
  if (remaining) manager.quitRoom(created.roomCode!, remaining.id, false);
});

test("fully quitting removes the game from recovery", () => {
  const manager = new RoomManager(new FakeDatabase(), () => undefined);
  const created = manager.createRoom({
    username: "Guest",
    avatar: "Aero",
    accountType: "guest",
    identityId: "guest-player",
    sessionId: "finished-session"
  });
  manager.addBot({ roomCode: created.roomCode!, difficulty: "normal" }, created.playerId!);
  manager.quitRoom(created.roomCode!, created.playerId!, false);

  assert.equal(manager.findActiveGame(undefined, "finished-session"), undefined);
  assert.equal(manager.rejoinActive({
    username: "Guest",
    avatar: "Aero",
    accountType: "guest",
    identityId: "guest-player",
    sessionId: "finished-session"
  }).ok, false);
  const remaining = manager.getPublicState(created.roomCode!)?.players[0];
  if (remaining) manager.quitRoom(created.roomCode!, remaining.id, false);
});

test("quick play is a single-hand match with a compact HUD", async () => {
  const db = new FakeDatabase();
  const manager = new RoomManager(
    db,
    () => undefined,
    () => undefined,
    { reconnectGraceMs: 10 }
  );
  const created = manager.quickPlay({
    username: "Tester",
    avatar: "Aero",
    settings: { targetScore: 8 }
  });

  const quickState = manager.getPublicState(created.roomCode!, created.playerId!);
  assert.equal(quickState?.roomMode, "quick");
  assert.equal(quickState?.settings.targetScore, 1);
  manager.quitRoom(created.roomCode!, created.playerId!, false);
  await wait(25);
  assert.equal(manager.getPublicState(created.roomCode!), undefined);
});

test("the Practice bot-table path starts an isolated two-player easy game", async () => {
  const db = new FakeDatabase();
  const manager = new RoomManager(
    db,
    () => undefined,
    () => undefined,
    { reconnectGraceMs: 10, matchResultsMs: 10, botActionDelayMs: 60_000 }
  );
  const created = manager.playWithBots({
    username: "Practice Player",
    avatar: "Aero",
    identityId: "practice-player",
    sessionId: "practice-session",
    difficulty: "easy",
    botCount: 1,
    settings: { maxPlayers: 2, targetScore: 1, turnSeconds: 30 }
  });

  assert.equal(created.ok, true, created.error);
  const state = manager.getPublicState(created.roomCode!, created.playerId!)!;
  assert.equal(state.roomMode, "bots");
  assert.equal(state.status, "playing");
  assert.equal(state.players.length, 2);
  assert.equal(state.settings.maxPlayers, 2);
  assert.equal(state.settings.turnSeconds, 30);
  assert.equal(state.players.filter((player) => player.isBot).length, 1);
  assert.equal(state.players.find((player) => player.isBot)?.botDifficulty, "easy");
  assert.equal(state.players.filter((player) => player.hand !== undefined).length, 1);
  assert.equal(state.players.find((player) => player.isYou)?.hand?.length, 26);

  manager.quitRoom(created.roomCode!, created.playerId!, false);
  await wait(25);
  assert.equal(manager.getPublicState(created.roomCode!), undefined);
});

test("only public rooms are discoverable while private rooms remain joinable by code", () => {
  const db = new FakeDatabase();
  const manager = new RoomManager(db, () => undefined);
  const privateRoom = manager.createRoom({
    username: "Private Host",
    avatar: "Aero",
    visibility: "private"
  });
  const publicRoom = manager.createRoom({
    username: "Public Host",
    avatar: "Aero",
    visibility: "public"
  });

  manager.attachSocket("private-host", privateRoom.roomCode!, privateRoom.playerId!);
  manager.attachSocket("public-host", publicRoom.roomCode!, publicRoom.playerId!);

  assert.deepEqual(manager.listRooms().map((room) => room.roomCode), [publicRoom.roomCode]);

  const joinedPrivateRoom = manager.joinRoom({
    roomCode: privateRoom.roomCode!,
    username: "Invited Player",
    avatar: "Aero"
  });
  assert.equal(joinedPrivateRoom.ok, true);
  assert.equal(joinedPrivateRoom.roomCode, privateRoom.roomCode);
});

test("a replacement spectator can reclaim their original bot seat", () => {
  const db = new FakeDatabase();
  const manager = new RoomManager(db, () => undefined);
  const created = manager.createRoom({
    username: "Tester",
    avatar: "Aero",
    settings: { maxPlayers: 2 }
  });
  manager.addBot(
    { roomCode: created.roomCode!, difficulty: "normal" },
    created.playerId!
  );

  const replaced = manager.quitRoom(created.roomCode!, created.playerId!, true);
  const spectator = replaced.state?.spectators.find((candidate) => candidate.isYou);
  assert.equal(replaced.stayedAsSpectator, true);
  assert.equal(spectator?.replacedPlayerId, created.playerId);
  assert.equal(
    replaced.state?.players.find((player) => player.id === created.playerId)?.isBot,
    true
  );

  const reclaimed = manager.reclaimBotSeat(created.roomCode!, replaced.playerId!);
  const restoredPlayer = reclaimed.state?.players.find((player) => player.isYou);
  assert.equal(reclaimed.ok, true);
  assert.equal(reclaimed.playerId, created.playerId);
  assert.equal(reclaimed.sessionId, created.sessionId);
  assert.equal(restoredPlayer?.username, "Tester");
  assert.equal(restoredPlayer?.isBot, false);
  assert.equal(reclaimed.state?.spectators.length, 0);
});

test("a protected seat receives the final result but cannot follow the table into a replay", async () => {
  const db = new FakeDatabase();
  const manager = new RoomManager(db, () => undefined, () => undefined, { matchResultsMs: 5, reconnectGraceMs: 5 });
  const host = manager.createRoom({ username:"Host", avatar:"Aero", settings:{ maxPlayers:2 } });
  const code = host.roomCode!;
  const guest = manager.joinRoom({roomCode:code, username:"Away", avatar:"Bolt", sessionId:"away-session"});
  const game = db.snapshots.at(-1)!;
  game.status = "playing";
  const away = manager.quitRoom(code, guest.playerId!, true);
  assert.ok(away.stayedAsSpectator);
  manager.attachSocket("away", code, away.playerId!);
  manager.releaseFinishedSeats(code);
  assert.ok(manager.getSocketSeat("away"));
  game.status = "game_over";
  game.championId = host.playerId;
  assert.equal(manager.getPublicState(code,away.playerId!)?.championId, host.playerId);
  manager.releaseFinishedSeats(code);
  assert.equal(manager.getSocketSeat("away"), undefined);
  assert.equal(manager.getPublicState(code)?.spectators.length,0);
  assert.ok(manager.requestRematch(code,host.playerId!).ok);
  const replay = manager.getPublicState(code)!;
  assert.equal(replay.status,"playing");
  assert.ok(!replay.players.some(p => p.id === guest.playerId || p.username.includes("Away")));
  assert.equal(manager.reclaimBotSeat(code,away.playerId!).ok,false);
  manager.quitRoom(code,host.playerId!,false);
  for (const bot of replay.players.filter(p=>p.isBot)) manager.quitRoom(code,bot.id,false);
  await wait(15);
});

test("public spectators see counts and no private cards or sessions",()=>{
 const db=new FakeDatabase(),manager=new RoomManager(db,()=>undefined);
 const host=manager.createRoom({username:"Host",avatar:"Aero",visibility:"public",settings:{allowSpectators:true,maxPlayers:2}});
 const roomCode=host.roomCode!;
 manager.attachSocket("host",roomCode,host.playerId!);
 manager.addBot({roomCode,difficulty:"normal"},host.playerId!);
 assert.ok(manager.startGame(roomCode,host.playerId!).ok);
 const watcher=manager.joinRoom({username:"Guest",avatar:"Aero",roomCode,asSpectator:true});
 assert.ok(watcher.ok);
 assert.ok(watcher.state!.spectators.some(s=>s.isYou));
 for(const p of watcher.state!.players){
  assert.ok(p.handCount>0);
  assert.equal(p.hand,undefined);
  assert.ok(!("sessionId" in p));
 }
 assert.ok(!("deck" in watcher.state!));
 manager.quitRoom(roomCode,watcher.playerId!);
 manager.quitRoom(roomCode,host.playerId!);
});
