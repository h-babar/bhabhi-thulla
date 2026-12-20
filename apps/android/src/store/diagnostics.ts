import {NativeModules} from "react-native";
import {create} from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {API_URL} from "@/config/env";
import {getFreshFirebaseToken,getFirebaseSessionUserId} from "@/services/firebase";

const key="club.errorReports";
type Handler=(err:Error,fatal?:boolean)=>void;
const system=(globalThis as unknown as {ErrorUtils?:{getGlobalHandler:()=>Handler;setGlobalHandler:(h:Handler)=>void}}).ErrorUtils;
export const useReports=create<{enabled:boolean}>(()=>({enabled:false}));
export async function configureReports(enabled:boolean){
 NativeModules?.PlayerSafety?.reports(enabled);
 useReports.setState({enabled});
 await AsyncStorage.setItem(key,enabled?"on":"off");
 if(!enabled)await AsyncStorage.removeItem(key+".pending");
}
async function upload(){
 const report=await AsyncStorage.getItem(key+".pending");
 if(!report || !useReports.getState().enabled)return;
 const uid=await getFirebaseSessionUserId();
 if(!uid)return;
 const token=await getFreshFirebaseToken(false,uid);
 if(token && useReports.getState().enabled){
   const res=await fetch(API_URL+"/api/diagnostic",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:report});
   if(res.ok && await AsyncStorage.getItem(key+".pending")===report)await AsyncStorage.removeItem(key+".pending");
 }
}
export function observeErrors(){
 void AsyncStorage.getItem(key).then(value=>{if(value==="on"){NativeModules?.PlayerSafety?.reports(true);useReports.setState({enabled:true});return upload();}}).catch(()=>{});
 if(!system)return;
 const original=system.getGlobalHandler();
 const handler:Handler=(error,fatal)=>{
   try{
     if(useReports.getState().enabled){
       let hash=2166136261;
       for(const c of String(error?.stack??"").split("\n").slice(1,5).join(""))hash=Math.imul(hash^c.charCodeAt(0),16777619);
       const kind=["TypeError","ReferenceError","RangeError"].includes(error?.name)?error.name:"Error";
       void AsyncStorage.setItem(key+".pending",JSON.stringify({kind,fatal:!!fatal,signature:(hash>>>0).toString(16).padStart(8,"0")})).then(upload).catch(()=>{});
     }
   }finally{original(error,fatal);}
 };
 system.setGlobalHandler(handler);
 return ()=>{if(system.getGlobalHandler()===handler)system.setGlobalHandler(original);};
}
