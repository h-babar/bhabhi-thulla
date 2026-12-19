import {create} from "zustand";
import {useEffect,useCallback} from "react";
import {useFocusEffect} from "expo-router";
import {royalCatalog,type Club,type ClubAction} from "@getaway-cards/shared";
import {clubRequest} from "@/services/api";
import {useNativeAuthStore} from "./authStore";

const store=create<{user?:string;data?:Club;busy:boolean;error?:string}>(()=>({busy:false}));
export async function syncClub(action?:ClubAction,confirmed?:(data:Club)=>void){
  const {profile,authToken}=useNativeAuthStore.getState();
  if(!profile || !authToken) return false;
  const old=store.getState();
  if(old.user===profile.id && old.busy)return false;
  store.setState({user:profile.id,busy:true,error:undefined,data:old.user===profile.id?old.data:undefined});
  try{
    const data=await clubRequest(authToken,action);
    const current=useNativeAuthStore.getState().profile;
    if(current?.id!==profile.id || store.getState().user!==profile.id)return false;
    store.setState({data,busy:false});
    if(action && ["claim","buy","prize","journey"].includes(action.op))useNativeAuthStore.setState({profile:{...current,coins:data.coins}});
    confirmed?.(data);
    return true;
  }catch(e){
    if(store.getState().user===profile.id)store.setState({busy:false,error:e instanceof Error?e.message:"Try again"});
    return false;
  }
}
export function useClubAccount(){
  const id=useNativeAuthStore(s=>s.status==="registered" && s.authToken?s.profile?.id:undefined);
  useEffect(()=>{if(id)void syncClub();else store.setState({user:undefined,data:undefined,busy:false,error:undefined});},[id]);
}
export function useClub(){
  const id=useNativeAuthStore(s=>s.status==="registered" && s.authToken?s.profile?.id:undefined);
  const state=store();
  useFocusEffect(useCallback(()=>{
    if(!id)return;
    void syncClub();
    const timer=setInterval(()=>void syncClub(),30000);
    return ()=>clearInterval(timer);
  },[id]));
  return {...state,data:id===state.user?state.data:undefined,id};
}
export function useEquipped(kind:typeof royalCatalog[number]["kind"]){
  const id=useNativeAuthStore(s=>s.status==="registered" && s.authToken?s.profile?.id:undefined);
  return store(s=>id && id===s.user?royalCatalog.find(i=>i.kind===kind && s.data?.active.includes(i.id)):undefined);
}
