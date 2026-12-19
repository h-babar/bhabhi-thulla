import {useEffect,useState,useRef} from "react";
import {Animated,Easing,Text,View} from "react-native";
import {useReducedMotion} from "react-native-reanimated";
import type {PublicGameState} from "@getaway-cards/shared";
import {useNativeAuthStore} from "@/store/authStore";
export function RematchCountdown({state}:{state:PublicGameState}){
 const vote=state.rematch!;
 const reduced=useNativeAuthStore(s=>(s.profile??s.guest)?.preferences.reducedMotion);
 const still=useReducedMotion()||reduced;
 const [now,tick]=useState(Date.now);
 const duration=Math.max(1,vote.expiresAt-vote.requestedAt);
 const progress=useRef(new Animated.Value(1)).current;
 useEffect(()=>{
  const left=Math.max(0,vote.expiresAt-Date.now());
  progress.setValue(Math.min(1,left/duration));
  const anim=Animated.timing(progress,{toValue:0,duration:left,useNativeDriver:true,easing:Easing.linear,isInteraction:false});
  if(!still)anim.start();
  const timer=setInterval(()=>{tick(Date.now());if(Date.now()>=vote.expiresAt)clearInterval(timer)},500);
  return ()=>{anim.stop();clearInterval(timer)};
 },[vote.expiresAt,duration,progress,still]);
 const left=Math.max(0,Math.ceil((vote.expiresAt-now)/1000));
 return <View style={{gap:8,backgroundColor:"#0b293e",borderRadius:15,padding:12}}>
 <Text style={{fontWeight:"900",color:"#ffdd92"}}>{left?"Rematch · "+left+"s remaining":"Voting closed"}</Text>
 <View style={{backgroundColor:"#365367",height:4,borderRadius:4,overflow:"hidden"}}><Animated.View style={{height:4,backgroundColor:left<10?"#ff9972":"#72efce",transformOrigin:"left",transform:[{scaleX:still?Math.min(1,left*1000/duration):progress}]}}/></View>
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>
 {vote.requiredPlayerIds.map(id=>{
 const yes=vote.acceptedPlayerIds.includes(id);
 return <Text key={id} style={{color:yes?"#84ffda":"#ffdc99",padding:7,borderRadius:10,backgroundColor:"#173b4a",fontWeight:"700"}}>{yes?"✓ ":"◷ "}{state.players.find(p=>p.id===id)?.username??"Departed"}</Text>
 })}</View></View>
}
