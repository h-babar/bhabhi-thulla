import type { PlayerPreferences, PublicGameState } from "@getaway-cards/shared";
import { useAudioPlayer } from "expo-audio";
import { useEffect, useMemo } from "react";

interface MatchAudioProps {
  state: PublicGameState;
  preferences: PlayerPreferences;
  ducked?: boolean;
}

export function MatchAudio({ state, preferences, ducked = false }: MatchAudioProps) {
  const player = useAudioPlayer(require("../../../assets/bhabhi-lounge-loop.wav"));
  const intensity = useMemo(() => {
    const remaining = state.players.reduce((total, participant) => total + participant.handCount, 0);
    const starting = Math.max(1, state.settings.handSize * state.players.length);
    const progress = 1 - Math.min(1, remaining / starting);
    return progress > 0.72 ? 1.06 : progress > 0.34 ? 1 : 0.94;
  }, [state.players, state.settings.handSize]);

  useEffect(() => {
    player.loop = true;
    player.shouldCorrectPitch = true;
  }, [player]);

  useEffect(() => {
    player.volume = Math.max(0, Math.min(1, preferences.masterVolume * preferences.musicVolume * (ducked ? 0.24 : 1)));
  }, [ducked, player, preferences.masterVolume, preferences.musicVolume]);

  useEffect(() => {
    player.setPlaybackRate(intensity);
  }, [intensity, player]);

  useEffect(() => {
    const enabled =
      preferences.soundEnabled &&
      preferences.musicEnabled &&
      state.status === "playing";
    if (enabled) player.play();
    else player.pause();
  }, [player, preferences.musicEnabled, preferences.soundEnabled, state.status]);

  return null;
}
