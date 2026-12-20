import {Phrase} from "@/store/language";
import {Groups} from "@/components/Groups";
import { ClubArtwork } from "@/components/ui/ClubArtwork";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, Keyboard, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { AppScreen } from "@/components/ui/AppScreen";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { useNativeAuthStore } from "@/store/authStore";
import { useFriendsStore } from "@/store/friendsStore";
import { useNativeGameStore } from "@/store/gameStore";
import { colors, glassPanel, type } from "@/theme/tokens";

export function SocialScreen() {
  const router = useRouter();
  const { fromMatch } = useLocalSearchParams<{ fromMatch?: string }>();
  const [filter,setFilter]=useState<"All"|"Online"|"Recent">("All");
  const [notice,showNotice]=useState<{name:string;id:string;error?:string}>();
  const inFlight=useRef(new Set<string>());
  const [sending,setSending]=useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [joining,waitForTable]=useState(false);
  const viewer=useNativeAuthStore(s=>s.profile?.id);
  const token = useNativeAuthStore((state) => state.authToken);
  const activeTable = useNativeGameStore((state) => state.roomState);
  const { authenticated, snapshot, results, loading, error, authenticate, search, sendRequest, accept, decline, removeFriend, blockPlayer, invite, join, acceptInvite, declineInvite } = useFriendsStore();
  useEffect(()=>{
    if(!joining)return;
    if(error){waitForTable(false);return;}
    if(activeTable && (activeTable.status==="lobby" || activeTable.status==="playing")){
      waitForTable(false);
      router.push(activeTable.status==="lobby"?"/lobby":"/match");
    }
    const timer=setTimeout(()=>waitForTable(false),12000);
    return ()=>clearTimeout(timer);
  },[joining,error,activeTable,router]);
  useEffect(() => { authenticate(token); }, [authenticate, token]);
  type Player = typeof results[number];
  function status(player:Player,recent=false){
    if(snapshot.friends.some(f=>f.id===player.id)||(!authenticated&&player.relationship==="friends"))return recent?"INVITE":"FRIEND";
    if(snapshot.outgoingRequests.some(r=>r.profile.id===player.id)||(!authenticated&&player.relationship==="request_sent"))return "PENDING";
    if(sending.includes(player.id))return "SENDING";
    if(snapshot.incomingRequests.some(r=>r.profile.id===player.id))return "ACCEPT";
    return "ADD";
  }
  async function add(player:Player){
    Keyboard.dismiss();
    const incoming=snapshot.incomingRequests.find(r=>r.profile.id===player.id);
    if(incoming){accept(incoming.id);return;}
    if(status(player)!=="ADD"||inFlight.current.has(player.id))return;
    inFlight.current.add(player.id);
    setSending([...inFlight.current]);
    try{
      const result=await sendRequest(player.id);
      showNotice({name:player.displayName,id:player.id,error:result.ok?undefined:result.error||"Please try again."});
    }finally{
      inFlight.current.delete(player.id);
      setSending([...inFlight.current]);
    }
  }
  const canReturnToTable = fromMatch === "1" && Boolean(activeTable && activeTable.status !== "game_over");
  const returnButton = canReturnToTable ? <Pressable accessibilityLabel="Return to table" onPress={() => router.replace("/match")} style={styles.returnTable}><MaterialCommunityIcons name="cards-playing-outline" size={19} color={colors.ink} /><Text style={styles.returnTableText}>TABLE</Text></Pressable> : undefined;
  const friends=snapshot.friends.filter(f=>filter!=="Online" || f.presence.status!=="offline")
    .sort((a,b)=>Number(b.presence.joinable)-Number(a.presence.joinable) || Number(a.presence.status==="offline")-Number(b.presence.status==="offline") || a.displayName.localeCompare(b.displayName));
  if (!token) return <AppScreen title="Friends" eyebrow="PLAYER NETWORK" back={canReturnToTable} right={returnButton}><View style={[styles.gate,glassPanel,{overflow:"hidden"}]}><ClubArtwork scene="palace" vertical/><MaterialCommunityIcons name="account-lock-outline" size={48} color={colors.gold} /><Text style={styles.gateTitle}>Bring friends to your table</Text><Text style={styles.muted}>Save your profile to connect with friends and invite them to your table.</Text><Pressable accessibilityRole="button" onPress={() => router.push("/auth")} style={{ minHeight: 48, paddingHorizontal: 26, borderRadius: 12, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center", marginTop: 8 }}><Text style={{ color: colors.ink, fontSize: 13, fontWeight: "700" }}>Connect your profile</Text></Pressable></View></AppScreen>;
  return <AppScreen title="Friends" eyebrow={`${snapshot.onlineCount} ONLINE`} back={canReturnToTable} right={returnButton}>
    <View style={styles.hero}>
      <ClubArtwork scene="garden"/>
      <LinearGradient colors={["#051d2bf2","#10383299","#12322d22"]} start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill}/>
      <View style={styles.live}><MaterialCommunityIcons name="cards-spade" size={16} color="#ffe4a1"/><Text style={styles.kicker}>FRIENDS LOUNGE</Text></View>
      <Text style={styles.headline}>{snapshot.onlineCount ? snapshot.onlineCount+" online now" : "Gather your friends"}</Text>
      <View style={styles.live}>
        {friends.slice(0,4).map(f=><PlayerAvatar key={f.id} name={f.displayName} url={f.avatarUrl} size={32} online={f.presence.status!=="offline"}/>)}
        <Text style={styles.heroNote}>{snapshot.friends.length} friends  /  {snapshot.incomingRequests.length} requests</Text>
      </View>
    </View>
    <Groups/>
    {snapshot.gameInvites.filter((invite) => invite.status === "pending" && invite.recipient.id===viewer).map((invite) => <View key={invite.id} style={[styles.inviteCard, glassPanel]}><MaterialCommunityIcons name="cards-playing-outline" size={26} color={colors.goldBright} /><View style={styles.grow}><Text style={styles.name}>{invite.sender.displayName} invited you</Text><Text style={styles.muted}>Join their private table</Text></View><Small icon="check" onPress={() => {waitForTable(true);acceptInvite(invite.id);}} /><Small icon="close" danger onPress={() => declineInvite(invite.id)} /></View>)}
    <View style={[styles.panel, glassPanel]}><Text style={styles.kicker}><Phrase label={"FIND PLAYERS"}/></Text><View style={styles.searchRow}><TextInput onChangeText={(value) => { setQuery(value); search(value); }} autoCapitalize="none" autoCorrect={false} placeholder="Search by username" placeholderTextColor="#B6D9DD" style={styles.input} value={query} /><MaterialCommunityIcons name="magnify" size={22} color={colors.emerald} /></View>{results.map((player) => <Person key={player.id} profile={player} action={status(player)} onPress={() => void add(player)} />)}</View>
    {snapshot.incomingRequests.length > 0 && <View style={[styles.panel, glassPanel]}><Text style={styles.kicker}><Phrase label={"REQUESTS"}/></Text>{snapshot.incomingRequests.map((request) => <View key={request.id} style={styles.person}><PlayerAvatar name={request.profile.displayName} url={request.profile.avatarUrl} size={44} /><View style={styles.grow}><Text style={styles.name}>{request.profile.displayName}</Text><Text style={styles.muted}>@{request.profile.username}</Text></View><Small icon="check" onPress={() => accept(request.id)} /><Small icon="close" danger onPress={() => decline(request.id)} /></View>)}</View>}
    <View style={styles.tabs}>{(["All","Online","Recent"] as const).map(item=><Pressable accessibilityRole="tab" accessibilityState={{selected:item===filter}} key={item} onPress={()=>setFilter(item)} style={[styles.tab,item===filter && styles.chosen]}><Text style={[styles.tabText,item===filter && {color:"#18271f"}]}>{item}</Text></Pressable>)}</View>
    {filter!=="Recent" && <View style={[styles.panel, glassPanel]}><View style={styles.sectionHead}><Text style={styles.kicker}><Phrase label={"YOUR FRIENDS"}/></Text><Text style={styles.count}>{friends.length}</Text></View>{friends.length ? friends.map((friend) => <Person key={friend.id} profile={friend} action={friend.presence.joinable ? "JOIN" : friend.presence.status === "offline" ? "OFFLINE" : "INVITE"} onPress={() => {waitForTable(true);friend.presence.joinable ? join(friend.id) : invite(friend.id);}} onLongPress={() => Alert.alert(friend.displayName, "Manage this player", [{ text: "Cancel", style: "cancel" }, { text: "Remove friend", onPress: () => removeFriend(friend.id) }, { text: "Block", style: "destructive", onPress: () => blockPlayer(friend.id) }])} />) : <Text style={styles.empty}>{filter==="Online"?"No friends online right now. Check Recent to find past opponents.":"Search for a player above to add your first friend."}</Text>}</View>}
    {filter==="Recent" && !snapshot.recentPlayers.length && <Text style={styles.empty}>Players you meet at online tables will appear here.</Text>}
    {filter==="Recent" && snapshot.recentPlayers.length > 0 && <View style={[styles.panel, glassPanel]}><Text style={styles.kicker}>RECENTLY PLAYED WITH</Text>{snapshot.recentPlayers.map((recent) => recent.profile ? <Person key={recent.id} profile={recent.profile} action={status(recent.profile,true)} onPress={()=>status(recent.profile!,true)==="INVITE" ? (waitForTable(true),invite(recent.profile!.id)) : void add(recent.profile!)} /> : <View key={recent.id} style={styles.person}><PlayerAvatar name={recent.displayName} size={44} /><View style={styles.grow}><Text style={styles.name}>{recent.displayName}</Text><Text style={styles.muted}>{recent.gameMode} · {new Date(recent.playedAt).toLocaleDateString()}</Text></View></View>)}</View>}
    {notice&&<Modal transparent animationType="fade" onRequestClose={()=>showNotice(undefined)}>
      <View style={{flex:1,alignItems:"center",justifyContent:"center",padding:16,backgroundColor:"#020A14C9"}}>
        <LinearGradient colors={["#16494A","#0C2434","#091C2C"]} style={{width:"100%",maxWidth:380,padding:20,gap:12,borderRadius:24,borderWidth:1,borderColor:colors.gold,alignItems:"center"}}>
          <View style={{padding:11,borderRadius:32,backgroundColor:"#092734",borderWidth:1,borderColor:colors.gold}}>
            <MaterialCommunityIcons name={notice.error?"alert-circle-outline":"account-check-outline"} size={32} color={colors.gold}/>
          </View>
          <Text accessibilityRole="header" style={{fontWeight:"900",fontSize:21,color:colors.gold,textAlign:"center"}}>{notice.error?"Request not confirmed":"Friend request sent"}</Text>
          <Text accessibilityLiveRegion="polite" style={{color:colors.ivory,fontSize:15,lineHeight:21,textAlign:"center"}}>{notice.error||(snapshot.friends.some(f=>f.id===notice.id)?notice.name+" accepted your request.":"Waiting for "+notice.name+" to accept your request.")}</Text>
          <Pressable accessibilityRole="button" onPress={()=>showNotice(undefined)} style={({pressed})=>({minHeight:44,alignItems:"center",justifyContent:"center",width:"100%",borderRadius:14,backgroundColor:pressed?"#E3AE5F":"#FFDA91"})}>
            <Text style={{color:colors.ink,fontSize:15,fontWeight:"900"}}>Got it</Text>
          </Pressable>
        </LinearGradient>
      </View>
    </Modal>}
    {loading && <Text style={styles.muted}>Updating player network...</Text>}{error && <Text style={styles.error}>{error}</Text>}
  </AppScreen>;
}

function Person({ profile, action, onPress, onLongPress }: { profile: { displayName: string; username: string; avatarUrl?: string; presence: { status: string } }; action: string; onPress: () => void; onLongPress?: () => void }) { const active = action !== "FRIEND" && action !== "PENDING" && action !== "SENDING" && action !== "OFFLINE"; return <Pressable accessibilityHint={onLongPress ? "Hold to manage this friend" : undefined} onLongPress={onLongPress} style={styles.person}><PlayerAvatar name={profile.displayName} url={profile.avatarUrl} size={44} online={profile.presence.status !== "offline"} /><View style={styles.grow}><Text numberOfLines={1} style={styles.name}>{profile.displayName}</Text><Text style={styles.muted}>@{profile.username} · {profile.presence.status.replace("_", " ")}</Text></View><Pressable accessibilityRole="button" accessibilityState={{disabled:!active}} disabled={!active} onPress={onPress} style={[styles.action,action==="JOIN" && {backgroundColor:"#f5c873",borderColor:"#ffe9a5"}, !active && styles.disabled,action==="PENDING"&&{flexDirection:"row",gap:5,alignItems:"center",opacity:1,backgroundColor:"#284143",borderColor:"#c7a564"}]}>{action==="PENDING"&&<MaterialCommunityIcons name="clock-outline" size={14} color={colors.gold}/>}<Text style={[styles.actionText,action==="PENDING"&&{color:colors.gold},action==="JOIN" && {color:"#152b22"}]}>{action}</Text></Pressable></Pressable>; }
function Small({ icon, onPress, danger = false }: { icon: "check" | "close"; onPress: () => void; danger?: boolean }) { return <Pressable onPress={onPress} style={styles.small}><MaterialCommunityIcons name={icon} size={20} color={danger ? colors.danger : colors.emerald} /></Pressable>; }
const styles = StyleSheet.create({
  hero:{overflow:"hidden",borderRadius:22,padding:19,gap:8,borderWidth:1,borderColor:"#98794a",backgroundColor:"#0c2635"},
  live:{flexDirection:"row",alignItems:"center",gap:6,flexWrap:"wrap"},
  headline:{fontSize:26,fontWeight:"900",color:"#fff4da",letterSpacing:-.6},
  heroNote:{color:"#d8f7ea",fontWeight:"700",fontSize:12},
  tabs:{flexDirection:"row",backgroundColor:"#091f30",borderRadius:16,padding:4,gap:4},
  tab:{flex:1,minHeight:42,borderRadius:12,alignItems:"center",justifyContent:"center"},
  chosen:{backgroundColor:"#f5ca7f"},
  tabText:{fontSize:13,fontWeight:"800",color:"#b6d9dd"},
  gate: { borderRadius: 22, padding: 28, alignItems: "center", gap: 12 }, gateTitle: { color: colors.ivory, fontSize: 22, fontWeight: "700" }, muted: { color: colors.ivoryMuted, fontSize: 12, lineHeight: 17 }, panel: { borderRadius: 20, padding: 18, gap: 9 }, kicker: { ...type.label, color: colors.gold, fontSize: 10 }, searchRow: { height: 52, borderRadius: 15, paddingHorizontal: 15, backgroundColor: "#1B4B5D", borderWidth: 1, borderColor: colors.whiteLine, flexDirection: "row", alignItems: "center" }, input: { flex: 1, color: colors.ivory, fontWeight: "700" }, person: { minHeight: 63, borderRadius: 15, backgroundColor: "rgba(19,67,79,0.7)", paddingHorizontal: 11, flexDirection: "row", alignItems: "center", gap: 11 }, grow: { flex: 1 }, name: { color: colors.ivory, fontSize: 13, fontWeight: "700" }, action: { minWidth: 64, height: 44, paddingHorizontal: 12, borderRadius: 19, backgroundColor: "#346F79", borderWidth: 1, borderColor: "#8BCAC5", alignItems: "center", justifyContent: "center" }, actionText: { color: colors.emeraldSoft, fontSize: 10, fontWeight: "700" }, disabled: { opacity: 0.5 }, small: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#346C7D", alignItems: "center", justifyContent: "center" }, inviteCard: { borderRadius: 19, padding: 14, flexDirection: "row", alignItems: "center", gap: 10 }, sectionHead: { flexDirection: "row", justifyContent: "space-between" }, count: { color: colors.emerald, fontWeight: "700" }, empty: { color: colors.ivoryMuted, textAlign: "center", paddingVertical: 20 }, error: { color: colors.danger }, returnTable: { minHeight: 42, borderRadius: 21, paddingHorizontal: 14, backgroundColor: colors.emerald, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }, returnTableText: { color: colors.ink, fontSize: 10, fontWeight: "700" }
});
