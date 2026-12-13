import {useEffect,useState} from "react";
import {View,Text,StyleSheet,Pressable,Alert,ActivityIndicator} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import {useLocalSearchParams} from "expo-router";
import {royalCatalog,type ClubAction} from "@getaway-cards/shared";
import {AppScreen} from "@/components/ui/AppScreen";
import {CardBack} from "@/components/game/CardBack";
import {syncClub,useClub} from "@/store/club";
import {useT} from "@/store/language";

function ResetClock(){
 const [now,set]=useState(Date.now());
 useEffect(()=>{const timer=setInterval(()=>set(Date.now()),1000);return ()=>clearInterval(timer);},[]);
 return <Text style={s.note}>UTC   ·   {new Date(86400000-now%86400000).toISOString().slice(11,19)} left</Text>;
}
export default function Royal(){
 const {data,id,busy,error}=useClub(),t=useT();
 const params=useLocalSearchParams();
 const [tab,set]=useState(params.daily?"Daily challenges":"Shop");
 const [notice,say]=useState("");
 const daily=tab==="Daily challenges";
 const act=async(action:ClubAction,message:string)=>{say("");if(await syncClub(action))say(message);};
 const items=royalCatalog.filter(i=>tab!=="Owned" || data?.owned.includes(i.id));
 return <AppScreen title="Royal Collection" eyebrow="THE VAULT" back>
 <LinearGradient colors={["#422966","#1a213e","#0d3540"]} start={{x:0,y:0}} end={{x:1,y:1}} style={s.hero}>
 <Icon name={daily?"treasure-chest":"crown"} color="#ffda82" size={44}/>
 <View style={{flex:1}}><Text style={s.title}>{t(tab)}</Text>{daily?<ResetClock/>:<Text style={s.note}>Cosmetics only   ·   {data?.owned.length??0} / {royalCatalog.length}</Text>}</View>
 <Text style={s.gold}>◉  {data?.coins??"—"}</Text>
 </LinearGradient>
 <View style={s.row}>{["Daily challenges","Shop","Owned"].map(k=><Pressable key={k} onPress={()=>{set(k);say("");}} style={[s.button,k!==tab && s.dim]}><Text style={{fontWeight:"800",color:k===tab?"#261632":"white"}}>{t(k)}</Text></Pressable>)}</View>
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
 const locked=!data || (!owned && data.coins<i.price);
 const label=owned?t(on?"Remove":"Equip"):t("Buy")+"  ◉ "+i.price;
 return <LinearGradient key={i.id} colors={[i.base,"#121e33","#0c1929"]} style={[s.tile,{borderColor:on?i.color:i.color+"45"}]}>
 <Text style={[s.note,{color:i.color}]}>{on?"✓  ":""}{t(i.kind==="back"?"Card back":i.kind==="light"?"Card light":"Reactions")}</Text>
 <View style={s.preview}>{i.kind==="back"?<CardBack themeId={i.id} width={60}/>:i.kind==="light"?<View style={{borderWidth:3,borderColor:i.color,shadowColor:i.color,elevation:12,borderRadius:8,backgroundColor:"#fff7dc",padding:9}}><Text style={{fontSize:34,color:i.base}}>A♠</Text></View>:<Text style={{fontSize:23,textAlign:"center"}}>{i.icons.slice(0,3).join(" ")}{"\n"}{i.icons.slice(3).join(" ")}</Text>}</View>
 <Text style={s.name}>{i.name}</Text>
 <Pressable disabled={busy || locked} style={[s.button,{backgroundColor:i.color,opacity:locked?.5:1}]} onPress={()=>owned?void act({op:"equip",id:i.id},i.name+" · "+t(on?"Remove":"Equip")):Alert.alert(i.name,label,[{text:t("Cancel"),style:"cancel"},{text:t("Buy"),onPress:()=>void act({op:"buy",id:i.id},"✓ "+i.name)}])}><Text style={{color:"#10162a",fontWeight:"900"}}>{label}</Text></Pressable>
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
