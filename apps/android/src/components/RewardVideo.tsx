import {useContext,useState,useRef,useEffect} from "react";
import {NativeModules,View,Text,Pressable} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {MaterialCommunityIcons} from "@expo/vector-icons";
import {Teen} from "./PlayerAccess";
import {useNativeAuthStore} from "@/store/authStore";
import {syncClub} from "@/store/club";
import {startAd,checkAd} from "@/services/api";
import type {Award} from "./ui/RoyalReward";

const ads=NativeModules.RoyalAds;
export function RewardVideo({show,privacy=false}:{show?:(a:Award)=>void;privacy?:boolean}){
 const teen=useContext(Teen);
 const id=useNativeAuthStore(s=>s.status==="registered"?s.profile?.id:undefined);
 const [message,say]=useState(""),[busy,setBusy]=useState(false);
 const active=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false}},[]);
 if(!ads||teen||(!id&&!privacy))return null;
 async function watch(){
   if(active.current)return;
   active.current=true;setBusy(true);say(privacy?"Opening ad privacy options...":"Preparing your video...");
   const current=()=>alive.current&&useNativeAuthStore.getState().profile?.id===id;
   try{
     const ad=privacy?undefined:await startAd();
     if(!current())return;
     if(ad&&(ad.unit!=="2264173316"||ad.amount!==50))return say("Update the game to unlock this reward.");
     const result=await ads.open(ad?.token??"",ad?.unit??"",privacy);
     if(!current())return;
     if(result==="updated")return say("Ad privacy choices saved.");
     if(result==="optional")return say("Google has no additional privacy options for this region.");
     if(result==="consent_network")return say("Could not reach Google's privacy service. Check your connection and retry.");
     if(result==="consent_timeout")return say("Google's privacy request timed out. Please retry.");
     if(result==="consent_configuration")return say("Google's privacy form is unavailable for this app. Please contact Support. (UMP 3)");
     if(result==="consent_internal")return say("Google's privacy service is temporarily unavailable. Please retry later.");
     if(result==="consent")return say("Open Settings > Ad privacy to review your choices before watching an ad.");
     if(result==="closed")return say("Video closed. Only completed ads earn coins.");
     if(!ad||result!=="earned")return say("Unavailable right now. Please try again later.");
     if(__DEV__)return say("Test ad complete. No live coins awarded.");
     say("Verifying your reward...");
     for(const delay of [0,1500,3000,5000,10000]){
       await new Promise(r=>setTimeout(r,delay));
       if(!current())return;
       const status=await checkAd(ad.token);
       if(!current())return;
       if(status.paid===ad.amount){
         say("50 coins added to your wallet.");
         await syncClub(undefined,data=>{
           const profile=useNativeAuthStore.getState().profile;
           if(profile&&profile.id===id)useNativeAuthStore.setState({profile:{...profile,coins:data.coins}});
         });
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
       {!privacy&&<Text style={{color:"#D2EAE8",fontSize:13}}>Watch one optional ad to the end for 50 coins.</Text>}
     </View>
     <Pressable accessibilityRole="button" disabled={busy} onPress={watch} style={({pressed})=>({minHeight:44,justifyContent:"center",paddingHorizontal:18,backgroundColor:"#FFDA91",opacity:busy||pressed?0.6:1,borderRadius:14})}>
       <Text style={{color:"#142D30",fontWeight:"900"}}>{busy?"Please wait":privacy?"Options":"Watch ad"}</Text>
     </Pressable>
   </View>
   {!!message&&<Text accessibilityLiveRegion="polite" style={{color:"#F4E8BF"}}>{message}</Text>}
 </LinearGradient>
}
