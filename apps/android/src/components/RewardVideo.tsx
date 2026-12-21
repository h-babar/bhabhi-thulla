import {useContext,useState,useRef,useEffect} from "react";
import {NativeModules,View,Text,Pressable} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {MaterialCommunityIcons} from "@expo/vector-icons";
import {Teen} from "./PlayerAccess";
import {useNativeAuthStore} from "@/store/authStore";
import {saveVideo,forgetVideo,settleVideo,recoverVideo,type Win} from "@/store/adRecovery";
import {startAd,checkAd} from "@/services/api";
import type {Award} from "./ui/RoyalReward";

const ads=NativeModules.RoyalAds;
export function RewardVideo({show,privacy=false,win}:{win?:Win;show?:(a:Award)=>void;privacy?:boolean}){
 const teen=useContext(Teen);
 const id=useNativeAuthStore(s=>s.status==="registered"?s.profile?.id:undefined);
 const [message,say]=useState(""),[busy,setBusy]=useState(false);
 const active=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false}},[]);
 const [until,wait]=useState(0),[left,count]=useState(-1),[now,tick]=useState(Date.now());
 function limits(data:{remaining:number;retryMs:number}){
   count(data.remaining);wait(Date.now()+data.retryMs);tick(Date.now());
 }
 useEffect(()=>{
  if(!ads||privacy||teen||!id||ads.testAds)return;
  let live=true;
  void checkAd("").then(data=>{if(live)limits(data)}).catch(()=>{});
  return ()=>{live=false};
 },[id,teen,privacy]);
 useEffect(()=>{
  if(!until)return;
  const t=setInterval(()=>{tick(Date.now());if(Date.now()>=until){wait(0);clearInterval(t);void checkAd("").then(limits).catch(()=>{})}},1000);
  return ()=>clearInterval(t);
 },[until]);
 const seconds=Math.max(0,Math.ceil((until-now)/1000));
 const clock=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,"0")).join(":");
 if(!ads||teen||(!id&&!privacy))return null;
 async function watch(){
   if(active.current||seconds)return;
   active.current=true;setBusy(true);say(privacy?"Opening ad privacy options...":"Preparing your video...");
   const current=()=>alive.current&&useNativeAuthStore.getState().profile?.id===id;
   try{
     if(!privacy&&id&&!ads.testAds&&await recoverVideo(id))return say("Previous reward awaiting verification. Please try again shortly.");
     const ad=privacy?undefined:ads.testAds?{token:"test",unit:"2264173316",amount:50,remaining:5,retryMs:0}:await startAd();
     if(ad){limits(ad);if(!ad.token)return say("Please wait for the next reward.")}
     if(!current())return;
     if(ad&&(ad.unit!=="2264173316"||ad.amount!==50))return say("Update the game to unlock this reward.");
     if(ad&&id&&!ads.testAds)await saveVideo(id,ad.token,win);
     const result=await ads.open(ad?.token??"",ad?.unit??"",privacy);
     if(!current())return;
     if(ad&&id&&!ads.testAds&&result!=="earned")await forgetVideo(id);
     if(result==="updated")return say("Ad privacy choices saved.");
     if(result==="optional")return say("Google has no additional privacy options for this region.");
     if(result==="consent_network")return say("Could not reach Google's privacy service. Check your connection and retry.");
     if(result==="consent_timeout")return say("Google's privacy request timed out. Please retry.");
     if(result==="consent_configuration")return say("Google's privacy form is unavailable for this app. Please contact Support. (UMP 3)");
     if(result==="consent_internal")return say("Google's privacy service is temporarily unavailable. Please retry later.");
     if(result==="consent")return say("Open Settings > Ad privacy to review your choices before watching an ad.");
     if(result==="closed")return say("Video closed. Only completed ads earn coins.");
     if(!ad||result!=="earned")return say("Unavailable right now. Please try again later.");
     if(__DEV__||ads.testAds)return say("Test ad complete. No live coins awarded.");
     if(id)await saveVideo(id,ad.token,win,true);
     say("Verifying your reward...");
     for(const delay of [0,1500,3000,5000,10000]){
       await new Promise(r=>setTimeout(r,delay));
       if(!current())return;
       const status=await checkAd(ad.token);
       if(!current())return;
       if(status.paid===ad.amount){
         limits(status);
         say("50 coins added."+(win?" Offline win doubled.":"")+(status.remaining===4?" Video spin unlocked!":""));
         if(id)await settleVideo(id,win);
         if(current())show?.({amount:status.paid,label:"Royal Coins",source:"goal"});
         return;
       }
     }
     say("Verification pending. Your wallet will update after confirmation.");
   }catch{say("Connection interrupted. Check your wallet before trying again.")}
   finally{active.current=false;setBusy(false)}
 }
 return <LinearGradient colors={privacy?["#183447","#112839"]:["#184741","#102B39"]} style={{borderRadius:16,borderWidth:1,borderColor:privacy?"#456373":"#B59354",padding:14,gap:8}}>
   <View style={{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:10}}>
     <MaterialCommunityIcons name={privacy?"shield-check-outline":"movie-play-outline"} size={26} color="#FFDA91"/>
     <View style={{flexGrow:1,flexBasis:166,gap:3}}>
       <Text style={{fontWeight:"800",color:"#FFDF99",fontSize:16}}>{privacy?"Ad privacy":"Royal Coins  +50"}</Text>
       {!privacy&&<Text style={{color:"#D2EAE8",fontSize:13}}>{ads.testAds?"TEST · No rewards":seconds&&left===0?"Daily limit reached · Resets at 00:00 UTC":("Finish an optional ad for 50 coins"+(win?" + "+win.total+" offline coins":"")+(left===5?" + a bonus spin":"")+". "+(left>=0?left+"/5 left today":""))}</Text>}
     </View>
     <Pressable accessibilityRole="button" disabled={busy||!!seconds} onPress={watch} style={({pressed})=>({minHeight:44,justifyContent:"center",paddingHorizontal:18,backgroundColor:"#FFDA91",opacity:busy||seconds||pressed?0.6:1,borderRadius:14})}>
       <Text style={{color:"#142D30",fontWeight:"900"}}>{busy?"Please wait":privacy?"Options":seconds?clock:"Watch ad"}</Text>
     </Pressable>
   </View>
   {!!message&&<Text accessibilityLiveRegion="polite" style={{color:"#F4E8BF"}}>{message}</Text>}
 </LinearGradient>
}
