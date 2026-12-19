import {useFocusEffect,useRouter} from "expo-router";
import {AppState,Pressable,Text} from "react-native";
import {useCallback,useState} from "react";
import {API_URL} from "@/config/env";

export function LiveLobby({offline,compact}:{offline:boolean;compact:boolean}){
 const [stats,set]=useState<{online:number;rooms:number}>();
 const router=useRouter();
 useFocusEffect(useCallback(()=>{
  set(undefined);
  if(offline)return;
  let request:AbortController|undefined;
  async function refresh(){
   if(AppState.currentState!=="active"||request)return;
   const controller=new AbortController();
   request=controller;
   const timer=setTimeout(()=>controller.abort(),8000);
   try{
    const response=await fetch(API_URL+"/health",{signal:controller.signal,headers:{"Cache-Control":"no-cache"}});
    if(!response.ok)throw Error();
    const data=await response.json();
    if(request===controller)set(data.ok&&Number.isInteger(data.online)&&Number.isInteger(data.rooms)?data:undefined);
   }catch{if(request===controller)set(undefined)}
   finally{clearTimeout(timer);if(request===controller)request=undefined}
  }
  const stop=()=>{request?.abort();request=undefined};
  const listener=AppState.addEventListener("change",v=>{if(v==="active")void refresh();else{stop();set(undefined)}});
  void refresh();
  const poll=setInterval(()=>void refresh(),30000);
  return ()=>{stop();clearInterval(poll);listener.remove()};
 },[offline]));
 return <Pressable accessibilityRole="button" accessibilityLabel="View world rankings" onPress={()=>router.push("/rankings" as never)} hitSlop={5} style={{alignSelf:"flex-start",marginTop:compact?7:13}}>
  <Text numberOfLines={1} adjustsFontSizeToFit style={{color:"#8ff3cf",fontWeight:"800",fontSize:compact?12:14}}>
   {stats&&!offline?"●  "+stats.online+" online   ·   "+stats.rooms+" rooms   ›":"World rankings  ›"}
  </Text>
 </Pressable>
}
