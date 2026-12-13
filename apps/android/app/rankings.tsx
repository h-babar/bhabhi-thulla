import { MaterialCommunityIcons } from "@expo/vector-icons";
import { rankTier,RANK_TIERS,type Rankings,type RankingScope,type RankingEntry } from "@getaway-cards/shared";
import { useFocusEffect,useRouter } from "expo-router";
import { useCallback,useState } from "react";
import { ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions } from "react-native";
import { AppScreen } from "@/components/ui/AppScreen";
import { ClubArtwork } from "@/components/ui/ClubArtwork";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { EventProgressBar } from "@/components/events/EventUi";
import { useNativeAuthStore } from "@/store/authStore";
import { claimSeason,loadRankings } from "@/services/api";

const scopes=["global","weekly","season","country"] as const;
const medals=["#ffda77","#c5d8e8","#eaa375"];
function Row({entry}:{entry:RankingEntry}){
  const tier=rankTier(entry.career);
  const medal=medals[entry.place-1];
  return <View style={[s.row,s.player,entry.mine && s.mine]}>
    <View style={{width:33,alignItems:"center"}}>
      {medal && <MaterialCommunityIcons name="crown" size={16} color={medal}/>}
      <Text style={[s.value,{color:medal??"#d2e6ee"}]}>{entry.place}</Text>
    </View>
    <View style={{borderRadius:30,borderWidth:2,borderColor:tier.color}}>
      <PlayerAvatar name={entry.username} size={29}/>
    </View>
    <View style={s.fill}>
      <Text style={s.value} numberOfLines={1}>@{entry.username}{entry.mine?" · You":""}</Text>
      <Text style={[s.note,{color:tier.color}]}>{tier.name} · {entry.wins} wins / {entry.games}</Text>
    </View>
    <Text style={s.score}>{entry.points}</Text>
  </View>;
}

export default function RankingsScreen(){
  const router=useRouter();
  const profile=useNativeAuthStore(s=>s.profile);
  const token=useNativeAuthStore(s=>s.authToken);
  const [scope,select]=useState<RankingScope>("global");
  const [board,setBoard]=useState<Rankings>();
  const [version,refresh]=useState(0);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [award,setAward]=useState(0);
  const width=useWindowDimensions().width;
  const wide=width>=800;
  useFocusEffect(useCallback(()=>{
    let current=true;
    setBoard(undefined);setError("");
    if(token && profile) void loadRankings(scope,token).then(data=>{
      if(current)setBoard(data);
    }).catch(()=>{if(current)setError("Standings are unavailable. Please try again later.");});
    return ()=>{current=false;};
  },[scope,token,profile?.id,version]));
  const collect=async()=>{
    if(!token || busy)return;
    setBusy(true);
    try {
      const result=await claimSeason(token);
      if(useNativeAuthStore.getState().profile?.id===result.profile.id){
        useNativeAuthStore.setState({profile:result.profile});
        setAward(result.coins);
        refresh(n=>n+1);
      }
    }catch{setError("Could not confirm the reward. Refresh to check it.");}
    finally{setBusy(false);}
  };
  const tier=rankTier(board?.career??0);
  const next=RANK_TIERS.find(t=>t.min>(board?.career??0));
  const needsCountry=board && scope==="country" && !board.country;
  const month=board?.season && new Date(board.season+"-01T00:00:00Z").toLocaleDateString("en",{month:"long",year:"numeric",timeZone:"UTC"});
  const guide=<View style={s.panel}>
    <Text style={s.kicker}>HOW TO CLIMB</Text>
    <Text style={s.note}>Sign in and play Online Match with at least one other human. Private and offline games do not count.</Text>
    <Text style={s.value}>1st +100    2nd +50    3rd +25</Text>
    <Text style={s.note}>Bhabhi −20. Leaving costs another 5 points. A bot cannot earn points for you. Career points never fall below zero. Ties favor more wins, then the earlier finish.</Text>
    <Text style={s.kicker}>SEASON PODIUM</Text>
    <Text style={s.note}>The three highest positive monthly scores earn 500, 300 and 150 coins. Claim next month. Weeks start Monday and months reset on the first, at midnight UTC.</Text>
    <Text style={s.kicker}>CAREER TIERS</Text>
    {RANK_TIERS.map(t=><View key={t.name} style={s.row}>
      <MaterialCommunityIcons name="shield-star" size={18} color={t.color}/>
      <Text style={[s.value,s.fill,{color:t.color}]}>{t.name}</Text><Text style={s.note}>{t.min} pts</Text>
    </View>)}
  </View>;
  return <AppScreen title="Rankings" eyebrow="COMPETITIVE PLAY" back right={<Pressable accessibilityRole="button" accessibilityLabel="Refresh rankings" onPress={()=>refresh(n=>n+1)} style={s.refresh}><MaterialCommunityIcons name="refresh" color="#ffe8bf" size={22}/></Pressable>}>
    <View style={[s.columns,wide && {flexDirection:"row",alignItems:"flex-start"}]}>
      <View style={[s.columns,wide && {width:Math.min(355,width*.36)}]}>
        <View style={s.hero}>
          <ClubArtwork scene="palace"/>
          <View style={s.row}>
            {profile && board?<View style={{padding:3,borderWidth:2,borderRadius:46,borderColor:tier.color,backgroundColor:"#072334"}}>
              <PlayerAvatar size={48} name={profile.displayName} avatarId={profile.selectedAvatarId??profile.avatarId} url={profile.activeImageType==="google"?profile.photoUrl:undefined}/>
            </View>:<MaterialCommunityIcons name="trophy" size={48} color="#ffdc91"/>}
            <View style={s.fill}><Text style={s.kicker}>{board?"CAREER RANK":"ONLINE LEAGUE"}</Text>
              <Text style={[s.title,{color:board?tier.color:"#fff1cb"}]}>{board?tier.name:"Road to Legend"}</Text>
              {board && <Text style={s.value}>{board.career} points</Text>}
            </View>
          </View>
          {board && next && <><EventProgressBar value={board.career-tier.min} total={next.min-tier.min}/><Text style={s.note}>{next.min-board.career} points to {next.name}</Text></>}
          {!token && <Pressable style={s.gold} onPress={()=>router.push("/auth")}><Text style={s.ink}>Sign in to compete</Text></Pressable>}
        </View>
        {!!board?.prize && <Pressable disabled={busy} onPress={collect} style={s.gold}><Text style={s.ink}>{busy?"Collecting…":"Claim "+board.prize+" season coins"}</Text></Pressable>}
        {!!award && <Text accessibilityRole="alert" style={s.score}>+{award} season coins collected</Text>}
        {wide && guide}
      </View>
      {!!token && <View style={[s.columns,wide && s.fill]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:6}}>
          {scopes.map(item=><Pressable accessibilityRole="tab" accessibilityState={{selected:scope===item}} key={item} style={[s.tab,item===scope&&s.gold]} onPress={()=>select(item)}>
            <Text style={item===scope?s.ink:s.value}>{item[0]!.toUpperCase()+item.slice(1)}</Text>
          </Pressable>)}
        </ScrollView>
        {!!error && <Text accessibilityRole="alert" style={s.note}>{error}</Text>}
        {!board && !error && <ActivityIndicator color="#ffdb8a"/>}
        {board && <>
          <Text style={s.kicker}>{scope==="season"?month:scope==="country"?board.country||"COUNTRY":scope==="weekly"?"THIS WEEK":"ALL TIME"}  ·  TOP 50</Text>
          {needsCountry?<Pressable style={s.gold} onPress={()=>router.push("/edit-profile" as never)}><Text style={s.ink}>Set your country in Profile</Text></Pressable>:<>
            {!!board.me && <Text style={s.value}>Your position  #{board.me.place}    ·    {board.me.points} pts</Text>}
            {board.entries.length===0 && <Text style={s.note}>No ranked results yet. Finish an online match to enter the standings.</Text>}
            {board.entries.map(entry=><Row key={entry.place} entry={entry}/>)}
          </>}
        </>}
      </View>}
    </View>
    {!wide && guide}
  </AppScreen>;
}
const s=StyleSheet.create({
  columns:{gap:10},row:{flexDirection:"row",alignItems:"center",gap:9},fill:{flex:1,minWidth:0},
  hero:{borderRadius:21,borderWidth:1,borderColor:"#b29156",overflow:"hidden",padding:18,gap:10,backgroundColor:"#122736"},
  panel:{padding:16,gap:10,borderRadius:18,borderWidth:1,borderColor:"#345363",backgroundColor:"#0b2233"},
  title:{fontSize:23,fontWeight:"900"},kicker:{color:"#ffdc98",fontSize:11,fontWeight:"800",letterSpacing:1.4},
  value:{color:"#fff5dc",fontSize:14,fontWeight:"800"},note:{fontSize:12,lineHeight:18,color:"#c0dbe3"},
  player:{borderWidth:1,borderRadius:15,padding:10,backgroundColor:"#102c40",borderColor:"#334f62"},
  mine:{backgroundColor:"#12483f",borderColor:"#6ae2b8"},score:{fontSize:18,fontWeight:"900",color:"#ffe3a3"},
  tab:{minHeight:44,borderRadius:14,paddingHorizontal:13,justifyContent:"center",backgroundColor:"#143145"},
  gold:{minHeight:44,borderRadius:14,paddingHorizontal:13,alignItems:"center",justifyContent:"center",backgroundColor:"#f1c777"},
  ink:{color:"#1d2c2e",fontWeight:"900"},refresh:{width:44,height:44,alignItems:"center",justifyContent:"center"}
});
