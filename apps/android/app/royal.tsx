import {RoyalReward,type Award} from "@/components/ui/RoyalReward";
import Animated,{ZoomIn,useReducedMotion} from "react-native-reanimated";
import {useEffect,useState} from "react";
import {View,Text,StyleSheet,Pressable,Modal,ScrollView,ActivityIndicator} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import {useLocalSearchParams} from "expo-router";
import {royalCatalog,type ClubAction} from "@getaway-cards/shared";
import {AppScreen} from "@/components/ui/AppScreen";
import {CardBack} from "@/components/game/CardBack";
import {syncClub,useClub} from "@/store/club";
import {useT} from "@/store/language";

type Piece=typeof royalCatalog[number];
function Preview({i}:{i:Piece}){
 return <View style={s.preview}>{i.kind==="frame"||i.kind==="table"||i.kind==="aura"?<Icon name={i.kind==="frame"?"account-circle-outline":i.kind==="table"?"diamond-stone":"star-four-points"} size={50} color={i.color}/>:i.kind==="back"?<CardBack themeId={i.id} width={60}/>:i.kind==="light"?<View style={{borderWidth:3,borderColor:i.color,shadowColor:i.color,elevation:12,borderRadius:8,backgroundColor:"#fff7dc",padding:9}}><Text style={{fontSize:34,color:i.base}}>A♠</Text></View>:<Text style={{fontSize:23,textAlign:"center"}}>{i.icons.slice(0,3).join(" ")}{"\n"}{i.icons.slice(3).join(" ")}</Text>}</View>;
}
function Purchase({item,coins,owned,busy,error,close}:{item:Piece;coins:number;owned:boolean;busy:boolean;error?:string;close:()=>void}){
 const t=useT(),reduced=useReducedMotion();
 const [pending,setPending]=useState(false);
 const locked=busy || pending;
 const confirm=async()=>{
   if(locked)return;
   setPending(true);
   const ok=await syncClub({op:owned?"equip":"buy",id:item.id});
   setPending(false);
   if(ok && owned)close();
 };
 return <Modal transparent visible statusBarTranslucent navigationBarTranslucent animationType={reduced?"none":"fade"} onRequestClose={()=>{if(!pending)close();}}>
  <View style={{flex:1,backgroundColor:"#020815D9",alignItems:"center",justifyContent:"center",padding:16}}>
   <ScrollView style={{width:"100%",maxWidth:440,flexGrow:0}} contentContainerStyle={{paddingVertical:3}}>
    <LinearGradient colors={[item.base,"#151f37","#081523"]} start={{x:0,y:0}} end={{x:1,y:1}} style={{borderColor:item.color,borderWidth:1.5,borderRadius:24,padding:18,gap:14}}>
     <View style={{flexDirection:"row",alignItems:"center",gap:9}}>
      <Icon name={owned?"check-decagram":"crown"} color={item.color} size={24}/>
      <Text accessibilityLiveRegion="polite" style={[s.name,{color:item.color}]}>{owned?t("Added to your collection"):t("Royal Collection")}</Text>
     </View>
     <View style={{flexDirection:"row",alignItems:"center",gap:16}}>
      <Animated.View key={String(owned)} entering={reduced?undefined:ZoomIn.duration(260)} style={{minWidth:105,borderRadius:18,backgroundColor:"#00000035",alignItems:"center",padding:5}}>
       <Preview i={item}/>
      </Animated.View>
      <View style={{flex:1,gap:5}}>
       <Text style={s.title}>{item.name}</Text>
       <Text style={s.note}>{owned?t("Ready to equip"):t("Buy")+"   ◉ "+item.price}</Text>
       <Text style={[s.name,{color:item.color}]}>◉ {coins}{owned?" remaining":"  →  "+(coins-item.price)}</Text>
      </View>
     </View>
     {!!error && <Text accessibilityLiveRegion="polite" style={{color:"#ffbcaa"}}>{error}</Text>}
     <View style={{flexDirection:"row",gap:10}}>
      <Pressable disabled={pending} onPress={close} style={[s.button,s.dim,{flex:1}]}><Text style={s.name}>{owned?t("Later"):t("Cancel")}</Text></Pressable>
      <Pressable disabled={locked || (!owned && coins<item.price)} onPress={()=>void confirm()} style={[s.button,{flex:1.5,backgroundColor:item.color}]}>
        {locked?<ActivityIndicator color="#101827"/>:<Text style={{color:"#101827",fontWeight:"900"}}>{owned?t("Equip"):t("Buy")+"  ◉ "+item.price}</Text>}
      </Pressable>
     </View>
    </LinearGradient>
   </ScrollView>
  </View>
 </Modal>;
}
function ResetClock(){
 const [now,set]=useState(Date.now());
 useEffect(()=>{const timer=setInterval(()=>set(Date.now()),1000);return ()=>clearInterval(timer);},[]);
 return <Text style={s.note}>UTC   ·   {new Date(86400000-now%86400000).toISOString().slice(11,19)} left</Text>;
}
export default function Royal(){
 const {data,id,busy,error}=useClub(),t=useT();
 const params=useLocalSearchParams();
 const [tab,set]=useState(params.daily?"Daily challenges":"Shop");
 const [selected,select]=useState<Piece>();
 const [filter,filterBy]=useState("all");
 const [notice,say]=useState("");
 const daily=tab==="Daily challenges";
 const [award,showAward]=useState<Award>();
 const act=async(action:ClubAction,message:string)=>{say("");if(await syncClub(action,result=>{if(action.op==="claim"){const goal=result.goals.find(g=>g.id===action.id);if(goal)showAward({label:goal.name,source:goal.id==="chest"?"chest":"goal",amount:goal.reward,balance:result.coins});}})&&action.op!=="claim")say(message);};
 const items=royalCatalog.filter(i=>(filter==="all" || (filter==="rare"&&!i.price) || i.kind===filter) && (tab!=="Owned" || data?.owned.includes(i.id)));
 return <AppScreen title="Royal Collection" eyebrow="THE VAULT" back>
 {award&&<RoyalReward award={award} close={()=>showAward(undefined)}/>}
 <LinearGradient colors={["#422966","#1a213e","#0d3540"]} start={{x:0,y:0}} end={{x:1,y:1}} style={s.hero}>
 <Icon name={daily?"treasure-chest":"crown"} color="#ffda82" size={44}/>
 <View style={{flex:1}}><Text style={s.title}>{t(tab)}</Text>{daily?<ResetClock/>:<Text style={s.note}>Cosmetics only   ·   {data?.owned.length??0} / {royalCatalog.length}</Text>}</View>
 <Text style={s.gold}>◉  {data?.coins??"—"}</Text>
 </LinearGradient>
 <View style={s.row}>{["Daily challenges","Shop","Owned"].map(k=><Pressable key={k} onPress={()=>{set(k);filterBy('all');say("");}} style={[s.button,k!==tab && s.dim]}><Text style={{fontWeight:"800",color:k===tab?"#261632":"white"}}>{t(k)}</Text></Pressable>)}</View>
 {!daily && <View style={s.row}>{[["all","All"],["back","Card back"],["light","Card light"],["reactions","Reactions"],["rare","Chest exclusives"]].map(([key,title])=><Pressable key={key} onPress={()=>filterBy(key!)} style={{padding:9,borderRadius:13,borderWidth:1,borderColor:filter===key?"#ffda82":"#36546a"}}><Text style={{color:filter===key?"#ffda82":"#cfdeed"}}>{t(title!)}</Text></Pressable>)}</View>}
 {selected && data && <Purchase item={selected} coins={data.coins} owned={data.owned.includes(selected.id)} busy={busy} error={error} close={()=>select(undefined)}/>}
 {!id && <Text style={s.note}>{t("Sign in with Google")} · Ranked challenges and purchases use your account coins.</Text>}
 {busy && !data && <ActivityIndicator color="#ffda82"/>}
 {error?<Pressable onPress={()=>void syncClub()}><Text style={s.gold}>{error} · {t("Refresh")}</Text></Pressable>:notice?<Text accessibilityLiveRegion="polite" style={s.gold}>{notice}</Text>:null}
 {daily?<><Text style={s.note}>Play Quick Match with other signed-in players. Claim all three to open the chest.</Text>
 {data?.goals.map(g=><View key={g.id} style={[s.goal,g.id==="chest" && {borderColor:"#fcd180",backgroundColor:"#362446"}]}>
 <Icon name={g.claimed?"check-decagram":g.id==="chest"?"treasure-chest":"cards-playing"} size={30} color={g.claimed?"#72e2be":"#ffe2a6"}/>
 <View style={{flex:1,gap:6}}><Text style={s.name}>{t(g.name)}   {g.count}/{g.target}</Text>
 <View style={{height:5,backgroundColor:"#08111f",borderRadius:5}}><View style={{height:5,width:(100*g.count/g.target+"%") as `${number}%`,backgroundColor:"#73dfbb",borderRadius:5}}/></View></View>
 <Pressable disabled={busy || g.claimed || g.count<g.target} onPress={()=>void act({op:"claim",id:g.id},"✦  +"+g.reward+"  ◉")} style={[s.button,(g.claimed || g.count<g.target)&&s.dim]}><Text style={{color:g.claimed || g.count<g.target?"#ffe4a9":"#241832",fontWeight:"800"}}>{g.claimed?t("Claimed"):(g.count>=g.target?t("Claim")+" ":"")+"◉ "+g.reward}</Text></Pressable>
 </View>)}</>:<View style={s.row}>
 {!items.length && <Text style={s.note}>Collect a design in the shop to equip it here.</Text>}
 {items.map(i=>{
 const owned=data?.owned.includes(i.id),on=data?.active.includes(i.id);
 const locked=(!owned&&!i.price)||!data || (!owned && data.coins<i.price);
 const label=owned?t(on?"Remove":"Equip"):!i.price?"Lucky chest":t("Buy")+"  ◉ "+i.price;
 return <LinearGradient key={i.id} colors={[i.base,"#121e33","#0c1929"]} style={[s.tile,{borderColor:on?i.color:i.color+"45"}]}>
 <Text style={[s.note,{color:i.color}]}>{on?"✓  ":""}{t(i.kind==="back"?"Card back":i.kind==="light"?"Card light":i.kind==="frame"?"Profile frame":i.kind==="table"?"Table inlay":i.kind==="aura"?"Card effect":"Reactions")}</Text>
 <Preview i={i}/>
 <Text style={s.name}>{i.name}</Text>
 <Pressable disabled={busy || locked} style={[s.button,{backgroundColor:i.color,opacity:locked?.5:1}]} onPress={()=>owned?void act({op:"equip",id:i.id},i.name+" · "+t(on?"Remove":"Equip")):select(i)}><Text style={{color:"#10162a",fontWeight:"900"}}>{label}</Text></Pressable>
 </LinearGradient>})}</View>}
 </AppScreen>;
}
const s=StyleSheet.create({
 hero:{padding:18,borderRadius:22,flexDirection:"row",alignItems:"center",gap:14,borderWidth:1,borderColor:"#947055"},
 title:{fontSize:21,fontWeight:"900",color:"#fff3da"},gold:{fontSize:17,fontWeight:"900",color:"#ffda82"},
 note:{fontSize:13,color:"#c9d7ea",lineHeight:20},name:{fontSize:15,fontWeight:"800",color:"#fff2df"},
 row:{flexDirection:"row",flexWrap:"wrap",gap:10,marginVertical:10},
 button:{borderRadius:14,paddingVertical:12,paddingHorizontal:15,backgroundColor:"#ffd88d",alignItems:"center",minWidth:80},dim:{backgroundColor:"#263950"},
 tile:{flexGrow:1,flexBasis:149,maxWidth:220,padding:13,borderWidth:1,borderRadius:20,alignItems:"center",gap:9},
 preview:{height:94,alignItems:"center",justifyContent:"center"},
 goal:{padding:14,borderWidth:1,borderColor:"#35526a",backgroundColor:"#122b40",flexDirection:"row",alignItems:"center",borderRadius:18,gap:13,marginVertical:5}
});
