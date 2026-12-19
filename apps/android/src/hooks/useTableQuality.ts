import { useEffect, useState } from "react";
import { AppState } from "react-native";
import type { TableEffectsQuality } from "@/theme/gameAppearance";

// Sample short windows, not individual game events. A single slow deal or asset
// decode shouldn't disable effects. Never change the player's saved preference.
export function useTableQuality(requested:TableEffectsQuality,active:boolean){
  const [limited,setLimited]=useState(false);
  useEffect(()=>{
    setLimited(false);
    if(!active || requested!=="high") return;
    let frame=0,timer:ReturnType<typeof setTimeout>;
    let start=0,last=0,slow=0,total=0,badWindows=0,goodWindows=0;
    function sample(now:number){
      if(!start) start=now;
      if(last) {total++;if(now-last>35)slow++;}
      last=now;
      if(now-start<1500){frame=requestAnimationFrame(sample);return;}
      const struggling=total*1000 < 32*(now-start) || slow>total*.2;
      badWindows=struggling?badWindows+1:0;
      goodWindows=!struggling && slow<total*.05 ? goodWindows+1:0;
      if(badWindows===2)setLimited(true);
      if(goodWindows===3)setLimited(false);
      queue(struggling && badWindows===1?600:7000);
    }
    function queue(delay:number){
      start=last=slow=total=0;
      timer=setTimeout(()=>{frame=requestAnimationFrame(sample);},delay);
    }
    function stop(){cancelAnimationFrame(frame);clearTimeout(timer);}
    if(AppState.currentState==="active")queue(800);
    const sub=AppState.addEventListener("change",state=>{
      stop();
      if(state==="active")queue(1000);
    });
    return ()=>{stop();sub.remove();};
  },[requested,active]);
  return active && limited && requested==="high"?"low":requested;
}
