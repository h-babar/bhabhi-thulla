import type { PlayerPreferences, PublicGameState, ThullaEventPayload } from "@getaway-cards/shared";
import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";

import { thullaSoundDelay, THULLA_MOMENT_MS } from "@/game/tableMoments";
import { dealTiming, TABLE_CLEAR_HOLD_MS } from "@/game/tableMotion";
import { hasNewCardPlay } from "@/game/cardPlaySound";

interface MatchSoundEffectsProps {
  state: PublicGameState;
  localPlayerId?: string;
  lastThulla?: ThullaEventPayload;
  preferences: PlayerPreferences;
}

export function MatchSoundEffects({ state, localPlayerId, lastThulla, preferences }: MatchSoundEffectsProps) {
  const card = useAudioPlayer(require("../../../assets/sfx/card-play.wav"));
  const deal = useAudioPlayer(require("../../../assets/sfx/deck-run.wav"));
  useEffect(()=>{if(!state.dealEndsAt||state.status!=="playing")optionalEffect(()=>deal.pause())},[deal,state.dealEndsAt,state.status]);
  const sweep = useAudioPlayer(require("../../../assets/sfx/trick-sweep.wav"));
  const warning = useAudioPlayer(require("../../../assets/sfx/turn-warning.wav"));
  const escape = useAudioPlayer(require("../../../assets/sfx/escape.wav"));
  const thullaPublic = useAudioPlayer(require("../../../assets/sfx/thulla-public.wav"));
  const thullaReceiver = useAudioPlayer(require("../../../assets/sfx/thulla-receiver.wav"));
  const matchWin = useAudioPlayer(require("../../../assets/sfx/match-win.wav"));
  const previous = useRef(state);
  const lastCardAt = useRef(0);
  const seenDeal = useRef<number | undefined>(undefined);
  const seenSweep = useRef(new Set<string>());
  const seenThulla = useRef(state.lastTrick?.id);
  const warnedTurn = useRef<string | undefined>(undefined);
  const volume = preferences.soundEnabled && preferences.gameplaySoundsEnabled
    ? Math.max(0, Math.min(1, preferences.masterVolume * preferences.gameplaySoundsVolume))
    : 0;

  useEffect(() => {
    for (const player of [card, deal, sweep, warning, escape, thullaPublic, thullaReceiver, matchWin]) optionalEffect(()=>{player.volume=volume});
  }, [card, deal, escape, matchWin, sweep, thullaPublic, thullaReceiver, volume, warning]);

  useEffect(() => {
    const before = previous.current;
    const pickup = state.lastTrick?.hasThulla && state.lastTrick.id !== before.lastTrick?.id;
    const finished = before.status !== "game_over" && state.status === "game_over";
    const escaped = state.escapeOrder.length > before.escapeOrder.length;
    // A resolved snapshot can contain a play, escape and win together.
    // Reserve the pickup for the separate, delayed Thulla cue.
    if (!pickup && (finished || escaped)) {
      playFromStart(finished ? matchWin : escape, volume);
      if (preferences.vibrationEnabled) optionalEffect(()=>Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    } else if (hasNewCardPlay(before, state)) {
      lastCardAt.current = Date.now();
      playFromStart(card, volume);
    }
    previous.current = state;
  }, [card, escape, matchWin, preferences.vibrationEnabled, state, volume]);

  useEffect(() => {
    if (state.status !== "playing" || !state.dealEndsAt || state.dealEndsAt <= Date.now() || seenDeal.current === state.dealEndsAt) return;
    const end = state.dealEndsAt;
    const timer = setTimeout(() => {
      if (Date.now() >= end) return;
      seenDeal.current = end;
      playFromStart(deal,volume,Math.max(0,2-(end-Date.now())/1000));
      if (preferences.vibrationEnabled) optionalEffect(()=>Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft));
    }, dealTiming(end, Date.now()).prepare);
    return () => clearTimeout(timer);
  }, [deal, preferences.vibrationEnabled, state.dealEndsAt, state.status, volume]);

  useEffect(() => {
    const resolved = state.lastTrick;
    if (!resolved || state.status !== "playing" || seenSweep.current.has(resolved.id)) return;
    const delay = Math.max(0, TABLE_CLEAR_HOLD_MS - (Date.now() - resolved.resolvedAt));
    const timer = setTimeout(() => {
      if (seenSweep.current.has(resolved.id)) return;
      seenSweep.current.add(resolved.id);
      playFromStart(sweep, volume);
      if (preferences.vibrationEnabled) optionalEffect(()=>Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    }, delay);
    return () => clearTimeout(timer);
  }, [preferences.vibrationEnabled, state.lastTrick?.id, state.status, sweep, volume]);

  useEffect(() => {
    if (!lastThulla || seenThulla.current === lastThulla.trickId || state.lastTrick?.id !== lastThulla.trickId ||
        state.lastTrick.pickedUpById !== lastThulla.receiverPlayerId || state.roomCode !== lastThulla.roomId) return;
    const timer = setTimeout(() => {
      if (Date.now() >= lastThulla.at + THULLA_MOMENT_MS) return;
      seenThulla.current = lastThulla.trickId;
      const receiving = lastThulla.receiverPlayerId === localPlayerId;
      playFromStart(receiving ? thullaReceiver : thullaPublic, volume);
      if (preferences.vibrationEnabled) optionalEffect(()=>Haptics.notificationAsync(receiving
        ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success));
    }, thullaSoundDelay(lastThulla.at, lastCardAt.current, Date.now()));
    return () => clearTimeout(timer);
  }, [state.roomCode, state.lastTrick?.id, state.lastTrick?.pickedUpById, lastThulla, localPlayerId, preferences.vibrationEnabled, thullaPublic, thullaReceiver, volume]);

  useEffect(() => {
    if (!state.turnDeadline || state.activePlayerId !== localPlayerId || state.status !== "playing") return;
    const turnKey = state.turnId ?? String(state.turnDeadline);
    const timer = setTimeout(() => {
      if (warnedTurn.current === turnKey) return;
      warnedTurn.current = turnKey;
      playFromStart(warning, volume * 0.72);
      if (preferences.vibrationEnabled) optionalEffect(()=>Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    }, Math.max(0, state.turnDeadline - Date.now() - 5_000));
    return () => clearTimeout(timer);
  }, [localPlayerId, preferences.vibrationEnabled, state.activePlayerId, state.status, state.turnDeadline, state.turnId, volume, warning]);

  return null;
}

// Native players may be released while a delayed table cue is pending.
// Keep both synchronous failures and rejected seeks outside the game loop.
function optionalEffect(run:()=>void|Promise<void>):void {
  try { run()?.catch(()=>{}); } catch { /* Skip this cue. */ }
}
function playFromStart(player: ReturnType<typeof useAudioPlayer>, volume: number, offset=0): void {
  if (!(volume > 0)) return;
  optionalEffect(()=>player.seekTo(offset));
  optionalEffect(()=>player.play());
}
