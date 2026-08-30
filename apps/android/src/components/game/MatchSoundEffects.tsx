import type { PlayerPreferences, PublicGameState, ThullaEventPayload } from "@getaway-cards/shared";
import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";

interface MatchSoundEffectsProps {
  state: PublicGameState;
  localPlayerId?: string;
  lastThulla?: ThullaEventPayload;
  preferences: PlayerPreferences;
}

export function MatchSoundEffects({ state, localPlayerId, lastThulla, preferences }: MatchSoundEffectsProps) {
  const card = useAudioPlayer(require("../../../assets/sfx/card-play.wav"));
  const deal = useAudioPlayer(require("../../../assets/sfx/card-deal.wav"));
  const sweep = useAudioPlayer(require("../../../assets/sfx/trick-sweep.wav"));
  const warning = useAudioPlayer(require("../../../assets/sfx/turn-warning.wav"));
  const escape = useAudioPlayer(require("../../../assets/sfx/escape.wav"));
  const thullaPublic = useAudioPlayer(require("../../../assets/sfx/thulla-public.wav"));
  const thullaReceiver = useAudioPlayer(require("../../../assets/sfx/thulla-receiver.wav"));
  const matchWin = useAudioPlayer(require("../../../assets/sfx/match-win.wav"));
  const previous = useRef({ status: state.status, trick: state.trick.length, escaped: state.escapeOrder.length });
  const seenThulla = useRef(new Set<string>());
  const warnedTurn = useRef<string | undefined>(undefined);
  const volume = preferences.soundEnabled && preferences.gameplaySoundsEnabled
    ? Math.max(0, Math.min(1, preferences.masterVolume * preferences.gameplaySoundsVolume))
    : 0;

  useEffect(() => {
    for (const player of [card, deal, sweep, warning, escape, thullaPublic, thullaReceiver, matchWin]) player.volume = volume;
  }, [card, deal, escape, matchWin, sweep, thullaPublic, thullaReceiver, volume, warning]);

  useEffect(() => {
    const before = previous.current;
    if (before.status !== "playing" && state.status === "playing") playFromStart(deal, volume);
    if (state.trick.length > before.trick) playFromStart(card, volume);
    if (before.trick > 0 && state.trick.length === 0 && state.status === "playing") playFromStart(sweep, volume);
    if (state.escapeOrder.length > before.escaped) {
      playFromStart(escape, volume);
      if (preferences.vibrationEnabled) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    if (before.status !== "game_over" && state.status === "game_over") playFromStart(matchWin, volume);
    previous.current = { status: state.status, trick: state.trick.length, escaped: state.escapeOrder.length };
  }, [card, deal, escape, matchWin, preferences.vibrationEnabled, state.escapeOrder.length, state.status, state.trick.length, sweep, volume]);

  useEffect(() => {
    if (!lastThulla || seenThulla.current.has(lastThulla.eventId)) return;
    seenThulla.current.add(lastThulla.eventId);
    playFromStart(lastThulla.receiverPlayerId === localPlayerId ? thullaReceiver : thullaPublic, volume);
    if (preferences.vibrationEnabled) {
      void Haptics.notificationAsync(lastThulla.receiverPlayerId === localPlayerId
        ? Haptics.NotificationFeedbackType.Warning
        : Haptics.NotificationFeedbackType.Success);
    }
  }, [lastThulla, localPlayerId, preferences.vibrationEnabled, thullaPublic, thullaReceiver, volume]);

  useEffect(() => {
    if (!state.turnDeadline || state.activePlayerId !== localPlayerId || state.status !== "playing") return;
    const turnKey = state.turnId ?? String(state.turnDeadline);
    const timer = setTimeout(() => {
      if (warnedTurn.current === turnKey) return;
      warnedTurn.current = turnKey;
      playFromStart(warning, volume * 0.72);
      if (preferences.vibrationEnabled) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, Math.max(0, state.turnDeadline - Date.now() - 5_000));
    return () => clearTimeout(timer);
  }, [localPlayerId, preferences.vibrationEnabled, state.activePlayerId, state.status, state.turnDeadline, state.turnId, volume, warning]);

  return null;
}

function playFromStart(player: ReturnType<typeof useAudioPlayer>, volume: number): void {
  if (volume <= 0) return;
  player.seekTo(0);
  player.play();
}
