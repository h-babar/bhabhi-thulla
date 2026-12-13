import { useEffect } from "react";
import { useNativeGameStore } from "@/store/gameStore";
import { mergeConvertedGuestEvents, observeEventGame, recoverInterruptedEvents, useEventsStore } from "@/store/eventsStore";
import { useNativeAuthStore } from "@/store/authStore";

export function EventProgressObserver() {
  useEffect(() => {
    const restore = () => { mergeConvertedGuestEvents(); recoverInterruptedEvents(); observeEventGame(); };
    const unsubscribeHydration = useEventsStore.persist.onFinishHydration(restore);
    const unsubscribeGame = useNativeGameStore.subscribe((state, previous) => {
      if (state.roomState !== previous.roomState || state.lastCompletedState !== previous.lastCompletedState) {
        observeEventGame();
        if (!state.roomState || state.roomState.matchId !== previous.roomState?.matchId) recoverInterruptedEvents();
      }
    });
    const unsubscribeAuth = useNativeAuthStore.subscribe((state, previous) => {
      if (state.eventsGuestMerges !== previous.eventsGuestMerges) mergeConvertedGuestEvents();
    });
    if (useEventsStore.persist.hasHydrated()) restore();
    return () => { unsubscribeHydration(); unsubscribeGame(); unsubscribeAuth(); };
  }, []);
  return null;
}
