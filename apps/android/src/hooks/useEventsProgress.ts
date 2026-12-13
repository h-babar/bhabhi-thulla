import { useEffect, useState } from "react";
import { useNativeAuthStore } from "@/store/authStore";
import { EMPTY_EVENT_PROGRESS, useEventsStore } from "@/store/eventsStore";

export function usePlayerEventProgress() {
  const key = useNativeAuthStore(state => state.status === "registered" && state.profile ? `profile:${state.profile.id}` : state.guest ? `guest:${state.guest.id}` : "none");
  return useEventsStore(state => state.progressByPlayer[key] ?? EMPTY_EVENT_PROGRESS);
}
export function useEventsProgress() {
  const progress = usePlayerEventProgress();
  const hydrated = useEventsStore(state => state.hydrated);
  const hydrationError = useEventsStore(state => state.hydrationError);
  const launching = useEventsStore(state => state.launching);
  const error = useEventsStore(state => state.error);
  const notice = useEventsStore(state => state.notice);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(timer); }, []);
  return { progress, hydrated, hydrationError, launching, error, notice, now };
}
