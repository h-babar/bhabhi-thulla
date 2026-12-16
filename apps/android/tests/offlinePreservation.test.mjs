import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("online lifecycle changes preserve the complete offline engine and bot-table configuration", () => {
  const original = readFileSync(new URL("../../../verification/offline-gameStore.before.txt", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const current = readFileSync(new URL("../src/store/gameStore.ts", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  // Online connection feedback may evolve independently. Keep the complete
  // offline engine range, configuration and store entry points unchanged.
  const offlineEngine = value => value.slice(value.indexOf("function startOfflineBotMatch("), value.indexOf("function connectSocket()"));
  assert.ok(offlineEngine(original).length > 8_000);
  // Opening timers now start at first table layout. Preserve all other engine behavior.
  const expected = offlineEngine(original)
    .replace("  publishOfflineGame(true);\n  scheduleOfflineTurn();","  publishOfflineGame(true);")
    .replace("    lastOfflineThullaId = undefined;\n    publishOfflineGame();\n    scheduleOfflineTurn();","    lastOfflineThullaId = undefined;\n    publishOfflineGame();");
  assert.equal(offlineEngine(current),expected);
  for (const declaration of ["const OFFLINE_ROOM_CODE", "const OFFLINE_BOT_AVATARS", "let offlineGame", "let offlinePlayerId", "let offlineDifficulty", "let offlinePlayerCount", "let offlineSettings", "let offlineTurnTimer", "let lastOfflineThullaId"]) {
    const line = value => value.split("\n").find(candidate => candidate.startsWith(declaration));
    assert.ok(line(original));
    assert.equal(line(current), line(original));
  }
  for (const [start, end] of [["  quickPlay:", "  cancelMatchmaking:"], ["  playWithBots:", "  startTournament:"], ["  nextRound:", "  selectCard:"]]) {
    const action = value => value.slice(value.indexOf(start), value.indexOf(end));
    assert.ok(action(original).length > 0);
    assert.equal(action(current), action(original));
  }
});

test("Play Online remains separate from existing offline, Practice, and private-room controls", () => {
  const source = readFileSync(new URL("../src/screens/PlayScreen.tsx", import.meta.url), "utf8").replaceAll("\r\n", "\n");

  assert.match(source, /onPress=\{\(\) => router\.push\("\/online-match"/);
  const prepare = readFileSync(new URL("../app/prepare.tsx", import.meta.url),"utf8");
  assert.ok(source.includes('pathname:"/prepare"'));
  assert.ok(source.includes('setup({difficulty})'));
  assert.ok(source.includes('setup({bots:"1",players:String(players),difficulty,pace:String(pace),reverse:reverse?"1":"0"})'));
  assert.ok(source.includes('setup({practice:"1",tutorial:"1",players:"2",difficulty:"easy"})'));
  assert.ok(prepare.includes('game.quickPlay(difficulty, DEFAULT_SETTINGS)'));
  assert.ok(prepare.includes('game.playWithBots(difficulty, maxPlayers - 1'));
  assert.ok(prepare.includes('params.tutorial==="1"?30'));
  assert.ok(prepare.includes('params:{practice:"1"}'));
  assert.match(source, /createRoom\(\{ \.\.\.defaultSettings, maxPlayers: players \}, publicRoom \? "public" : "private"\)/);
  assert.match(source, /joinRoom\(roomCode\)/);
});
