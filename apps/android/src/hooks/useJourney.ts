import {useFocusEffect} from "expo-router";
import {useCallback,useRef,useState} from "react";
import type {Journey,JourneyAction} from "@getaway-cards/shared";
import {clubRequest,loadMyProfile} from "@/services/api";
import {useNativeAuthStore} from "@/store/authStore";

export function useJourney(){
 const profile=useNativeAuthStore(s=>s.profile),token=useNativeAuthStore(s=>s.authToken);
 const [inventory,store]=useState<string[]>([]);
 const [path,update]=useState<Journey>(),[error,fail]=useState(""),[busy,lock]=useState(false);
 const pending=useRef(false),generation=useRef(0);
 const run=useCallback(async(action:Omit<JourneyAction,"op">)=>{
  if(!profile||!token||pending.current)return;
  const current=generation.current;
  const valid=()=>generation.current===current&&useNativeAuthStore.getState().profile?.id===profile.id;
  pending.current=true;lock(true);fail("");
  try{
   const result=await clubRequest(token,{op:"journey",...action});
   if(!valid())return;
   if(!result.journey)throw Error("Update the game service to load Royal Club.");
   store(result.owned);update(result.journey);
   if(action.task==="read"){
    const fresh=await loadMyProfile(token).catch(()=>null);
    if(valid()&&fresh?.profile?.id===profile.id)useNativeAuthStore.setState({profile:fresh.profile});
   }else useNativeAuthStore.setState(s=>({profile:{...s.profile!,coins:result.coins}}));
   return result.journey;
  }catch(e){if(valid())fail(e instanceof Error?e.message:"Refresh to check the result.")}
  finally{if(valid()){pending.current=false;lock(false)}}
 },[profile?.id,token]);
 useFocusEffect(useCallback(()=>{
  generation.current++;pending.current=false;update(undefined);lock(false);
  void run({task:"read"});
  return ()=>{generation.current++;pending.current=false};
 },[run]));
 return {profile,path,error,busy,run,inventory};
}
