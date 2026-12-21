import AsyncStorage from "@react-native-async-storage/async-storage";
import {useNativeAuthStore} from "./authStore";
import {syncClub} from "./club";
import {checkAd} from "@/services/api";

export type Win={matchId:string;total:number};
const key=(id:string)=>"reward.pending."+id;
export const saveVideo=(id:string,token:string,win?:Win,earned=false)=>AsyncStorage.setItem(key(id),JSON.stringify({token,win,earned,at:Date.now()}));
export const forgetVideo=(id:string)=>AsyncStorage.removeItem(key(id));
export async function settleVideo(id:string,win?:Win){
 const auth=useNativeAuthStore.getState();
 if(auth.profile?.id!==id)return;
 const w=auth.offlineWallets[id];
 if(w&&win&&win.total>0&&!w.doubled?.includes(win.matchId)){
   const coins=w.coins+win.total;
   const entry={at:Date.now(),matchId:"video:"+win.matchId,delta:win.total,balance:coins};
   useNativeAuthStore.setState({offlineWallets:{...auth.offlineWallets,[id]:{...w,coins,
    doubled:[win.matchId,...(w.doubled??[])].slice(0,200),history:[entry,...(w.history??[])].slice(0,200)}}});
 }
 if(await syncClub(undefined,data=>{
   const profile=useNativeAuthStore.getState().profile;
   if(profile?.id===id)useNativeAuthStore.setState({profile:{...profile,coins:data.coins}});
 }))await forgetVideo(id);
}
export async function recoverVideo(id:string){
 const raw=await AsyncStorage.getItem(key(id));
 if(!raw)return false;
 const {token,at,win,earned}=JSON.parse(raw);
 const status=await checkAd(token);
 if(await AsyncStorage.getItem(key(id))!==raw)return false;
 if(status.paid===50)await settleVideo(id,win);
 else if(Date.now()-at>(earned?86400000:300000))await forgetVideo(id);
 return !!(await AsyncStorage.getItem(key(id)));
}
