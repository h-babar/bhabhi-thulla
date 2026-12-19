import {useState} from "react";
import {Pressable,ScrollView,StyleSheet,Text,View} from "react-native";
import {useLocalSearchParams,useRouter} from "expo-router";
import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import {LinearGradient} from "expo-linear-gradient";
import {journeyLevels,type JourneyAction} from "@getaway-cards/shared";
import {AppScreen} from "@/components/ui/AppScreen";
import {ClubArtwork} from "@/components/ui/ClubArtwork";
import {RoyalReward,type Award} from "@/components/ui/RoyalReward";
import {CardBack} from "@/components/game/CardBack";
import {royalCatalog} from "@getaway-cards/shared";
import {useJourney} from "@/hooks/useJourney";

export default function Clubhouse(){
 const {profile,path:p,error,busy,run,inventory}=useJourney(),router=useRouter(),params=useLocalSearchParams();
 const [tab,open]=useState(String(params.tab??"Tournaments")),[size,pick]=useState(8);
 const [award,show]=useState<Award>(),[pack,unwrap]=useState("");
 const button=(label:string,press:()=>void,active=false,disabled=false)=><Pressable key={label} accessibilityRole="button" disabled={disabled} onPress={press} style={[s.button,active&&s.gold,disabled&&{opacity:.5}]}><Text style={[s.text,active&&{color:"#102337"}]}>{label}</Text></Pressable>;
 const act=async(action:Omit<JourneyAction,"op">)=>{
  const result=await run(action);
  const r=result?.receipt;
  if(r?.item)unwrap(r.item);
  else if(r)show({...r,source:action.task==="cup"?"rank":action.task==="vault"||action.task==="gift"?"chest":"goal"});
 };
 const cup=p?.cups.find(c=>c.size===size),last=p?.weeks[4],current=p?.weeks[5];
 const rate=(w:{wins:number;games:number})=>w.games?Math.round(w.wins*100/w.games):0;
 const delta=current&&last?rate(current)-rate(last):0;
 const total=p?.weeks.reduce((a,v)=>a+v.games,0)??0;
 const picks=p?.showcase??[];
 return <AppScreen title="Royal Club" eyebrow="PLAY · PROGRESS · COLLECT" back right={button(busy?"Updating…":"Refresh",()=>act({task:"read"}),false,busy)}>
 <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
 {["Tournaments","Career","Rivals","Vault","Missions"].map(v=>button(v,()=>open(v),tab===v))}
 </ScrollView>
 {!profile&&button("Sign in to compete",()=>router.push("/auth" as never),true)}
 {!!error&&<Text accessibilityLiveRegion="polite" style={s.title}>{error}</Text>}
 {award&&<RoyalReward award={award} close={()=>show(undefined)}/>}
 {p&&<>
 <View style={s.panel}>
 <ClubArtwork scene={tab==="Tournaments"?"palace":tab==="Vault"?"stars":"garden"}/>
 <View style={s.row}><Icon name={tab==="Vault"?"safe":"trophy"} size={36} color="#ffde99"/>
 <View style={{flex:1}}><Text style={s.title}>{tab==="Tournaments"?"Royal Knockouts":tab==="Rivals"?"Head to head":tab==="Career"?journeyLevels[p.level-1]:tab==="Missions"?"Today’s missions":"Royal Vault"}</Text>
 <Text style={s.text}>Level {p.level} · {p.xp} XP   {p.prestige?"♛ Prestige "+p.prestige:""}</Text></View>
 <Text style={s.title}>◉ {profile?.coins}</Text></View>
 </View>
 {p.gift>0&&button("Welcome back · Claim 80 coins",()=>act({task:"gift"}),true,busy)}
 {tab==="Tournaments"&&cup&&<>
 <View style={s.row}>{p.cups.map(c=>button(c.size+" seats",()=>pick(c.size),c.size===size))}</View>
 <View style={s.panel}><Text style={s.title}>{size===8?"Sapphire":size===16?"Emerald":"Imperial"} Cup · {cup.prize} coins</Text>
 <Text style={s.body}>Qualify Monday–{size===8?"Thursday":size===16?"Wednesday":"Tuesday"} UTC. Each following day is one knockout round. Sunday is the final. Your best seed comes from total qualifying RP.</Text>
 <Text style={s.body}>Enter automatically through ranked online games. Daily net RP decides each pairing, with a zero floor. Higher seed breaks ties. Miss a round and you are eliminated. At least two qualifiers required.</Text>
 <View style={s.row}>{button("Play ranked",()=>router.push("/online-match" as never),true)}
 {cup.claim&&button("Claim last week’s trophy",()=>act({task:"cup",size}),true,busy)}</View></View>
 {cup.lines.map((l,i)=><View key={i} style={s.line}><Icon name="sword-cross" size={18} color="#80e5c2"/><Text style={s.text}>{l}</Text></View>)}
 {!cup.lines.length&&<Text style={s.body}>Waiting for the first qualifying games.</Text>}
 <Text style={s.title}>My trophies</Text>
 {p.trophies.map(t=><View key={t} style={s.line}><Icon name="trophy" size={28} color={t.startsWith("32")?"#ffcf67":t.startsWith("16")?"#6af7ce":"#86cfff"}/><Text style={s.text}>{t}</Text></View>)}
 {!p.trophies.length&&<Text style={s.body}>Claim a winning cup the following week to display it here.</Text>}
 </>}
 {tab==="Career"&&<>
 <View style={s.panel}><Text style={s.title}>{p.next-p.xp} XP to {p.prestige?"Prestige "+(p.prestige+1):journeyLevels[p.level]}</Text>
 <Text style={s.body}>Earn 25 coins × the new level for each promotion. Royal Legend earns a new prestige badge every 5,000 XP.</Text>
 <View style={s.row}>{journeyLevels.map((level,i)=><Text key={level} style={[s.pill,{color:i<p.level?"#ffdc87":"#99abc0"}]}>{i+1} · {level}</Text>)}</View>
 {!!p.milestone&&button("Collect "+p.milestone+" milestone coins",()=>act({task:"level"}),true,busy)}</View>
 <View style={s.panel}><Text style={s.title}>Showcase · {picks.length}/3</Text><Text style={s.body}>Tap an unlocked achievement to pin or remove it on your profile.</Text>
 <View style={s.row}>{profile?.achievements.filter(a=>a.unlockedAt).map(a=>button(a.name,()=>act({task:"showcase",ids:picks.includes(a.id)?picks.filter(x=>x!==a.id):[...picks,a.id]}),picks.includes(a.id),busy||(!picks.includes(a.id)&&picks.length===3)))}</View>
 {!profile?.achievements.some(a=>a.unlockedAt)&&<Text style={s.body}>Complete matches to unlock your first achievement.</Text>}</View>
 <View style={s.panel}><Text style={s.title}>Season crest · {p.season}</Text><Text style={s.body}>Finish five ranked games with positive net RP and reach the top 100 among qualifying players. Claim this profile crest before the month ends.</Text>
 {p.crestReady&&button("Collect crest",()=>act({task:"crest"}),true,busy)}
 <View style={s.row}>{p.crests.map(c=><Text key={c} style={s.pill}>♛ {c}</Text>)}</View></View></>}
 {tab==="Rivals"&&current&&last&&<>
 <View style={s.panel}><Text style={s.title}>{total} games · Six weeks of ranked play</Text>
 <Text style={s.body}>{current.games?rate(current)+"% first this week":"No games this week"}{last.games&&current.games?"  ·  "+(delta>0?"+":"")+delta+" percentage points vs last week":""}</Text>
 <View style={[s.row,{alignItems:"flex-end",flexWrap:"nowrap"}]}>{p.weeks.map((w,i)=><View key={i} style={{flex:1,alignItems:"center",gap:5}}>
 <Text style={s.text}>{w.games?rate(w)+"%":"—"}</Text><LinearGradient colors={["#80f8c8","#146c74"]} style={{height:4+rate(w)*.85,width:"65%",borderRadius:6}}/><Text style={s.body}>{i===5?"Now":"−"+(5-i)+"w"}</Text></View>)}</View></View>
 <Text style={s.title}>Most played opponents</Text><Text style={s.body}>Finish ahead of a registered rival to win the head-to-head.</Text>
 {p.rivals.map((r,i)=><View key={r.name} style={s.line}><Icon name={i?"account":"star"} color="#ffd577" size={20}/><Text style={[s.text,{flex:1}]}>{r.name}</Text><Text style={s.text}>{r.wins} W  ·  {r.losses} L  ·  {Math.round(100*r.wins/(r.wins+r.losses))}%</Text></View>)}
 {!p.rivals.length&&<Text style={s.body}>Meet other registered players in Online Match to start a rivalry.</Text>}</>}
 {tab==="Vault"&&<>
 <View style={s.panel}><Text style={s.title}>◉ {p.vault} growing this week</Text><Text style={s.body}>An extra 10% of eligible online rewards goes into your vault, rounded down each week. It opens Monday at 00:00 UTC. Stakes and offline coins are excluded.</Text>
 {button(p.ready?"Open vault · "+p.ready+" coins":"No unlocked coins yet",()=>act({task:"vault"}),true,busy||!p.ready)}
 {button("Coin statement",()=>router.push("/wallet" as never))}</View>
 <View style={s.panel}><Text style={s.title}>Mystery card pack · {p.packs} opened</Text>
 <Text style={s.body}>Play three ranked games per week for a free missing card back. No duplicates.</Text>
 {button(p.packLeft<0?"Already opened or set complete":p.packLeft?p.packLeft+" more games":"Open pack",()=>act({task:"pack"}),true,busy||p.packLeft!==0)}
 {!!pack&&<View style={s.row}><CardBack themeId={royalCatalog.find(i=>i.name===pack)?.id??"sun"} width={56}/><Text accessibilityLiveRegion="polite" style={s.title}>✦ Unlocked {pack}</Text></View>}
 {[["monarch","imperial","sun","eclipse"],["opal","sapphire","nebula","storm"],["phoenix","dragon","reef","lotus","lagoon"]].map((ids,i)=>{
   const group=royalCatalog.filter(c=>ids.includes(c.id));
   const collected=group.filter(c=>inventory.includes(c.id)).length;
   return <View key={i} style={{gap:6}}><Text style={s.text}>{["Royal courts","Celestial gems","Wild kingdoms"][i]} · {collected}/{group.length} {collected===group.length?"✓":""}</Text>
    <View style={s.row}>{group.map(c=><View key={c.id} style={{opacity:inventory.includes(c.id)?1:.35}}><CardBack themeId={c.id} width={42}/></View>)}</View>
   </View>
 })}
 {button("Open Royal Collection",()=>router.push("/royal" as never))}</View></>}
 {tab==="Missions"&&<>
 {p.missions.map(m=><View key={m.key} style={s.panel}><Text style={s.title}>{m.label} · {Math.min(m.target,m.count)}/{m.target}</Text>
 <Text style={s.body}>Ranked online · Resets at midnight UTC</Text>
 {button(m.claimed?"Collected":"Claim "+m.amount+" coins",()=>act({task:"mission",key:m.key}),true,busy||m.claimed||m.count<m.target)}</View>)}
 {button("All daily challenges",()=>router.push("/royal" as never))}</>}
 </>}
 </AppScreen>
}
const s=StyleSheet.create({
 row:{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:8},
 line:{flexDirection:"row",alignItems:"center",gap:10,padding:13,borderRadius:14,backgroundColor:"#123147"},
 panel:{overflow:"hidden",borderRadius:20,padding:17,gap:12,borderWidth:1,borderColor:"#4e7481",backgroundColor:"#102b40"},
 button:{borderRadius:14,paddingVertical:12,paddingHorizontal:16,backgroundColor:"#20445a"},
 gold:{backgroundColor:"#ffdc87"},text:{fontSize:14,color:"#fff6e6",fontWeight:"800"},title:{fontSize:19,fontWeight:"900",color:"#ffdc87"},
 body:{fontSize:13,lineHeight:20,color:"#c2dfe9"},pill:{backgroundColor:"#203e54",padding:8,borderRadius:12,color:"#ffdb8c"}
})
