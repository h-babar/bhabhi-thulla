import {Pressable,View,Text} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {useFocusEffect,useRouter} from "expo-router";
import {useState,useCallback} from "react";
import {API_URL} from "@/config/env";
import {useT} from "@/store/language";
import {useNativeAuthStore} from "@/store/authStore";
export function SeasonLink({tab="Rewards",home=false}:{tab?:string;home?:boolean}){
 const router=useRouter(),t=useT();
 const [online,set]=useState<number>();
 const name=useNativeAuthStore(s=>s.profile?.displayName??s.guest?.displayName);
 const hour=new Date().getHours(),night=hour<6||hour>=18;
 useFocusEffect(useCallback(()=>{
   if(!home)return;
   const controller=new AbortController();
   const poll=async()=>{try{
     const response=await fetch(API_URL+"/health",{signal:controller.signal});
     const body=await response.json();
     if(!controller.signal.aborted && Number.isInteger(body.online))set(body.online);
   }catch{set(undefined);}};
   void poll();const timer=setInterval(poll,60000);
   return ()=>{controller.abort();clearInterval(timer);};
 },[home]));
 return <Pressable onPress={()=>router.push(("/season?tab="+encodeURIComponent(tab)) as never)}>
 <LinearGradient colors={night?["#372853","#152439"]:["#125654","#1b3752"]} start={{x:0,y:0}} end={{x:1,y:1}} style={{borderRadius:17,padding:14,marginVertical:6,borderColor:"#8e7850",borderWidth:1,flexDirection:"row",alignItems:"center",gap:12}}>
 <Text style={{fontSize:26,color:"#ffdb8c"}}>{night?"☾":"☀"}</Text>
 <View style={{flex:1}}><Text numberOfLines={1} style={{fontWeight:"900",fontSize:17,color:"#fff0c2"}}>{t("Royal Season")} · {t(tab)}</Text>
 <Text numberOfLines={1} style={{color:"#c2e1e8"}}>{home?(name??"Player")+" · "+t(hour>=18?"Weekly Cup":"Royal Pass")+(online===undefined?"":"  ·  "+online+" online"):t("Royal Pass")+"  /  "+t("Weekly Cup")+"  /  "+t("Career")}</Text></View>
 <Text style={{fontSize:25,color:"#ffdc92"}}>›</Text></LinearGradient></Pressable>;
}
