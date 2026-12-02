import { useEffect, useState } from "react";
import { useGameStore } from "../store/gameStore.js";
import { playSound } from "../lib/sound.js";
import { PlayerAvatar } from "./auth/PlayerAvatar.js";
import "./onlineMatchmaking.css";

export function OnlineMatchmaking() {
  const search = useGameStore(s => s.onlineSearch);
  const game = useGameStore(s => s.state);
  const finish = useGameStore(s => s.finishOnlineSearch);
  const cancel = useGameStore(s => s.cancelOnlineSearch);
  const retry = useGameStore(s => s.quickPlay);
  const [countdown, setCountdown] = useState(3);
  useEffect(() => {
    if (!search?.found) return;
    const until = Date.now() + Math.max(0, search.found.startsAt - search.found.serverNow);
    playSound("click", useGameStore.getState().muted);
    const update = () => setCountdown(Math.max(1, Math.ceil((until - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 200);
    return () => clearInterval(timer);
  }, [search?.found?.ticketId]);
  useEffect(() => {
    if (search?.found && game && game.roomCode === search.found.room.roomCode && game.status === "playing") finish();
  }, [search, game, finish]);
  if (!search) return null;
  const update = search.update;
  return <div className="online-search-backdrop" role="dialog" aria-modal="true" aria-label="Online matchmaking">
    <section className="online-search-panel" aria-live="polite">
      <p className="online-search-kicker">ONLINE MATCH · FOUR SEATS</p>
      <h2>{search.phase === "matched" ? "MATCH FOUND" : search.phase === "error" ? "CONNECTION PROBLEM" : "FINDING PLAYERS"}</h2>
      <p>{search.error ?? (search.phase === "connecting" ? "Connecting to the online server…" : search.phase === "matched" ? `${update?.humansFound} real players · ${4 - (update?.humansFound ?? 0)} bots` : "Finding real players… Bots fill empty seats after the search window.")}</p>
      <div className="online-search-seats">{Array.from({ length: 4 }, (_, i) => {
        const player = update?.players[i];
        return <article key={player?.id ?? i}>{player ? <PlayerAvatar name={player.username} avatarId={player.avatar} photoUrl={player.avatarUrl} isBot={player.isBot} size="md" /> : <span className="online-search-avatar">?</span>}<strong>{player?.username ?? "Searching…"}</strong><small>{player ? player.isBot ? "BOT" : "READY" : ""}</small></article>;
      })}</div>
      <h3>{search.phase === "matched" ? `Starting… ${countdown}` : `${update?.humansFound ?? 0} / 4 Players`}</h3>
      {search.phase === "error" && <button onClick={() => retry()}>TRY AGAIN</button>}
      {search.phase !== "matched" && <button onClick={cancel}>{search.phase === "error" ? "BACK" : "CANCEL"}</button>}
    </section>
  </div>;
}
