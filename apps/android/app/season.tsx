import {RewardVideo} from "@/components/RewardVideo";
import {Chest,Wheel,RoyalReward,type Award} from "@/components/ui/RoyalReward";
import {wheelOdds} from "@getaway-cards/shared";
import {Phrase} from "@/store/language";
import {useState,useEffect,useRef} from "react";
import {View,Text,StyleSheet,TextInput,Pressable,Animated,Share,Alert} from "react-native";
import {useReducedMotion} from "react-native-reanimated";
import {useLocalSearchParams,useRouter} from "expo-router";
import {LinearGradient} from "expo-linear-gradient";
import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import {royalCatalog,type ClubAction} from "@getaway-cards/shared";
import {useClub,syncClub} from "@/store/club";
import {AppScreen} from "@/components/ui/AppScreen";
import {useT} from "@/store/language";

export default function Season(){
 const {data,id,busy,error}=useClub(),board=data?.seasonBoard,t=useT(),router=useRouter();
 const params=useLocalSearchParams(),[tab,choose]=useState(String(params.tab??"Rewards"));
 const [input,set]=useState(""),[reason,select]=useState("Chat"),[message,say]=useState("");
 const [reward,show]=useState<Award>(),[odds,explain]=useState(false);
 const [now,clock]=useState(Date.now);
 const motion=useRef(new Animated.Value(0)).current,still=useReducedMotion();
 useEffect(()=>{
  const timer=setInterval(()=>clock(Date.now()),1000);
  return ()=>clearInterval(timer);
 },[]);
 useEffect(()=>{
  if(still||reward||tab!=="Rewards")return;
  const pulse=Animated.loop(Animated.sequence([1,0].map(toValue=>Animated.timing(motion,{toValue,duration:1000,useNativeDriver:true}))));
  pulse.start();return ()=>pulse.stop();
 },[still,reward,tab,motion]);
 useEffect(()=>{if(data&&now>=(data.day+1)*86400000&&!busy&&now%10000<1000)void syncClub()},[data?.day,now]);
 const until=new Date(Math.max(0,((data?.day??0)+1)*86400000-now)).toISOString().slice(11,19);
 async function submit(action:ClubAction){
   say("");
   if(await syncClub(action,result=>{
     const receipt=result.seasonBoard?.receipt;
     if(receipt&&action.op==="prize")show({...receipt,balance:result.coins,item:royalCatalog.find(i=>i.id===receipt.item)?.name,
      wheel:result.seasonBoard?.wheel??[5,10,15,20,25,50],
      source:/^(spin|bonus)-/.test(action.id)?"spin":action.id.startsWith("chest-")?"chest":"goal"});
   })){
     if(action.op!=="prize"){say(action.op==="refer"?"Invitation accepted":"Report recorded for review");set("");}
   }
 }
 const button=(label:string,fn:()=>void,lit=false,disabled=false)=><Pressable accessibilityRole="button" key={label} onPress={fn} disabled={disabled} style={[s.button,lit&&{backgroundColor:"#ffda91"},disabled&&{opacity:.45}]}><Text style={{fontWeight:"800",color:lit?"#172434":"#d3eef3"}}>{t(label)}</Text></Pressable>;
 const stats=board?.career;
 return <AppScreen title="Royal Season" eyebrow={board?.season??"THE CLUB"} back>
 <LinearGradient colors={["#532d5a","#202947","#124850"]} start={{x:0,y:0}} end={{x:1,y:1}} style={s.hero}>
  <Icon name="crown" color="#ffdf95" size={40}/><View style={{flex:1}}><Text style={s.heading}>{board?.festival??t("Royal Season")}</Text>
  <Text style={s.body}>{board?.xp??0} XP · {board?.trophies??0} cups</Text></View>
  <Text style={s.gold}>◉ {data?.coins??"—"}</Text>
 </LinearGradient>
 <View style={s.row}>{["Tournaments","Vault","Rivals","Missions"].map(tab=>button(tab,()=>router.push({pathname:"/clubhouse",params:{tab}} as never)))}</View>
 <View style={s.row}>{["Rewards","Royal Pass","Weekly Cup","Career","Referral","Report"].map(k=>button(k,()=>{choose(k);set("");say("");},tab===k))}</View>
 {!id && <Text style={s.body}>{t("Sign in with Google")}</Text>}
 {id && !board && !busy && button("Refresh",()=>void syncClub())}
 {!!(message||error) && <Text accessibilityLiveRegion="polite" style={s.gold}>{error||message}</Text>}
 {reward&&<RoyalReward award={reward} close={()=>show(undefined)}/>}
 {board&&tab==="Rewards"&&<>
    <RewardVideo show={show}/>
 <View style={[s.row,{marginVertical:0}]}>{board.prizes.filter(p=>/^(chest|spin|bonus)-/.test(p.id)).map(p=>{
  const chest=p.id.startsWith("chest-");
  return <LinearGradient key={p.id} colors={chest?["#502343","#1c1837"]:["#124856","#101937"]} style={[s.card,{flexGrow:1,flexBasis:235,borderColor:chest?"#bd9359":"#61beb7"}]}>
   <View style={{flexDirection:"row",alignItems:"center",gap:12}}>
    {chest?<View style={{width:106,alignItems:"center"}}><View style={{transform:[{scale:.76}]}}><Chest glow={p.claimed?undefined:motion}/></View></View>:<Wheel size={106} values={board.wheel??[5,10,15,20,25,50]}/>}
    <View style={{flex:1,gap:5}}>
     <Text style={s.gold}>{t(p.name)}</Text>
     <Text style={s.body}>{p.claimed?"Claimed":chest?"Coins + chance of a collectible or bonus spin":"One free turn"}</Text>
     {p.claimed?<Text style={s.gold}>{until}</Text>:<Animated.View style={{opacity:motion.interpolate({inputRange:[0,1],outputRange:[.85,1]})}}>
       {button(chest?"Open chest":"Spin",()=>void submit({op:"prize",id:p.id}),true,busy)}
     </Animated.View>}
    </View>
   </View>
  </LinearGradient>
 })}</View>
 <Pressable onPress={()=>explain(v=>!v)}><Text style={s.gold}>Prize odds {odds?"▴":"▾"}   ·   Resets in {until} UTC</Text></Pressable>
 {odds&&<Text style={s.body}>{board.wheel?board.wheel.map((n,i)=>n+" coins "+wheelOdds[i]+"%").join("   ·   ")+"\nChest extras · 10% bonus spin, 1 in 12 chance of an unowned collectible. Bonus spins expire at midnight UTC.":"Each coin prize has a 1 in 6 chance."}</Text>}
 </>}
 {board && (tab==="Rewards" || tab==="Royal Pass") && <>
 <Text style={s.body}>{tab==="Rewards"?"Daily goals & collection milestones":"Monthly track · 10 XP per completed ranked match and 15 more for first place. Resets at midnight UTC on the first."}</Text>
 <View style={s.row}>{board.prizes.filter(p=>!/^(chest|spin|bonus)-/.test(p.id)&&p.id.startsWith("pass-")===(tab==="Royal Pass")).map(p=><View key={p.id} style={[s.card,{flexGrow:1,flexBasis:185,maxWidth:320}]}>
 <Text style={s.gold}>{t(p.name)}</Text><Text style={s.body}>{p.amount?"◉ "+p.amount:"Surprise reward"} {royalCatalog.find(i=>i.id===p.item)?.name}</Text>
 {p.target>1 && <><View style={{height:5,backgroundColor:"#051323",borderRadius:5}}><View style={{height:5,width:`${100*p.progress/p.target}%`,backgroundColor:"#69dab0"}}/></View><Text style={s.body}>{p.progress} / {p.target}</Text></>}
 {button(p.claimed?"Claimed":p.id.startsWith("spin-")?"Spin":"Claim",()=>void submit({op:"prize",id:p.id}),p.progress>=p.target&&!p.claimed,busy||p.claimed||p.progress<p.target)}
 </View>)}</View></>}
 {board && tab==="Weekly Cup" && <View style={s.card}><Text style={s.heading}>Knockout · Top 8</Text>
 <Text style={s.body}>Mon–Thu qualify through ranked points. Friday quarterfinals, Saturday semifinals, Sunday final. Highest daily net score wins with a zero floor. A played round beats an absence. Higher seed breaks ties. All times UTC.</Text>
 <Text style={s.gold}>Champion · 300 coins and a trophy</Text><Text style={s.body}>Requires two qualifiers. Claim under Rewards next week.</Text>
 {board.cup.length?board.cup.map((line,i)=><Text key={i} style={s.body}>{line}</Text>):<Text style={s.body}>No qualifiers yet</Text>}
 {button("Rankings",()=>router.push("/rankings" as never),true)}</View>}
 {stats && tab==="Career" && <>
 <View style={s.row}>{Object.entries({"Games":stats.games,"First place":stats.wins,"Win rate":Math.round(100*stats.wins/Math.max(1,stats.games))+"%","Best streak":stats.best,"Current streak":stats.streak,"Thullas given":stats.given,"Thullas received":stats.received,"Fastest escape":stats.fastest?stats.fastest+" tricks":"—","Most played with":stats.regular,"Escapes":stats.escapes}).map(([k,v])=><View key={k} style={[s.card,{flexBasis:143,flexGrow:1}]}><Text style={s.body}>{k}</Text><Text style={s.heading}>{v}</Text></View>)}</View>
 <Text style={s.body}>Ranked history · Thulla and trick counts begin with 5.0.</Text>
 {["First Crown · win once","Thulla King · give 10 Thullas","Escape Artist · escape 10 times","Untouchable · win three straight"].map(title=><Text key={title} style={s.gold}>{board?.titles.includes(title.split(" · ")[0]!)?"★":"☆"} {title}</Text>)}
 </>}
 {board && (tab==="Referral"||tab==="Report") && <View style={s.card}>
 {tab==="Referral"?<><Text style={s.gold}>@{board.code}</Text><Text style={s.body}>Enter a code in your first week before ranked play. After three eligible games the new player can claim 50 coins and their inviter gets 75. Limit 20 referrals.</Text>
 {button("Share code",()=>void Share.share({message:"Join me on Bhabhi Thulla. Enter @"+board.code+" in Royal Season → Referral before your first ranked game."}))}</>:<><Text style={s.gold}><Phrase label={"Report a player"}/></Text><View style={s.row}>{["Chat","Name","Voice","Cheating"].map(k=>button(k,()=>select(k),reason===k))}</View></>}
 {(tab==="Report" || !board.referred)&&<><TextInput disableFullscreenUI autoCorrect={false} autoCapitalize="none" style={[s.body,{backgroundColor:"#081825",padding:13,borderRadius:12}]} maxLength={32} placeholder={tab==="Report"?"Player username":"Invitation code"} placeholderTextColor="#b0c7d5" value={input} onChangeText={set}/>
 {button(tab==="Report"?"Send report":"Apply code",()=>tab==="Report"?Alert.alert("Report "+input+"?",reason,[{text:t("Cancel")},{text:"Report",onPress:()=>void submit({op:"report",target:input,reason})}]):void submit({op:"refer",code:input}),true,busy||!input.trim())}</>}
 </View>}
 </AppScreen>;
}
const s=StyleSheet.create({
 hero:{flexDirection:"row",gap:14,alignItems:"center",borderRadius:20,borderWidth:1,borderColor:"#a88953",padding:18},
 row:{flexDirection:"row",flexWrap:"wrap",gap:9,marginVertical:12},
 card:{gap:10,padding:15,borderWidth:1,borderColor:"#315168",borderRadius:17,backgroundColor:"#11283d"},
 heading:{color:"#fff0cc",fontSize:22,fontWeight:"900"},gold:{color:"#ffda91",fontSize:16,fontWeight:"800"},body:{color:"#d1e5ee",lineHeight:20},
 button:{borderRadius:12,paddingVertical:12,paddingHorizontal:15,alignItems:"center",backgroundColor:"#255069"}
});
