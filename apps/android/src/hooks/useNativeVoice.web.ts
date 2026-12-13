import type { VoiceParticipantState } from "@getaway-cards/shared";
import { useCallback, useState } from "react";

const WEB_VOICE_MESSAGE = "Live voice is available in the Android app.";
type NativeVoiceStatus = "off" | "requesting" | "connecting" | "connected" | "muted" | "error";

export function useNativeVoice(_roomId?: string, _playerId?: string, allowed = false, _volume=.9) {
  const [status, setStatus] = useState<NativeVoiceStatus>("off");
  const [error, setError] = useState<string>();
  const participants: VoiceParticipantState[] = [];
  const mutedRemoteIds: string[] = [];

  const start = useCallback(async () => {
    setStatus("error");
    setError(allowed ? WEB_VOICE_MESSAGE : "Voice is unavailable at this table.");
  }, [allowed]);

  const stop = useCallback(() => {
    setStatus("off");
    setError(undefined);
  }, []);

  const noop = useCallback(() => undefined, []);

  return {
    speaking:false, status,
    error,
    participants,
    mutedRemoteIds,
    start,
    stop,
    toggleMute: noop,
    muteParticipant: noop,
    muteAll: noop,
  };
}
