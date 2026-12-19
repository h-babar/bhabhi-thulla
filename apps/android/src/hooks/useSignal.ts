import {useEffect,useState} from "react";
import {AppState} from "react-native";
import {API_URL} from "@/config/env";

// Measure a complete server round trip, independent of when a card was played.
export function useSignal(active:boolean){
  const [ms,setMs]=useState<number>();
  useEffect(()=>{
    setMs(undefined);
    if(!active)return;
    let timer:ReturnType<typeof setTimeout>, current:AbortController|undefined;
    async function probe(){
      const controller=current=new AbortController();
      const start=Date.now();
      const timeout=setTimeout(()=>controller.abort(),5000);
      try{
        const response=await fetch(API_URL+"/health?t="+start,{signal:controller.signal});
        if(!response.ok || !(await response.json()).ok)throw Error();
        if(current===controller)setMs(Math.max(1,Date.now()-start));
      }catch{if(current===controller)setMs(-1)}
      finally{
        clearTimeout(timeout);
        if(current===controller)timer=setTimeout(probe,15000);
      }
    }
    function stop(){clearTimeout(timer);current?.abort();current=undefined}
    if(AppState.currentState==="active")void probe();
    const sub=AppState.addEventListener("change",status=>{stop();if(status==="active")void probe()});
    return ()=>{stop();sub.remove()};
  },[active]);
  return ms;
}
