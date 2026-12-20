import {useCallback,useEffect,useRef,useState} from "react";
import {Animated,Modal,Pressable,Text,StyleSheet,View,ScrollView} from "react-native";
import {useFocusEffect,useRouter} from "expo-router";
import {LinearGradient} from "expo-linear-gradient";
import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {useReducedMotion} from "react-native-reanimated";
import {useNativeAuthStore} from "@/store/authStore";
import {royalPass,type PassBoard} from "@/services/api";

export function PassEntry({place,name,offline=false}:{place:"home"|"events"|"profile"|"results";name?:string;offline?:boolean}){
 const router=useRouter(),token=useNativeAuthStore(s=>s.authToken);
 const [board,set]=useState<PassBoard>(),[lesson,offer]=useState(false);
 const reduce=useNativeAuthStore(s=>s.profile?.preferences.reducedMotion??s.guest?.preferences.reducedMotion);
 const system=useReducedMotion(),progress=useRef(new Animated.Value(1)).current;
 const home=place==="home",result=place==="results";
 useFocusEffect(useCallback(()=>{
  let active=true;
  set(undefined);
  if(token&&!offline)void royalPass(token).then(b=>{if(active)set(b)}).catch(()=>{});
  if(home)void AsyncStorage.getItem("intro.lesson.v1").then(value=>{if(!value&&active&&!useNativeAuthStore.getState().profile?.stats?.gamesPlayed)offer(true)}).catch(()=>{});
  return ()=>{active=false;offer(false)};
 },[token,offline,home]));
 const streak=board?.current??0;
 useEffect(()=>{
  if(!result||!streak||reduce||system)return;
  progress.setValue(.72);
  const anim=Animated.spring(progress,{toValue:1,useNativeDriver:true,friction:5});
  anim.start();return ()=>anim.stop();
 },[result,streak,reduce,system,progress]);
 const dismiss=()=>{offer(false);void AsyncStorage.setItem("intro.lesson.v1","yes").catch(()=>{})};
 if(result&&![3,5,10,20].includes(streak))return null;
 const career=place==="profile";
 const goal=board?.tiers.find(t=>!t.claimed);
 const prompt=board&&!board.calendar.claimed?"Day "+board.calendar.position+" ready":board&&!board.box.claimed?"Free mystery box":goal?goal.goal<=board!.points?"Tier reward ready":(goal.goal-board!.points)+" points to next tier":"Explore your rewards";
 const label=result?["","","","Triple crown","","Five on fire"][streak]??(streak===10?"Perfect ten":"Royal dynasty"):home?"Welcome, "+name:career?"Career & titles":"Royal Pass";
 const open=()=>router.push({pathname:"/pass",params:{view:career?"career":result?"gifts":home&&board&&!board.calendar.claimed?"calendar":home&&board&&!board.box.claimed?"gifts":"season"}} as never);
 return <View style={{gap:8}}>
 <Animated.View style={{transform:[{scale:progress}]}}>
 <Pressable accessibilityRole="button" onPress={open}>
 <LinearGradient colors={result?["#753834","#553953","#222139"]:["#164c4b","#143348","#272847"]} start={{x:0,y:0}} end={{x:1,y:1}} style={s.hero}>
 <Icon name={result?"fire":career?"medal-outline":"crown"} size={29} color="#ffda91"/>
 <View style={{flex:1,gap:3}}><Text numberOfLines={1} style={s.title}>{label}</Text>
 <Text style={s.copy}>{result?streak+" ranked wins in a row · View milestone rewards":board?(home?board.wins+" ranked wins · "+board.current+" streak · ":"")+prompt:offline?"Offline · Practice your next move":"30 days of rewards · Monthly season"}</Text></View>
 <Text style={s.gold}>{result?"Gifts":career?"Stats":"Royal Pass"}  ›</Text></LinearGradient></Pressable></Animated.View>
 {home&&<View style={s.row}><Pressable onPress={()=>router.push("/lesson" as never)} style={s.button}><Text style={s.gold}>Learn in 3 moves</Text></Pressable>
 <Pressable style={s.button} onPress={()=>router.push({pathname:"/prepare",params:{players:"4",difficulty:"normal",...(!board||offline||board.coins<100?{practice:"1"}:{})}} as never)}><Text style={s.gold}>{!board||offline||board.coins<100?"Free practice":"Quick table · 4 seats"}</Text></Pressable></View>}
 <Modal visible={lesson} transparent animationType={reduce||system?"none":"fade"} onRequestClose={dismiss}>
 <View style={s.shade}><ScrollView style={{maxWidth:520,width:"100%",backgroundColor:"#102939",borderRadius:22}} contentContainerStyle={{padding:24,gap:14}}>
 <Text style={s.gold}>♠   YOUR FIRST HAND</Text><Text style={s.title}>Escape before the last player</Text>
 <Text style={s.copy}>Follow the suit if you can. When you can’t, play a different suit to give a Thulla. Empty your hand to escape.</Text>
 <Pressable style={[s.button,{backgroundColor:"#ffd88e"}]} onPress={()=>{dismiss();router.push("/lesson" as never)}}><Text style={{color:"#102939",fontWeight:"900"}}>Try three practice moves</Text></Pressable>
 <Pressable style={s.button} onPress={dismiss}><Text style={s.gold}>Skip for now</Text></Pressable>
 </ScrollView></View></Modal></View>
}
const s=StyleSheet.create({
 hero:{padding:13,borderRadius:17,borderWidth:1,borderColor:"#8d805a",flexDirection:"row",alignItems:"center",gap:11},
 row:{flexDirection:"row",gap:8,flexWrap:"wrap"},button:{minHeight:44,paddingHorizontal:16,alignItems:"center",justifyContent:"center",backgroundColor:"#16384a",borderRadius:13,flexGrow:1},
 title:{fontSize:18,fontWeight:"900",color:"#fff1ce"},copy:{fontSize:14,lineHeight:20,color:"#c4e5e5"},gold:{fontWeight:"800",color:"#ffda91"},
 shade:{flex:1,justifyContent:"center",alignItems:"center",padding:20,backgroundColor:"#030c19dd"}
});
