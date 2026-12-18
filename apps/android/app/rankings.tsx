import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import {rankTier,RANK_TIERS,flag,countries,type WorldPlayer,type WorldBoard} from "@getaway-cards/shared";
import {useFocusEffect,useRouter} from "expo-router";
import {LinearGradient} from "expo-linear-gradient";
import {useCallback,useState,useEffect,useRef} from "react";
import {ActivityIndicator,Modal,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {AppScreen} from "@/components/ui/AppScreen";
import {ClubEntrance} from "@/components/ui/ClubMotion";
import {ClubArtwork} from "@/components/ui/ClubArtwork";
import {PlayerAvatar} from "@/components/ui/PlayerAvatar";
import {useNativeAuthStore} from "@/store/authStore";
import {useFriendsStore} from "@/store/friendsStore";
import {claimSeason,loadWorld} from "@/services/api";

const gold="#ffdc8c",mint="#87ebd3",medals=[gold,"#daebff","#ffad80"];
function Chips({choices,value,select}:{choices:string[];value:string;select:(v:string)=>void}){
 return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}} contentContainerStyle={s.line}>
 {choices.map(v=><Pressable accessibilityRole="button" accessibilityState={{selected:v===value}} key={v} onPress={()=>select(v)} style={[s.chip,v===value&&s.active]}><Text style={[s.txt,v===value&&{color:"#112334"}]}>{v}</Text></Pressable>)}
 </ScrollView>
}
function Rank({r,open}:{r:WorldPlayer;open:()=>void}){
 return <Pressable onPress={open} style={[s.row,r.mine&&s.mine]}>
  <Text style={[s.txt,{width:48,color:medals[r.place-1]??mint}]}>#{r.place||r.world}</Text>
  <PlayerAvatar name={r.username} avatarId={r.avatar} size={27}/>
  <View style={{flex:1}}><Text numberOfLines={1} style={s.txt}>{flag(r.country)} @{r.username}{r.mine?" · You":""}</Text>
   <Text style={[s.note,{color:rankTier(r.career).color}]}>{rankTier(r.career).name} · {r.games} games</Text></View>
  {!!r.movement&&<Text style={{color:r.movement>0?mint:"#ff9690",fontSize:11}}>{r.movement>0?"▲":"▼"}{Math.abs(r.movement)}</Text>}
  <Text style={s.gold}>{r.value}</Text>
 </Pressable>
}
export default function RankingsScreen(){
 const router=useRouter(),token=useNativeAuthStore(s=>s.authToken);
 const [scope,S]=useState("World"),[period,P]=useState("Career"),[metric,M]=useState("RP"),[page,G]=useState(0);
 const [country,C]=useState(""),[query,Q]=useState(""),[search,F]=useState(""),[detail,D]=useState<WorldPlayer>();
 const [board,B]=useState<WorldBoard>(),[version,V]=useState(0),[message,N]=useState(""),[busy,A]=useState(false);
 const ref=useRef<ScrollView>(null);
 const me=board?.me, next=RANK_TIERS.find(t=>t.min>(me?.career??0));
 useEffect(()=>{const timer=setTimeout(()=>{F(query);G(0)},300);return ()=>clearTimeout(timer)},[query]);
 useFocusEffect(useCallback(()=>{
  let live=true;
  B(undefined);
  if(token){useFriendsStore.getState().authenticate(token);
   void loadWorld(token,{period,scope,metric,search,page:String(page),country}).then(b=>{if(live){B(b);ref.current?.scrollTo({y:0,animated:false})}}).catch(()=>{if(live)N("Standings unavailable. Tap refresh to retry.")})}
  return ()=>{live=false};
 },[token,scope,metric,period,page,search,country,version]));
 const collect=async(week:boolean)=>{
  if(!token||busy)return;A(true);
  try{const r=await claimSeason(token,week);
   if(useNativeAuthStore.getState().profile?.id===r.profile.id){
    useNativeAuthStore.setState({profile:r.profile});N(r.coins?"Collected "+r.coins.toLocaleString()+" coins!":"Already collected");V(v=>v+1)
   }
  }catch{N("Could not confirm this reward. Refresh to check.")}finally{A(false)}
 };
 const reset=()=>{G(0);Q("");N("")};
 const podium=!page&&!search&&board?.entries.length&&board.entries[0]!.games>0&&metric!=="Earnings";
 return <AppScreen title="World Rankings" eyebrow="WORLD CHAMPIONS" scroll={false} back right={<Pressable accessibilityLabel="Refresh" onPress={()=>{N("");V(v=>v+1)}}><Icon name="refresh" size={25} color={gold}/></Pressable>}>
 <Chips choices={["World","Country","Friends","League","Hall of Fame"]} value={scope==="Hall"?"Hall of Fame":scope} select={v=>{reset();S(v==="Hall of Fame"?"Hall":v);C("");P("Career");M("RP")}}/>
 <ScrollView ref={ref} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:9,paddingVertical:8}}>
 {!token?<Text onPress={()=>router.push("/auth" as never)} style={s.gold}>Sign in to join the world rankings →</Text>:<>
 {scope!=="Hall"&&<>
 <Chips choices={["Career","Today","Week","Month"]} value={period} select={v=>{reset();P(v);if(metric==="Rising")M("RP")}}/>
 <Chips choices={["RP","Firsts","Streak","Thullas","Escape %","Lowest loss","Rising","Earnings","Activity"]} value={metric} select={v=>{reset();M(v);if(v==="Rising")P("Week")}}/>
 {scope==="Country"&&<>
 <TextInput style={s.input} placeholder="Your country · type to explore others" placeholderTextColor="#bcd6de" value={country} onChangeText={v=>{C(v);G(0)}}/>
 {!!country&&!countries[country]&&<Chips value="" choices={Object.keys(countries).filter(c=>c.toLowerCase().includes(country.toLowerCase())).slice(0,8)} select={C}/>}
 {!me?.country&&<Text style={s.gold} onPress={()=>router.push("/edit-profile" as never)}>Choose your flag in Profile →</Text>}
 </>}
 <TextInput style={s.input} placeholder="Find a player by username" placeholderTextColor="#bcd6de" autoCapitalize="none" value={query} onChangeText={Q}/>
 </>}
 {!!message&&<Text style={s.gold}>{message}</Text>}
 {!board&&!message&&<ActivityIndicator color={gold}/>}
 {board&&<>
 {!!board.weekly&&<Text style={s.gold} onPress={()=>collect(true)}>Claim weekly prize · {board.weekly} coins</Text>}
 {!!board.monthly&&<Text style={s.gold} onPress={()=>collect(false)}>Claim monthly prize · {board.monthly} coins</Text>}
 {scope==="Hall"?<>
 <Text style={s.gold}>Hall of Fame · Past champions</Text>
 {board.history.map(v=><Text key={v} style={[s.txt,s.chip]}>{v}</Text>)}
 {!board.history.length&&<Text style={s.note}>The first champions appear after a completed week or month.</Text>}
 <Text style={s.gold}>Career leaders</Text>
 </>:<Text style={s.note}>{board.total} players · {metric} · {period} · Arrows show daily world movement{metric==="Lowest loss"||metric==="Escape %"?" · 30 games required":""}</Text>}
 {!!podium&&<ClubEntrance style={s.stage}>
 <ClubArtwork scene="palace"/>
 <LinearGradient colors={["#06203444","#06192ff5"]} style={StyleSheet.absoluteFill}/>
 {[1,0,2].map(i=>{
  const r=board.entries[i],color=medals[i]!;
  return r&&r.games>0?<Pressable key={i} style={[s.pillar,{borderColor:color,paddingTop:i===0?16:6}]} onPress={()=>D(r)}>
   <Icon name={i?"medal":"crown"} color={color} size={i?19:28}/>
   <PlayerAvatar name={r.username} avatarId={r.avatar} size={i?32:43}/>
   <Text numberOfLines={1} style={s.txt}>#{r.place} {r.username}</Text><Text style={[s.gold,{color}]}>{r.value} {metric}</Text>
  </Pressable>:<View key={i} style={{flex:1}}/>
 })}
 </ClubEntrance>}
 {board.entries.map(r=><Rank key={r.id} r={r} open={()=>D(r)}/>)}
 {!board.total&&<Text style={s.note}>No qualifying players here yet. Try another filter.</Text>}
 <View style={[s.line,{justifyContent:"space-between"}]}>
 <Text disabled={!page} style={[s.gold,!page&&{opacity:.3}]} onPress={()=>G(page-1)}>‹ Previous</Text>
 <Text style={s.note}>{page+1} / {Math.max(1,Math.ceil(board.total/25))}</Text>
 <Text disabled={(page+1)*25>=board.total} style={[s.gold,(page+1)*25>=board.total&&{opacity:.3}]} onPress={()=>G(page+1)}>Next ›</Text>
 </View>
 </>}
 </>}
 <View style={s.panel}>
 <Text style={s.gold}>Earn rank points</Text>
 <Text style={s.txt}>4 seats   +30   +15   +5   −20{"\n"}5 seats   +40   +20   +10   +5   −25{"\n"}6 seats   +50   +25   +15   +10   +5   −30</Text>
 <Text style={s.note}>Online Match with another human only. Stakes never change RP. First win each UTC day +10. First-place streaks of 3, 5 and 10 earn +15, +30 and +75. Beat a player 500 RP ahead as winner for +10. Escape without taking a Thulla for +5. Leaving costs 10 RP, then 15 on repeat departures that day. Career RP stops at zero.</Text>
 <Text style={s.gold}>Top 100 · Weekly and monthly prizes</Text>
 <Text style={s.note}>Positive RP required. Weeks start Monday UTC. Claim during the next period. Weekly winners get Molten Gold, monthly winners get Crimson Monarch. First promotion to each league earns 500 coins.</Text>
 <Text style={s.txt}>Place      Week     Month{"\n"}1             10,000     50,000{"\n"}2               7,500     30,000{"\n"}3               5,000     20,000{"\n"}4–10         2,500     10,000{"\n"}11–50       1,000       5,000{"\n"}51–100        500       2,500</Text>
 </View>
 </ScrollView>
 {me&&<Pressable style={[s.row,s.mine]} onPress={()=>D(me)}>
 <Icon name="earth" color={mint} size={22}/><View style={{flex:1}}><Text style={s.txt}>World #{me.world} · {rankTier(me.career).name} · {me.career} RP</Text>
 <Text style={s.note}>{next?(next.min-me.career)+" RP to "+next.name:"Royal Champion"}{me.place?"   ·   Here #"+me.place:""}</Text></View><Icon name="chevron-up" color={gold} size={24}/></Pressable>}
 <Modal transparent visible={!!detail} animationType="fade" onRequestClose={()=>D(undefined)}>
 <View style={s.veil}>{detail&&<ScrollView style={{maxWidth:480,width:"100%",flexGrow:0}} contentContainerStyle={s.panel}>
 <View style={s.line}><PlayerAvatar name={detail.username} avatarId={detail.avatar}/><View style={{flex:1}}><Text style={s.gold}>@{detail.username} {flag(detail.country)}</Text><Text style={s.txt}>{detail.title||rankTier(detail.career).name}</Text></View>
 <Icon name="close-circle-outline" color={gold} size={32} onPress={()=>D(undefined)}/></View>
 <Text style={s.txt}>World #{detail.world} {detail.local?" · "+detail.country+" #"+detail.local:""} · {detail.career} RP</Text>
 <Text style={s.gold}>{period} · {detail.games} games · {detail.wins} first escapes</Text>
 <Text style={s.txt}>{detail.games?Math.round(100*(1-detail.lost/detail.games))+"% escaped · "+Math.round(100*detail.lost/detail.games)+"% Bhabhi":"No games yet"}{"\n"}Best streak · {detail.best}   |   Thullas · {detail.given} given / {detail.received} taken</Text>
 {!detail.mine&&<Pressable style={[s.chip,s.active]} onPress={()=>{const friends=useFriendsStore.getState();if(detail.friend){friends.invite(detail.id);router.push("/(tabs)/social" as never)}else friends.sendRequest(detail.id);D(undefined);N("Check Friends for request status.")}}><Text style={{textAlign:"center",fontWeight:"900",color:"#132632"}}>{detail.friend?"Invite to table":"Add friend"}</Text></Pressable>}
 </ScrollView>}</View></Modal>
 </AppScreen>
}
const s=StyleSheet.create({
 line:{flexDirection:"row",gap:7,alignItems:"center"},
 row:{flexDirection:"row",alignItems:"center",gap:8,borderRadius:13,padding:9,backgroundColor:"#123149"},
 mine:{backgroundColor:"#124348",borderWidth:1,borderColor:"#65bca6"},
 txt:{fontSize:13,fontWeight:"700",color:"#fff6e5",lineHeight:19},
 note:{fontSize:12,color:"#bcd6e2",lineHeight:18},
 gold:{fontWeight:"900",color:gold,fontSize:14,paddingVertical:5},
 chip:{backgroundColor:"#21435b",paddingHorizontal:13,paddingVertical:8,borderRadius:18},
 active:{backgroundColor:gold},input:{backgroundColor:"#0c253b",color:"white",paddingHorizontal:15,paddingVertical:8,borderRadius:12},
 stage:{overflow:"hidden",borderRadius:20,flexDirection:"row",alignItems:"flex-end",paddingHorizontal:10,paddingTop:14,gap:6},
 pillar:{flex:1,alignItems:"center",backgroundColor:"#061a32bd",borderTopLeftRadius:28,borderTopRightRadius:28,borderTopWidth:2,gap:3,padding:5},
 veil:{backgroundColor:"#000b",flex:1,alignItems:"center",justifyContent:"center",padding:16},
 panel:{backgroundColor:"#102c42",borderColor:"#a59163",borderWidth:1,padding:18,borderRadius:20,gap:10}
})
