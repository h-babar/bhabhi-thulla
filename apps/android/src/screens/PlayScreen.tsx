import {Phrase} from "@/store/language";
import { OnlineBadge } from "@/components/home/OnlineBadge";
import { ClubArtwork } from "@/components/ui/ClubArtwork";
import { ClubEntrance } from "@/components/ui/ClubMotion";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from "react-native";

import { AppScreen } from "@/components/ui/AppScreen";
import { GameButton } from "@/components/ui/GameButton";
import { useNativeGameStore } from "@/store/gameStore";
import { colors } from "@/theme/tokens";

const defaultSettings = { maxPlayers: 4, handSize: 13, targetScore: 1, turnSeconds: 20, allowSpectators: true, voiceEnabled: true, funMode: "classic" as const };

export function PlayScreen() {
  const router = useRouter();
  const [roomCode, setRoomCode] = useState("");
  const [publicRoom, setPublicRoom] = useState(false);
  const [pace,setPace]=useState(20);
  const [reverse,setReverse]=useState(false);
  const [players, setPlayers] = useState(4);
  const [difficulty, setDifficulty] = useState<"easy" | "normal" | "hard">("hard");
  const [tableTab, setTableTab] = useState<"host" | "join" | "rooms">("host");
  const { width, height } = useWindowDimensions();
  const landscape = width > height && width >= 700;
  const compact = landscape && height < 460;
  const [watching,watch]=useState(false);
  const allRooms=useNativeGameStore(state=>state.rooms);
  const rooms=watching?allRooms.filter(room=>room.status==="playing"):allRooms;
  const connectionState = useNativeGameStore((state) => state.connectionState);
  const error = useNativeGameStore((state) => state.error);
  const refreshRooms = useNativeGameStore((state) => state.refreshRooms);
  const setup = (params:Record<string,string>) => router.push({pathname:"/prepare",params} as never);
  const createRoom = useNativeGameStore((state) => state.createRoom);
  const joinRoom = useNativeGameStore((state) => state.joinRoom);

  const busy = connectionState === "connecting" || connectionState === "matching";
  useEffect(() => { void refreshRooms(); }, [refreshRooms]);
  const enter = (ok: boolean, lobby = false) => { if (ok) router.push(lobby ? "/lobby" : "/match"); };
  const practice = () => {
    Alert.alert("Practice table", "Learn following suit, Thulla and escaping at an offline table with guided hints.", [
      { text: "Interactive lesson", onPress:()=>router.push("/lesson" as never) },
      { text: "Not now", style: "cancel" },
      { text: "Start tutorial", onPress: () => setup({practice:"1",tutorial:"1",players:"2",difficulty:"easy"}) }
    ]);
  };

  return <AppScreen title="Choose your table" eyebrow="THE CARD ROOM">
    <View style={[styles.columns, landscape && styles.columnsWide]}>
      <View style={[styles.modes,!landscape&&{flex:undefined}]}>
        <Pressable accessibilityRole="button" onPress={() => router.push("/online-match" as never)} style={({ pressed }) => [styles.online,compact && {minHeight:88,paddingVertical:8}, pressed && styles.pressed]}>
          <ClubArtwork scene="city"/>
          <View pointerEvents="none" style={styles.onlineEdge} />
          <OnlineBadge size={compact?48:60}/>
          <View style={styles.grow}><View style={styles.liveLine}><View style={styles.dot} /><Text style={styles.kicker}>REAL-TIME MULTIPLAYER</Text></View><Text style={styles.onlineTitle}>Play Online</Text><Text style={styles.body}>4–6 seats · Live matchmaking</Text></View>
          <MaterialCommunityIcons name="arrow-top-right" size={25} color={colors.gold} />
        </Pressable>
        <View style={styles.modeRow}>
         <ModeCard icon="trophy-outline" label="Royal Club" hint="Cups · Rivals · Vault" onPress={()=>router.push("/clubhouse" as never)}/>
         <ModeCard icon="eye-outline" label="Watch live" hint="Public tables" onPress={()=>{watch(true);setTableTab("rooms");void refreshRooms()}}/>
        </View>
        <Pressable style={[styles.mode,{flex:undefined,minHeight:52}]} accessibilityRole="button" onPress={()=>router.push("/rankings" as never)}><MaterialCommunityIcons name="trophy" size={24} color="#ffda89"/><View style={styles.grow}><Text style={styles.modeTitle}><Phrase label={"Rankings"}/></Text><Text style={styles.modeHint}>Weekly standings · Season prizes</Text></View><MaterialCommunityIcons name="chevron-right" size={20} color={colors.ivory}/></Pressable>
        <View style={styles.sectionHead}><Text style={styles.sectionTitle}><Phrase label={"Offline tables"}/></Text><Text style={styles.meta}>2–6 players</Text></View>
        <View style={styles.modeRow}>
          <ModeCard icon="lightning-bolt-outline" label="Quick Match" hint="Offline · 4 seats" onPress={() => setup({difficulty})} />
          <ModeCard icon="robot-outline" label="Bot Table" hint={`${players} seats · ${difficulty} bots`} onPress={() => setup({bots:"1",players:String(players),difficulty,pace:String(pace),reverse:reverse?"1":"0"})} />
        </View>
          <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
           <Pressable accessibilityRole="button" onPress={()=>setReverse(v=>!v)} style={{flexGrow:1,alignItems:"center",backgroundColor:"#123648",padding:10,borderRadius:12,borderWidth:1,borderColor:"#41707A"}}><Text style={{color:"#ffda95"}}>Bot table · {reverse?"Reverse":"Standard"} ↻</Text></Pressable>
           <Pressable accessibilityRole="button" onPress={()=>setPace(v=>v===20?30:v===30?10:20)} style={{flexGrow:1,alignItems:"center",backgroundColor:"#123648",padding:10,borderRadius:12,borderWidth:1,borderColor:"#41707A"}}><Text style={{color:"#ffda95"}}>{pace}s per turn</Text></Pressable>
          </View>
        <Text style={styles.kicker}>QUICK PRESETS</Text>
    <View style={{flexDirection:"row",flexWrap:"wrap",gap:9}}>
      <Pressable onPress={()=>setup({bots:"1",players:"6",difficulty:"hard",pace:"10"})} style={{padding:12,flexGrow:1,flexBasis:135,borderRadius:16,backgroundColor:"#755125"}}><Text style={{color:"#fff0c5",fontWeight:"900"}}>Turbo challenge</Text><Text style={{color:"white"}}>6 seats · Hard · 10s</Text></Pressable>
      {[10,20,40].map((pace,i)=><Pressable key={pace} onPress={()=>setup({bots:"1",players:"4",difficulty,pace:String(pace)})} style={{flexGrow:1,flexBasis:135,padding:12,backgroundColor:["#623245","#164c4d","#233858"][i],borderRadius:16,borderWidth:1,borderColor:"#866f54"}}>
        <Text style={{color:"#ffe4a8",fontWeight:"900"}}>{["⚡ Speed","♠ Traditional","◇ Relaxed"][i]}</Text><Text style={{color:"#ddd"}}>Offline · {pace}s per turn</Text>
      </Pressable>)}
    </View>
      </View>
      <View style={[styles.friendsColumn,landscape&&{flex:1}]}>
      <ClubEntrance style={[styles.tablePanel,compact && {padding:11,gap:6}]}>
        <ClubArtwork scene="library"/>
        <View style={styles.sectionHead}><View>{!compact && <Text style={styles.kicker}>PRIVATE ROOM</Text>}<Text style={styles.title}>Play with friends</Text></View><MaterialCommunityIcons name="account-group-outline" size={26} color={colors.gold} /></View>
        <View style={styles.tabs}>{(["host", "join", "rooms"] as const).map(tab => <Pressable accessibilityRole="tab" accessibilityState={{ selected: tableTab === tab }} key={tab} onPress={() => {watch(false);setTableTab(tab)}} style={[styles.tab, tableTab === tab && styles.tabActive]}><Text style={[styles.tabText, tableTab === tab && styles.tabTextActive]}>{tab === "host" ? "Create" : tab === "join" ? "Join a room" : "Open tables"}</Text></Pressable>)}</View>
        {tableTab === "host" ? <>
          <View style={styles.optionRow}><Text style={styles.label}><Phrase label={"Seats"}/></Text><View style={styles.chips}>{[2,3,4,5,6].map(count => <Choice key={count} active={players === count} label={String(count)} onPress={() => setPlayers(count)} />)}</View></View>
          <View style={styles.optionRow}><Text style={styles.label}><Phrase label={"Bot skill"}/></Text><View style={styles.chips}>{(["easy","normal","hard"] as const).map(item => <Choice key={item} active={difficulty === item} label={item.charAt(0).toUpperCase() + item.slice(1)} onPress={() => setDifficulty(item)} />)}</View></View>
          <View style={styles.optionRow}><View style={styles.grow}><Text style={styles.label}><Phrase label={"List publicly"}/></Text>{!compact && <Text style={styles.meta}>{publicRoom ? "Anyone can discover your room" : "Only players with your code can join"}</Text>}</View><Switch accessibilityLabel="List room publicly" value={publicRoom} onValueChange={setPublicRoom} thumbColor={colors.ivory} trackColor={{ false: "#345F70", true: "#489A98" }} /></View>
          <GameButton loading={busy} label="Create Room" hint={compact ? undefined : publicRoom ? "An open table for everyone" : "Your private invitation code"} icon="plus" onPress={() => void createRoom({ ...defaultSettings, maxPlayers: players }, publicRoom ? "public" : "private").then((ok) => enter(ok, true))} />
        </> : tableTab === "join" ? <View style={styles.joinContent}>
          <MaterialCommunityIcons name="key-outline" size={34} color={colors.gold} /><Text style={styles.joinTitle}>There’s a seat for you.</Text><Text style={styles.body}>Enter the six-character code from your host.</Text>
          <TextInput accessibilityLabel="Room code" autoCapitalize="characters" maxLength={6} onChangeText={setRoomCode} placeholder="ABC123" placeholderTextColor="#B6D9DD" style={styles.input} value={roomCode} />
          <GameButton label="Join Room" disabled={busy || roomCode.trim().length !== 6} icon="arrow-right" onPress={() => void joinRoom(roomCode).then((ok) => enter(ok, true))} />
        </View> : <View style={styles.roomsContent}>
          {watching&&<Text style={styles.inlineLink} onPress={()=>watch(false)}>Live tables only · Show all</Text>}
          <View style={styles.sectionHead}><Text style={styles.body}>{rooms.length ? `${rooms.length} open ${rooms.length === 1 ? "table" : "tables"}` : "The room is yours to start."}</Text><Pressable accessibilityLabel="Refresh open tables" onPress={() => void refreshRooms()} style={styles.refresh}><MaterialCommunityIcons name="refresh" size={21} color={colors.ivory} /></Pressable></View>
          {rooms.length ? rooms.map(room => <Pressable key={room.roomCode} onPress={() => void joinRoom(room.roomCode,room.status==="playing").then((ok) => enter(ok, room.status!=="playing"))} style={({ pressed }) => [styles.room, pressed && styles.pressed]}><MaterialCommunityIcons name="cards-outline" size={24} color={colors.gold} /><View style={styles.grow}><Text style={styles.roomCode}>{room.status==="playing"?"Watch live · ":"Join · "}{room.roomCode}</Text><Text style={styles.meta}>{room.playerCount}/{room.maxPlayers} seated · {room.spectatorCount} watching</Text></View><MaterialCommunityIcons name="arrow-right" size={21} color={colors.ivory} /></Pressable>) : <View style={styles.empty}><MaterialCommunityIcons name="cards-playing-outline" size={40} color="#A8CCD3" /><Text style={styles.body}>{watching?"No live public games right now.":"No public tables are open yet."}</Text><Pressable onPress={() => {watch(false);setTableTab("host")}}><Text style={styles.inlineLink}>Create the first table</Text></Pressable></View>}
        </View>}
      </ClubEntrance>
      <ClubEntrance style={styles.learn}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Practice &amp; rules</Text>
          <MaterialCommunityIcons name="school-outline" size={22} color={colors.gold}/>
        </View>
        <View style={styles.modeRow}>
          <ModeCard icon="cards-playing-outline" label="Free practice" hint="Unlimited games · No coins at stake" onPress={()=>setup({practice:"1",players:"4",difficulty:"normal"})}/>
          <ModeCard icon="school-outline" label="Practice" hint="Interactive lesson or guided game" onPress={practice} />
          <ModeCard icon="book-open-page-variant-outline" label="Rules" hint="How to play, escape and give Thulla" onPress={() => router.push("/rules" as never)} />
        </View>
      </ClubEntrance>
      </View>
    </View>
    {error && <View accessibilityRole="alert" style={styles.errorPanel}><MaterialCommunityIcons name="alert-circle-outline" size={20} color={colors.danger} /><Text style={styles.error}>{error}</Text></View>}
  </AppScreen>;
}

function ModeCard({ icon, label, hint, onPress }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; hint: string; onPress: () => void }) { return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.mode, pressed && styles.pressed]}><ClubArtwork scene={label==="Quick Match"?"oasis":label==="Practice"?"garden":label==="Rules"?"library":"stars"}/><MaterialCommunityIcons name={icon} size={25} color={colors.gold} /><View style={styles.grow}><Text style={styles.modeTitle}><Phrase label={label}/></Text><Text style={styles.modeHint}>{hint}</Text></View><MaterialCommunityIcons name="chevron-right" size={18} color="#B3D9DC" /></Pressable>; }
function Choice({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) { return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={[styles.choice, active && styles.choiceActive]}><Text style={[styles.choiceText, active && styles.choiceTextActive]}><Phrase label={label}/></Text></Pressable>; }

const styles = StyleSheet.create({
  onlineEdge: { position: "absolute", top: 1, left: 18, right: 18, height: 1, backgroundColor: "rgba(202,255,236,0.65)" },
  friendsColumn:{gap:12,minWidth:0},learn:{padding:12,gap:10,borderRadius:20,borderWidth:1,borderColor:"#385d6d",backgroundColor:"#0e2939"},
  columns: { gap: 14 }, columnsWide: { flexDirection: "row", alignItems: "flex-start" }, modes: { flex: 1.05, gap: 9 }, tablePanel: {overflow:"hidden", padding: 15, borderRadius: 20, borderWidth: 1, borderColor: "#9D845A", backgroundColor: "#205568", gap: 12 }, grow: { flex: 1 }, online: { minHeight: 102, flexDirection: "row", alignItems: "center", gap: 13, padding: 15, borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: "#ABC6AA", backgroundColor: "#26677B" }, onlineIcon: { width: 66, height: 76, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(164,233,221,0.12)" }, liveLine: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 8 }, dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.emerald }, kicker: { color: colors.goldBright, fontSize: 10, fontWeight: "700", letterSpacing: 1.3 }, onlineTitle: { color: colors.ivory, fontSize: 29, fontWeight: "800", letterSpacing: -0.7, marginBottom: 4 }, body: { color: colors.ivoryMuted, fontSize: 13, lineHeight: 19 }, sectionHead: { flexWrap:"wrap",flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }, sectionTitle: { color: colors.ivory, fontSize: 16, fontWeight: "700" }, title: { color: colors.ivory, fontSize: 22, fontWeight: "700", letterSpacing: -0.4, marginTop: 5 }, meta: { color: "#C5DFE4", fontSize: 11, lineHeight: 17 }, modeRow: { flexDirection: "column", gap: 8 }, mode: { overflow:"hidden", width:"100%", minHeight: 64, flexDirection: "row", alignItems: "center", gap: 7, padding: 10, borderRadius: 14, backgroundColor: "#205568", borderWidth: 1, borderColor: "#537B7E" }, modeTitle: { color: colors.ivory, fontSize: 14, fontWeight: "700" }, modeHint: { color: "#C5DFE4", fontSize: 11, marginTop: 4, lineHeight: 15 }, tabs: { flexWrap:"wrap",flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#5C899C", gap: 18 }, tab: { minHeight: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: 3, borderBottomWidth: 2, borderBottomColor: "transparent" }, tabActive: { borderBottomColor: colors.gold }, tabText: { color: "#C5DFE4", fontSize: 12, fontWeight: "600" }, tabTextActive: { color: colors.ivory }, optionRow: { flexWrap:"wrap", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }, label: { color: colors.ivory, fontSize: 12, fontWeight: "600" }, chips: { flexShrink:1, flexDirection: "row", flexWrap: "wrap", gap: 5, justifyContent: "flex-end" }, choice: { minWidth: 34, minHeight: 40, paddingHorizontal: 10, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: "#173B4A", borderWidth: 1, borderColor: "#6B9AA9" }, choiceActive: { borderColor: colors.gold, backgroundColor: "#5A5B4D" }, choiceText: { color: "#D2E9EB", fontSize: 12, fontWeight: "600" }, choiceTextActive: { color: colors.goldBright }, joinContent: { gap: 13, paddingTop: 8 }, joinTitle: { color: colors.ivory, fontSize: 22, fontWeight: "700" }, input: { height: 54, borderRadius: 12, borderWidth: 1, borderColor: "#7CAAB5", backgroundColor: "#184658", color: colors.ivory, paddingHorizontal: 17, fontSize: 22, fontWeight: "700", letterSpacing: 7 }, roomsContent: { gap: 10 }, refresh: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: "#2C6B7A" }, room: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: "#2A6276" }, roomCode: { color: colors.ivory, fontSize: 15, fontWeight: "700", letterSpacing: 2 }, empty: { alignItems: "center", justifyContent: "center", gap: 12, paddingVertical: 24 }, inlineLink: { color: colors.gold, fontSize: 13, fontWeight: "600", padding: 8 }, errorPanel: { padding: 14, flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, backgroundColor: "#593A4A" }, error: { flex: 1, color: colors.danger, fontSize: 13, lineHeight: 19 }, pressed: { opacity: 0.78 }
});
