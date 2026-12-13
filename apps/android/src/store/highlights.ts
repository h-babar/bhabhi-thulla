import { createHighlights } from "@/game/matchHighlights";
import { useNativeGameStore } from "./gameStore";
import { useNativeAuthStore } from "./authStore";

export const matchHighlights=createHighlights();

export function observeHighlights(){
  const auth=useNativeAuthStore.subscribe((next,prev)=>{
    if((next.profile?.id??next.guest?.id)!==(prev.profile?.id??prev.guest?.id)) matchHighlights.reset();
  });
  const game=useNativeGameStore.subscribe((next,prev)=>{
    const table=next.roomState;
    if(prev.roomState && (!table || prev.roomState.matchId!==table.matchId)) matchHighlights.interrupt(prev.roomState);
    if(!table)return;
    if(table!==prev.roomState) matchHighlights.observe(table,Date.now());
    if(!next.localMatch && next.connectionState!=="connected") matchHighlights.interrupt(table);
  });
  return ()=>{auth();game();};
}
