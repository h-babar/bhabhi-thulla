import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";

const socketOptionsSource = readFileSync(new URL("../src/network/nativeSocketOptions.ts", import.meta.url), "utf8");
const socketOptionsModule = await import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(socketOptionsSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
}).outputText).toString("base64")}`);

// Exercise the real store and installed socket callbacks without opening a
// network connection or importing React Native into the Node test process.
const source = readFileSync(new URL("../src/store/gameStore.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
}).outputText;

function room(status = "playing") {
  return {
    roomCode: "ABC123", matchId: "online-match-1", roomMode: "online_quick_match", status,
    settings: { maxPlayers: 4 }, spectators: [],
    players: [{ id: "me", isYou: true, controlState: "human", connectionState: "online" }]
  };
}

function loadStore({ respond, identity, rules = {}, clock = { setTimeout, clearTimeout } } = {}) {
  const storage = new Map();
  const emissions = [];
  const manager = new EventEmitter();
  const socket = new EventEmitter();
  socket.io = manager;
  socket.connected = false;
  socket.connect = () => socket;
  socket.server = (event, ...args) => {
    if (event === "connect") socket.connected = true;
    if (event === "disconnect") socket.connected = false;
    return EventEmitter.prototype.emit.call(socket, event, ...args);
  };
  socket.emit = (event, ...args) => {
    const acknowledge = args.at(-1);
    const request = { event, payload: args[0], acknowledge };
    emissions.push(request);
    if (typeof acknowledge === "function") {
      if (respond) respond(request);
      else acknowledge({ ok: true, state: room(), roomCode: "ABC123", playerId: "me" });
    }
    return socket;
  };
  const create = initializer => {
    let state;
    const listeners = new Set();
    const store = selector => selector(state);
    store.getState = () => state;
    store.setState = patch => {
      const previous = state;
      state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
      for (const listener of listeners) listener(state, previous);
    };
    store.subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
    state = initializer(store.setState, store.getState, store);
    return store;
  };
  const modules = {
    "@react-native-async-storage/async-storage": {
      getItem: async key => storage.get(key) ?? null,
      setItem: async (key, value) => { storage.set(key, value); },
      removeItem: async key => { storage.delete(key); }
    },
    "@getaway-cards/shared": rules,
    "socket.io-client": { io: () => socket },
    zustand: { create },
    "@/config/env": { API_URL: "https://example.invalid" },
    "@/network/nativeSocketOptions": socketOptionsModule,
    "@/services/identity": { getGuestIdentity: identity ?? (async () => ({ sessionId: "test-session" })) },
    "@/store/authStore": { getNativeIdentity: () => ({ guestId: "guest-1", username: "Player" }), refreshNativeAuthToken: async () => undefined }
  };
  const module = { exports: {} };
  vm.runInNewContext(compiled, {
    module, exports: module.exports,
    require: name => {
      assert.ok(Object.hasOwn(modules, name), `Unexpected store dependency: ${name}`);
      return modules[name];
    },
    ...clock, console
  }, { filename: "gameStore.test.cjs" });
  const store = module.exports.useNativeGameStore;
  assert.equal(module.exports.getNativeSocket(), socket);
  return { store, socket, manager, storage, emissions, returnToTable:module.exports.returnToTable, mountOfflineDeal: module.exports.mountOfflineDeal, applyJoinResponse: module.exports.applyJoinResponse };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

function retry({ manager }) {
  manager.emit("reconnect_attempt", 1);
  manager.emit("reconnect_error", new Error("test server unavailable"));
}

function seat({ store }, state = room()) {
  store.setState({ roomState: state, activeRoomCode: state.roomCode, localMatch: false });
}

test("background retries on Home remain silent when there is no online table", () => {
  const app = loadStore();
  for (let attempt = 0; attempt < 12; attempt++) {
    retry(app);
    assert.equal(app.store.getState().connectionMessage, undefined);
    assert.equal(app.store.getState().connectionState, "idle");
  }
  app.socket.server("disconnect", "transport close");
  assert.equal(app.store.getState().connectionMessage, undefined);
  // A persisted code alone does not establish that a protected seat exists.
  app.store.setState({ activeRoomCode: "OLD123" });
  retry(app);
  assert.equal(app.store.getState().connectionMessage, undefined);
});

test("a completed online table does not produce reconnect notices", () => {
  const app = loadStore();
  seat(app, room("game_over"));
  app.socket.server("disconnect", "transport close");
  retry(app);
  assert.equal(app.store.getState().connectionMessage, undefined);
  assert.equal(app.store.getState().connectionState, "idle");
});

test("offline bot and Event tables ignore background socket and network changes", () => {
  const app = loadStore();
  app.store.setState({ localMatch: true, roomState: { ...room(), roomCode: "OFFLINE", roomMode: "bots" }, connectionState: "connected" });
  app.socket.server("disconnect", "transport close");
  retry(app);
  app.store.getState().setOffline(true);
  assert.equal(app.store.getState().connectionMessage, undefined);
  assert.equal(app.store.getState().connectionState, "connected");
  assert.equal(app.store.getState().localMatch, true);
});

test("an actual online outage keeps one stable message and respects dismissal across retries", () => {
  const app = loadStore();
  seat(app);
  app.socket.server("disconnect", "transport close");
  const message = app.store.getState().connectionMessage;
  app.manager.emit("reconnect_attempt",3);
  assert.equal(app.store.getState().retryNumber,3);
  assert.equal(message, "Connection lost. Reconnecting to your table...");
  for (let attempt = 0; attempt < 8; attempt++) {
    retry(app);
    assert.equal(app.store.getState().connectionMessage, message);
  }
  app.store.getState().clearMessage();
  assert.equal(app.store.getState().connectionNoticeDismissed, true);
  for (let attempt = 0; attempt < 8; attempt++) {
    retry(app);
    assert.equal(app.store.getState().connectionMessage, undefined);
    assert.equal(app.store.getState().connectionState, "reconnecting");
  }
});

test("successful connection and room recovery reset dismissal for a later outage", async () => {
  const app = loadStore();
  seat(app);
  retry(app);
  app.store.getState().clearMessage();
  app.socket.server("connect");
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(app.store.getState().connectionState, "connected");
  assert.equal(app.store.getState().connectionMessage, undefined);
  assert.equal(app.store.getState().connectionNoticeDismissed, false);
  retry(app);
  assert.equal(app.store.getState().connectionMessage, "Connection lost. Reconnecting to your table...");
  app.store.getState().clearMessage();
  app.socket.server("room:state", room());
  assert.equal(app.store.getState().connectionNoticeDismissed, false);
  assert.equal(app.store.getState().connectionState, "connected");
  retry(app);
  assert.equal(app.store.getState().connectionMessage, "Connection lost. Reconnecting to your table...");
});

test("restored active games can report an outage before the full room is received", () => {
  const app = loadStore();
  app.store.setState({ activeGame: { roomCode: "ABC123", status: "playing", playerCount: 4, maxPlayers: 4 } });
  retry(app);
  assert.equal(app.store.getState().connectionMessage, "Connection lost. Reconnecting to your table...");
});

test("offline feedback is contextual and remains dismissed during the same interruption", () => {
  const app = loadStore();
  app.store.getState().setOffline(true);
  assert.equal(app.store.getState().connectionState, "offline");
  assert.equal(app.store.getState().connectionMessage, undefined);
  seat(app);
  app.store.getState().setOffline(true);
  assert.equal(app.store.getState().connectionMessage, "You are offline. Reconnect to return to your table.");
  app.store.getState().clearMessage();
  app.store.getState().setOffline(true);
  app.store.getState().setOffline(false);
  retry(app);
  assert.equal(app.store.getState().connectionMessage, undefined);
});

test("socket retries cannot override a confirmed offline state or revive its dismissed notice", () => {
  const app = loadStore();
  seat(app);
  app.store.getState().setOffline(true);
  for (let attempt = 0; attempt < 4; attempt++) {
    app.socket.server("disconnect", "transport close");
    retry(app);
    assert.equal(app.store.getState().connectionState, "offline");
    assert.equal(app.store.getState().connectionMessage, "You are offline. Reconnect to return to your table.");
  }
  app.store.getState().clearMessage();
  for (let attempt = 0; attempt < 4; attempt++) {
    app.socket.server("disconnect", "transport close");
    retry(app);
    assert.equal(app.store.getState().connectionState, "offline");
    assert.equal(app.store.getState().connectionMessage, undefined);
    assert.equal(app.store.getState().connectionNoticeDismissed, true);
  }
  app.store.getState().setOffline(false);
  assert.equal(app.store.getState().connectionState, "reconnecting");
  assert.equal(app.store.getState().connectionMessage, undefined);
});

test("a server-ended online session gives actionable feedback without a seat guarantee", () => {
  const app = loadStore();
  seat(app);
  app.socket.server("disconnect", "io server disconnect");
  assert.equal(app.store.getState().connectionState, "error");
  assert.equal(app.store.getState().connectionMessage, "Your online session ended. Rejoin the table to continue.");
});

test("leaving or closing a table clears stale feedback and its dismissal state", () => {
  for (const close of [app => app.store.getState().clearRoom(), app => app.socket.server("room:closed", { message: "The table closed." })]) {
    const app = loadStore();
    seat(app);
    retry(app);
    app.store.getState().clearMessage();
    close(app);
    assert.equal(app.store.getState().connectionMessage, undefined);
    assert.equal(app.store.getState().connectionNoticeDismissed, false);
    assert.equal(app.store.getState().activeRoomCode, undefined);
    retry(app);
    assert.equal(app.store.getState().connectionMessage, undefined);
  }
});

test("a reconnected transport keeps the seat recovering until the server validates it", async () => {
  let pending;
  const app = loadStore({ respond: request => { pending = request; } });
  seat(app);
  retry(app);
  app.store.getState().clearMessage();
  app.socket.server("connect");
  assert.equal(app.socket.connected, true);
  assert.equal(app.store.getState().connectionState, "reconnecting");
  assert.equal(app.store.getState().connectionNoticeDismissed, true);
  app.store.getState().setOffline(false);
  assert.equal(app.store.getState().connectionState, "reconnecting");
  await flush();
  assert.equal(pending.event, "player:rejoinActive");
  pending.acknowledge({ ok: true, state: room(), roomCode: "ABC123", playerId: "me" });
  await flush();
  assert.equal(app.store.getState().connectionState, "connected");
  assert.equal(app.store.getState().connectionNoticeDismissed, false);
});

test("a terminal rejoin refusal clears the expired table, private hand and persisted code", async () => {
  for (const error of ["No active game was found for this account.", "Room not found."]) {
    const app = loadStore({ respond: request => request.acknowledge({ ok: false, error }) });
    seat(app);
    app.storage.set("bhabhi-thulla.android.active-room.v1", "ABC123");
    app.store.setState({ hand: [{ id: "old-private-card" }], playerId: "me", selectedCardId: "old-private-card" });
    app.socket.server("connect");
    await flush();
    const current = app.store.getState();
    assert.equal(current.roomState, null);
    assert.equal(current.hand.length, 0);
    assert.equal(current.activeRoomCode, undefined);
    assert.equal(current.playerId, undefined);
    assert.equal(current.selectedCardId, undefined);
    assert.equal(current.notice, "That online table has ended. Start a new match.");
    assert.equal(current.connectionMessage, undefined);
    assert.equal(app.storage.has("bhabhi-thulla.android.active-room.v1"), false);
  }
});

test("transient recovery failures retain the protected seat and dismissed interruption feedback", async () => {
  const app = loadStore({ respond: request => request.acknowledge({ ok: false, error: "The server took too long to respond." }) });
  const cached = room();
  seat(app, cached);
  app.store.setState({ hand: [{ id: "private-card" }] });
  retry(app);
  app.store.getState().clearMessage();
  app.socket.server("connect");
  await flush();
  assert.equal(app.store.getState().roomState, cached);
  assert.equal(app.store.getState().hand[0].id, "private-card");
  assert.equal(app.store.getState().activeRoomCode, "ABC123");
  assert.equal(app.store.getState().connectionState, "reconnecting");
  assert.equal(app.store.getState().connectionMessage, undefined);
  assert.equal(app.store.getState().error, undefined);
});

test("manual rejoin validates cached online membership and reports a temporary failure", async () => {
  const app = loadStore({ respond: request => request.acknowledge({ ok: false, error: "The server took too long to respond." }) });
  seat(app);
  assert.equal(await app.store.getState().rejoinActiveGame(), false);
  assert.equal(app.emissions.length, 1);
  assert.equal(app.emissions[0].event, "player:rejoinActive");
  assert.equal(app.store.getState().error, "The server took too long to respond.");
  assert.equal(app.store.getState().activeRoomCode, "ABC123");
});

test("late successful or terminal recovery replies cannot replace an offline Event", async () => {
  for (const ok of [true, false]) {
    let pending;
    const app = loadStore({ respond: request => { pending = request; } });
    seat(app);
    app.socket.server("connect");
    await flush();
    const offline = { ...room(), roomCode: "OFFLINE", matchId: "event-stage", roomMode: "bots" };
    app.store.setState({ localMatch: true, roomState: offline, activeRoomCode: "OFFLINE", hand: [{ id: "event-card" }], connectionState: "connected" });
    pending.acknowledge(ok
      ? { ok: true, state: room(), roomCode: "ABC123", playerId: "me" }
      : { ok: false, error: "No active game was found for this account." });
    await flush();
    assert.equal(app.store.getState().roomState, offline);
    assert.equal(app.store.getState().hand[0].id, "event-card");
    assert.equal(app.store.getState().localMatch, true);
    assert.equal(app.store.getState().connectionState, "connected");
  }
});

test("late recovery acknowledgements cannot overwrite a different joined match or a cleared seat", async () => {
  for (const sameCode of [false, true]) {
    let pending;
    const app = loadStore({ respond: request => { pending = request; } });
    seat(app);
    app.socket.server("connect");
    await flush();
    app.store.getState().clearRoom();
    const newer = { ...room(), roomCode: sameCode ? "ABC123" : "NEW456", matchId: "newer-match" };
    app.applyJoinResponse({ ok: true, state: newer, roomCode: newer.roomCode, playerId: "me" });
    pending.acknowledge({ ok: true, state: room(), roomCode: "ABC123", playerId: "me" });
    await flush();
    assert.equal(app.store.getState().roomState, newer);
    assert.equal(app.store.getState().activeRoomCode, newer.roomCode);
  }
});

test("recovery awaiting the secure identity stops before emitting if an offline Event starts", async () => {
  let releaseIdentity;
  const app = loadStore({ identity: () => new Promise(resolve => { releaseIdentity = resolve; }) });
  seat(app);
  app.socket.server("connect");
  app.store.setState({ localMatch: true, roomState: { ...room(), roomCode: "OFFLINE", roomMode: "bots" }, activeRoomCode: "OFFLINE" });
  releaseIdentity({ sessionId: "test-session" });
  await flush();
  assert.equal(app.emissions.length, 0);
  assert.equal(app.store.getState().localMatch, true);
});

test("the server's empty active-game lookup expires cached membership instead of reviving it", async () => {
  const app = loadStore({ respond: request => request.acknowledge({ ok: true }) });
  seat(app);
  app.store.setState({ hand: [{ id: "old-card" }] });
  await app.store.getState().findActiveGame();
  assert.equal(app.store.getState().roomState, null);
  assert.equal(app.store.getState().hand.length, 0);
  assert.equal(app.store.getState().activeRoomCode, undefined);
  assert.equal(app.store.getState().notice, "That online table has ended. Start a new match.");
});

test("a late active-game lookup cannot clear a newly started offline Event", async () => {
  let pending;
  const app = loadStore({ respond: request => { pending = request; } });
  seat(app);
  const lookup = app.store.getState().findActiveGame();
  await flush();
  const offline = { ...room(), roomCode: "OFFLINE", roomMode: "bots", matchId: "event-match" };
  app.store.setState({ roomState: offline, localMatch: true, activeRoomCode: "OFFLINE", hand: [{ id: "event-card" }] });
  pending.acknowledge({ ok: true });
  await lookup;
  assert.equal(app.store.getState().roomState, offline);
  assert.equal(app.store.getState().hand[0].id, "event-card");
  assert.equal(app.store.getState().activeRoomCode, "OFFLINE");
});

test("rejoining a protected spectator still reclaims the reserved seat from the server", async () => {
  const app = loadStore();
  seat(app, { ...room(), players: [{ id: "protected-seat", isYou: false }], spectators: [{ id: "me", isYou: true, replacedPlayerId: "protected-seat" }] });
  assert.equal(await app.store.getState().rejoinActiveGame(), true);
  assert.equal(app.emissions[0].event, "room:reclaimSeat");
  assert.equal(app.store.getState().roomState.players[0].isYou, true);
  assert.equal(app.store.getState().connectionState, "connected");
});

function protectedTable() {
  const snapshot = { ...room(), players: [{id:"me", username:"Player Bot", isBot:true}, {id:"other", username:"River"}],
    spectators:[{id:"rail",isYou:true,replacedPlayerId:"me"}] };
  const app = loadStore({respond: ({event,payload,acknowledge}) => {
    if (event === "room:quit" && payload.replaceWithBot || event === "room:join") {
      acknowledge({ok:true, stayedAsSpectator:true, playerId:"rail", state:snapshot, roomCode:snapshot.roomCode});
    } else acknowledge({ok:true, playerId:"me", state:room(), roomCode:snapshot.roomCode});
  }});
  seat(app);
  app.socket.connected = true;
  return { ...app, snapshot };
}

test("leaving online frees the board and sends one outcome even with both final socket events", async () => {
  const {store,socket,snapshot,emissions} = protectedTable();
  await store.getState().quitMatch(true);
  assert.equal(store.getState().activeGame.roomCode, snapshot.roomCode);
  socket.server("room:state", snapshot);
  assert.equal(store.getState().roomState, null);
  const end = {...snapshot, status:"game_over", winnerId:"other", bhabhiId:"me"};
  socket.server("room:state",end);
  socket.server("roomState",end);
  assert.equal(store.getState().awayResult.outcome,"You were Bhabhi");
  assert.match(store.getState().awayResult.summary,/River/);
  assert.equal(store.getState().activeGame,undefined);
  assert.equal(store.getState().roomState,null);
  assert.equal(emissions.filter(x=>x.event==="room:quit" && !x.payload.replaceWithBot).length,1);
});

test("reconnecting on Home keeps the bot until explicit rejoin", async () => {
  const {store,socket,emissions} = protectedTable();
  await store.getState().quitMatch(true);
  socket.server("connect");
  await flush();
  assert.equal(emissions.at(-1).event,"room:join");
  assert.equal(store.getState().roomState,null);
  assert.ok(await store.getState().rejoinActiveGame());
  assert.equal(emissions.at(-1).event,"room:reclaimSeat");
  assert.equal(store.getState().awaySeat,undefined);
  assert.ok(store.getState().roomState.players[0].isYou);
});

test("a background result never replaces the current offline game", async () => {
  const {store,socket,snapshot} = protectedTable();
  await store.getState().quitMatch(true);
  const local = {...room(),roomCode:"OFFLINE"};
  store.setState({localMatch:true,roomState:local,activeRoomCode:"OFFLINE",activeGame:undefined});
  socket.server("roomState",{...snapshot,status:"game_over",winnerId:"me",bhabhiId:"other"});
  assert.equal(store.getState().roomState,local);
  assert.equal(store.getState().awayResult.outcome,"You won");
  await store.getState().quitMatch();
  assert.equal(store.getState().roomState,null);
  assert.equal(store.getState().activeGame,undefined);
});

test("leaving an actual offline deal cancels its pending turn and a late callback cannot restart it", async () => {
  const timers = new Set();
  const clock = {
    setTimeout(callback) { timers.add(callback); return callback; },
    clearTimeout(callback) { timers.delete(callback); }
  };
  let now=Date.now();
  clock.Date=class extends Date { static now(){return now;} };
  const {store,mountOfflineDeal} = loadStore({rules: await import("@getaway-cards/shared"), clock});
  assert.ok(await store.getState().quickPlay());
  const {matchId,round}=store.getState().roomState;
  now+=5000;
  assert.equal(timers.size,0);
  mountOfflineDeal(matchId,round);
  const end=store.getState().roomState.dealEndsAt;
  assert.equal(end,now+3000);
  assert.equal(store.getState().roomState.turnStartedAt,end);
  now+=500;
  mountOfflineDeal(matchId,round);
  assert.equal(store.getState().roomState.dealEndsAt,end);
  assert.equal(store.getState().hand.length, 13);
  assert.equal(timers.size, 1);
  const [lateTurn] = timers;
  assert.ok(await store.getState().quitMatch());
  assert.equal(timers.size, 0);
  lateTurn();
  assert.equal(store.getState().roomState, null);
  assert.equal(store.getState().hand.length, 0);
  assert.equal(store.getState().lastThulla, undefined);
  assert.equal(timers.size, 0);
});

test("a live pickup snapshot can deliver a missing Thulla and the socket echo does not restart it", () => {
  const app = loadStore();
  seat(app);
  app.store.setState({connectionState:"connected"});
  const final = {...room(),lastTrick:{id:"pickup",hasThulla:true, pickedUpById:"me",
    plays:[{playerId:"other",offSuit:true}],resolvedAt:Date.now()}};
  app.socket.server("room:state", final);
  const impact = app.store.getState().lastThulla;
  assert.equal(impact.giverPlayerId,"other");
  assert.equal(impact.receiverPlayerId,"me");
  app.socket.server("game:thulla", {...impact,eventId:"echo"});
  assert.equal(app.store.getState().lastThulla,impact);
});

test("Home reclaims the current bot seat without trying to create or enter another match",async()=>{
  const app=protectedTable();
  await app.store.getState().quitMatch(true);
  assert.ok(await app.returnToTable(app.snapshot.roomCode.toLowerCase()));
  assert.deepEqual(app.emissions.map(e=>e.event),["room:quit","room:reclaimSeat"]);
  assert.equal(app.store.getState().awaySeat,undefined);
});
test("rejoining after a restart sends the exact room code before reclaiming",async()=>{
  const app=protectedTable();
  app.store.setState({activeRoomCode:undefined,roomState:null});
  assert.ok(await app.returnToTable(app.snapshot.roomCode));
  assert.deepEqual(app.emissions.map(e=>e.event),["room:join","room:reclaimSeat"]);
  assert.ok(app.emissions.every(e=>e.payload.roomCode===app.snapshot.roomCode));
});

test("rapid taps send one play and late failures cannot replace the next turn",async()=>{
  let pending;
  const app=loadStore({respond:r=>{pending=r;}});
  const snapshot={...room(),turnId:"one",updatedAt:10};
  seat(app,snapshot);
  app.socket.connected=true;
  app.store.setState({connectionState:"connected",hand:[{id:"ace"},{id:"king"}]});
  const play=app.store.getState().playCard("ace");
  assert.equal(await app.store.getState().playCard("king"),false);
  assert.equal(app.emissions.length,1);
  const newer={...snapshot,turnId:"two",updatedAt:20,players:[{...snapshot.players[0],hand:[{id:"king"}]}]};
  app.socket.server("room:state",newer);
  app.socket.server("room:state",snapshot);
  pending.acknowledge({ok:false,error:"Expired move"});
  await play;
  assert.equal(app.store.getState().roomState.turnId,"two");
  assert.equal(app.store.getState().hand.length,1);
  assert.equal(app.store.getState().error,undefined);
});
test("disconnected taps never queue a card for the next socket",async()=>{
  const app=loadStore();
  seat(app);
  app.store.setState({connectionState:"reconnecting",hand:[{id:"ace"}]});
  assert.equal(await app.store.getState().playCard("ace"),false);
  assert.equal(app.emissions.length,0);
});
