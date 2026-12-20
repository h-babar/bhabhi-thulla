import {useEffect,useRef,useState} from "react";
import {View,Text,Pressable,StyleSheet,ScrollView} from "react-native";
import {useRouter,useLocalSearchParams} from "expo-router";
import {LinearGradient} from "expo-linear-gradient";
import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import {AppScreen} from "@/components/ui/AppScreen";
import {RoyalReward,type Award} from "@/components/ui/RoyalReward";
import {useNativeAuthStore} from "@/store/authStore";
import {royalPass,type PassBoard} from "@/services/api";

const tabs=["Season","Calendar","Gifts","Career"];
export default function Pass(){
 const token=useNativeAuthStore(a=>a.authToken);
 const router=useRouter(),query=useLocalSearchParams();
 const [tab,pick]=useState(query.view==="career"?3:query.view==="gifts"?2:query.view==="calendar"?1:0),[data,show]=useState<PassBoard>(),[award,celebrate]=useState<Award>();
 const [clock,tick]=useState(Date.now()),[busy,wait]=useState(false),[error,warn]=useState("");
 const locked=useRef(false),skew=useRef(0);
 async function load(action?:string,label="Royal Pass"){
  if(!token||locked.current)return;
  locked.current=true;wait(true);warn("");
  try{
   const next=await royalPass(token,action);
   if(token!==useNativeAuthStore.getState().authToken)return;
   skew.current=next.now-Date.now();show(next);tick(next.now);
   if(next.awarded){
    useNativeAuthStore.setState(a=>a.profile?{profile:{...a.profile,coins:next.coins}}:{});
    celebrate({label,amount:next.awarded,balance:next.coins,item:action===next.box.id?next.box.title:undefined,source:"goal"});
   }
  }catch(e){warn(e instanceof Error?e.message:"Try again when connected.")}
  finally{locked.current=false;wait(false)}
 }
 useEffect(()=>{void load();const t=setInterval(()=>tick(Date.now()+skew.current),30000);return ()=>clearInterval(t)},[token]);
 const day=Math.floor(clock/86400000);
 useEffect(()=>{if(data&&day!==Math.floor(data.now/86400000))void load()},[day]);
 const mins=Math.max(0,Math.ceil(((data?.end??clock)-clock)/60000));
 const nextTier=data?.tiers.find(t=>t.goal>data.points);
 function button(label:string,fn:()=>void,enabled=true){
  return <Pressable accessibilityRole="button" disabled={busy||!enabled} onPress={fn} style={({pressed})=>[s.btn,(!enabled||busy)&&s.inactive,pressed&&{opacity:.7}]}><Text style={[s.dark,(!enabled||busy)&&s.muted]}>{label}</Text></Pressable>
 }
 function claim(r:{id:string;claimed:boolean},label:string,eligible:boolean,source:string){
  return button(r.claimed?"Collected":eligible?label:"Locked",()=>void load(r.id,source),eligible&&!r.claimed)
 }
 return <AppScreen back title="Royal Pass" eyebrow="FREE  /  MONTHLY SEASON">
 {!token?<View style={s.card}><Text style={s.title}>Save your rewards</Text><Text style={s.copy}>Sign in with Google to join the season on all your devices.</Text>{button("Sign in",()=>router.push("/auth"))}</View>:null}
 {!!error&&<View style={s.card}><Text accessibilityRole="alert" style={s.copy}>{error}</Text>{button("Refresh",()=>void load())}</View>}
 {busy&&!data&&<Text style={s.copy}>Opening your season…</Text>}
 {data&&token&&<>
 <LinearGradient colors={["#124948","#112f43","#28233d"]} start={{x:0,y:0}} end={{x:1,y:1}} style={s.hero}>
  <View style={s.row}><Icon name="crown" size={34} color="#ffce76"/><View style={{flexGrow:1}}>
  <Text style={s.gold}>{new Date(data.start).toLocaleString("en",{month:"long",timeZone:"UTC"}).toUpperCase()}  ·  {data.title}</Text>
  <Text style={s.title}>{data.points} pass points</Text></View>
  <Text style={s.copy}>Ends in {Math.floor(mins/1440)}d {Math.floor(mins/60)%24}h {mins%60}m</Text></View>
  <View style={s.track}><View style={{height:7,borderRadius:8,width:(Math.min(100,100*data.points/(nextTier?.goal??1600))+"%") as any,backgroundColor:"#78f2cd"}}/></View>
  <Text style={s.copy}>{nextTier?nextTier.goal-data.points+" to the next tier":"All tiers unlocked"}  ·  {data.coins.toLocaleString()} coins</Text>
 </LinearGradient>
 <View style={s.row}>{tabs.map((label,i)=><Pressable key={label} accessibilityRole="tab" accessibilityState={{selected:tab===i}} onPress={()=>pick(i)} style={[s.tab,tab===i&&{borderColor:"#ffcf7d",backgroundColor:"#3c3940"}]}><Text style={tab===i?s.gold:s.copy}>{label}</Text></Pressable>)}</View>
 {tab===0&&<>
 <Text style={s.copy}>Finish a ranked game for 10 points or win for 30. Double pass points on weekends. Tier 10 unlocks Crown Keeper. Collect before the monthly reset at midnight UTC.</Text>
 <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{gap:10,paddingVertical:12}}>
 {data.tiers.map((t,i)=><View key={t.id} style={[s.card,{width:152},data.points>=t.goal&&!t.claimed&&s.ready]}>
 <Text style={s.gold}>TIER {i+1}  ·  {t.goal} pts</Text><Icon name={t.claimed?"check-decagram":data.points>=t.goal?"treasure-chest":"lock-outline"} size={36} color={t.claimed?"#8bedc7":"#fcd087"}/>
 <Text style={s.title}>+{t.amount}</Text>{claim(t,"Collect",data.points>=t.goal,"Tier "+(i+1))}</View>)}</ScrollView>
 <View style={s.card}><Text style={s.title}>Weekend rush</Text><Text style={s.copy}>{data.weekend.active?Math.min(data.weekend.games,3)+" / 3 ranked games complete":"Saturday and Sunday · UTC"} · Finish three ranked games for 100 bonus coins.</Text>{claim(data.weekend,"Collect 100",data.weekend.games>=3,"Weekend rush")}</View></>}
 {tab===1&&<>
 <View style={s.card}><Text style={s.title}>Day {data.calendar.position} of 30</Text><Text style={s.copy}>Collect once per UTC day. Missed days never erase progress. Your next calendar starts after day 30.</Text>
 {claim(data.calendar,"Collect "+data.calendar.days[data.calendar.position-1]+" coins",true,"Day "+data.calendar.position)}</View>
 <View style={s.row}>{data.calendar.days.map((n,i)=>{
 const today=i+1===data.calendar.position,done=i+1<data.calendar.position||today&&data.calendar.claimed;
 return <View key={i} style={[s.day,today&&s.ready]}><Text style={s.copy}>Day {i+1}</Text><Icon name={done?"check-circle":n>=150?"gift":"circle-multiple"} color={done?"#79eec8":"#f9d690"} size={22}/><Text style={s.gold}>+{n}</Text></View>})}</View></>}
 {tab===2&&<>
 <View style={s.card}><Icon name="treasure-chest" size={38} color="#efbbff"/><Text style={s.title}>Daily mystery box</Text><Text style={s.copy}>{data.box.claimed?"You found "+data.box.amount+" coins · "+data.box.title+" title. Equip it in Career.":"Free every day · One of seven equal chances for 15–100 coins and a matching title. Duplicate titles keep the coins."}</Text>{claim(data.box,"Open free box",true,"Mystery box")}</View>
 <View style={s.card}><Text style={s.title}>Comeback gift</Text><Text style={s.copy}>Below 100 coins after three consecutive ranked losses in the last seven days? Stay to the end to qualify once per UTC week.</Text>{claim(data.comeback,"Collect 75",data.comeback.eligible,"Comeback gift")}</View>
 {data.milestones.map(m=><View key={m.n} style={s.card}><Text style={s.gold}>{m.n} consecutive wins · {m.amount} coins</Text>{claim(m,"Claim milestone",data.best>=m.n,"Streak of "+m.n)}</View>)}
 </>}
 {tab===3&&<>
 <View style={s.row}>{[["Ranked wins",data.wins+"/"+data.played],["Current streak",data.current],["Best streak",data.best],["Thullas given",data.given],["Largest Thulla",data.largest?data.largest+" cards":"—"],["Fastest first escape",data.fastest?data.fastest+" tricks":"—"]].map(([label,value])=><View key={label} style={[s.card,{flexGrow:1,minWidth:145}]}><Text style={s.copy}>{label}</Text><Text style={s.title}>{value}</Text></View>)}</View>
 <View style={s.card}><Text style={s.gold}>STRONGEST RIVAL</Text><Text style={s.copy}>{data.rival?"@"+data.rival.name+" · "+data.rival.games+" meetings · First finishes "+data.rival.wins+" to "+data.rival.losses:"Meet a ranked opponent twice to start a rivalry."}</Text>{button("Country rankings",()=>router.push({pathname:"/rankings",params:{scope:"country"}} as never))}</View>
 <Text style={s.title}>Choose a table title</Text><Text style={s.copy}>Your badge appears at your next online table. Rookie restores your rank badge.</Text>
 {data.titles.map(t=><View style={[s.card,s.row]} key={t.name}><View style={{flexGrow:1}}><Text style={s.gold}>{t.name}</Text><Text style={s.copy}>{t.goal}</Text></View>{button(t.name===data.title?"Selected":t.earned?"Equip":"Locked",()=>void load("title:"+t.name),t.earned&&data.title!==t.name)}</View>)}
 </>}
 </>}
 {award&&<RoyalReward award={award} close={()=>celebrate(undefined)}/>}
 </AppScreen>
}
const s=StyleSheet.create({
 hero:{padding:16,borderRadius:20,gap:9,borderColor:"#928361",borderWidth:1},
 row:{flexDirection:"row",alignItems:"center",gap:8,flexWrap:"wrap",marginVertical:6},
 card:{padding:14,gap:9,borderWidth:1,borderColor:"#345566",backgroundColor:"#102c3f",borderRadius:16,marginVertical:5},
 day:{padding:10,minWidth:81,alignItems:"center",gap:4,backgroundColor:"#142b42",borderRadius:12,borderWidth:1,borderColor:"#375469"},
 ready:{backgroundColor:"#164b49",borderColor:"#ffd987"},track:{backgroundColor:"#061e2a",borderRadius:8},
 title:{color:"#fff2d8",fontWeight:"900",fontSize:21},copy:{color:"#d4e7ec",fontSize:14,lineHeight:20},gold:{color:"#ffdc93",fontWeight:"800"},
 btn:{backgroundColor:"#ffd584",borderRadius:13,paddingHorizontal:14,minHeight:44,alignItems:"center",justifyContent:"center"},
 tab:{borderWidth:1,borderColor:"#42616f",borderRadius:13,justifyContent:"center",minHeight:44,paddingHorizontal:14},
 inactive:{backgroundColor:"#1c4053"},muted:{color:"#b5d1de"},dark:{color:"#1c2833",fontWeight:"900"}
})
