import {LinearGradient} from "expo-linear-gradient";
import {TableSizePicker} from "@/components/TableSizePicker";
import {StakePicker} from "@/components/StakePicker";
import {Phrase} from "@/store/language";
import { MatchSetup } from "@/components/game/MatchSetup";
import { TablePreparation } from "@/components/game/TablePreparation";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, BackHandler, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { AppScreen } from "@/components/ui/AppScreen";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { MatchSignal } from "@/components/game/MatchSignal";
import { useNativeAuthStore } from "@/store/authStore";
import { useOnlineMatchStore } from "@/store/onlineMatchStore";
import { useNativeGameStore } from "@/store/gameStore";
import { colors } from "@/theme/tokens";

export function OnlineMatchScreen() {
  const router = useRouter();
  const [ready,setReady]=useState(()=>!!useOnlineMatchStore.getState().search);
  const [stake,choose]=useState<number|undefined>(()=>ready?0:undefined);
  const [size,setSize]=useState(()=>ready?4:0);
  if(!ready)return <MatchSetup cancel={()=>router.back()} proceed={()=>setReady(true)}/>;
  if(!size)return <TableSizePicker back={()=>setReady(false)} choose={setSize}/>;
  if(stake===undefined)return <StakePicker seats={size} cancel={()=>setSize(0)} confirm={choose}/>;
  return <Searching size={size} stake={stake}/>;
}

function Searching({stake,size:requested}:{stake:number;size:number}){
  const router=useRouter();
  const { search, start, cancel, finish } = useOnlineMatchStore();
  const size=search?.found?.targetPlayers??search?.update?.targetPlayers??requested;
  const room = useNativeGameStore(s => s.roomState);
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const compact = landscape && height < 520;
  const [now, setNow] = useState(Date.now());
  const began = useRef(false);
  const chime = useAudioPlayer(require("../../assets/sfx/escape.wav"));
  const preferences = useNativeAuthStore(s => s.profile?.preferences ?? s.guest?.preferences);
  const sounded = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!search?.found || sounded.current === search.found.ticketId) return;
    sounded.current = search.found.ticketId;
    if (preferences?.soundEnabled && preferences.uiSoundsEnabled) {
      chime.volume = preferences.masterVolume * preferences.uiSoundsVolume;
      chime.play();
    }
    if (preferences?.vibrationEnabled) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [search?.found, chime, preferences]);
  useEffect(() => { void start(stake,requested); return () => { useOnlineMatchStore.getState().cancel(); }; }, [start,stake,requested]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 200);
    const back = Platform.OS === "android" ? BackHandler.addEventListener("hardwareBackPress", () => { cancel(); return true; }) : undefined;
    const foreground = AppState.addEventListener("change", state => { if (state === "active") useOnlineMatchStore.getState().resync(); });
    return () => { clearInterval(timer); back?.remove(); foreground.remove(); };
  }, [cancel]);
  useEffect(() => {
    if (search) began.current = true;
    if (search?.found && room && room.roomCode === search.found.room.roomCode && room.status === "playing") {
      began.current = false;
      finish(); router.replace("/match");
    } else if (began.current && !search) router.replace("/(tabs)/play");
  }, [search, room, finish, router]);
  const update = search?.found ?? search?.update;
  const matched = search?.phase === "matched";
  const failed = search?.phase === "error";
  const limit=failed && /two matches|two active/i.test(search?.error ?? "");
  const [space,setSpace]=useState(0);
  const columns=space>=size*92-8?size:space>=268&&size>4?3:2;
  const roomColor=size===6?"#582344":size===5?"#163F72":"#114943";
  const roomName=size===6?"Royal Palace":size===5?"Sapphire City":"Jade Garden";
  const humans = update?.humansFound ?? 0;
  const remaining = search?.found ? Math.max(1, Math.ceil((search.found.startsAt - search.found.serverNow - (now - receivedAt(search.found))) / 1000)) : 0;
  return <AppScreen title="Online Match" eyebrow={stake?stake+" COINS · HUMAN OPPONENT REQUIRED":"FREE TABLE"}>
    <TablePreparation />

    <LinearGradient colors={[roomColor,"#0C3039","#081C2D"]} start={{x:0,y:0}} end={{x:1,y:1}}
      style={[styles.panel,compact&&{padding:12,gap:10}]}>
      <View style={styles.row}>
        <View style={styles.signal}>
          <MatchSignal active={!failed&&!matched} reducedMotion={preferences?.reducedMotion}/>
          {failed?<MaterialCommunityIcons name={limit?"cards-playing-outline":"wifi-off"} size={24} color={colors.gold}/>:
          <Text style={styles.count}>{matched?remaining:humans+"/"+size}</Text>}
        </View>
        <View style={{flex:1,gap:3}}>
          <Text style={styles.kicker}>{matched?"DEAL STARTS IN":limit?"TWO ACTIVE MATCHES":failed?"SEARCH PAUSED":roomName.toUpperCase()+"  /  "+size+" SEATS"}</Text>
          <Text style={[styles.title,compact&&{fontSize:20}]}>{matched?"Your table is ready":limit?"Rejoin from Home":failed?"Could not join":search?.phase==="connecting"?"Connecting...":"Finding players"}</Text>
        </View>
        {!failed&&!matched&&<ActivityIndicator size="small" color={colors.gold}/>}
      </View>
      {!failed&&<>
        <View style={{flexDirection:"row",gap:5}}>
          {Array.from({length:size},(_,i)=><View key={i} style={{height:4,flex:1,borderRadius:3,backgroundColor:matched?colors.gold:i<humans?"#75E8C8":"#345862"}}/>)}
        </View>
        <View onLayout={e=>setSpace(Math.floor(e.nativeEvent.layout.width))} style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
          {Array.from({length:size},(_,i)=>{
            const p=update?.players[i];
            const accent=p?.isBot?colors.gold:p?"#85E9CE":"#A3BFC7";
            return <View key={p?.id??i} style={[styles.seat,space>0&&{flexBasis:Math.floor((space-8*(columns-1))/columns)},p?{borderColor:accent,backgroundColor:"#15454B"}:{borderStyle:"dashed"}]}>
              <View style={[styles.avatar,{borderColor:accent+"70"}]}>
                {p?<PlayerAvatar name={p.username} avatarId={p.avatar} url={p.avatarUrl} size={compact?36:52}/>:
                <MaterialCommunityIcons name="account-search-outline" size={compact?30:44} color={accent}/>}
              </View>
              <Text numberOfLines={1} style={styles.name}>{p?.username??"Seat "+(i+1)}</Text>
              <View style={{flexDirection:"row",alignItems:"center",gap:4}}>
                {p&&<MaterialCommunityIcons name={p.isBot?"robot-outline":"check-circle"} size={12} color={accent}/>}
                <Text style={{fontSize:10,fontWeight:"700",color:accent}}>{p?p.isBot?"BOT":"READY":"Searching"}</Text>
              </View>
            </View>;
          })}
        </View>
      </>}
      <View style={[styles.row,{flexWrap:"wrap"}]}>
        <Text style={styles.copy}>{failed?search?.error||"Check your connection and try again.":matched?
          humans+(humans===1?" player":" players")+"  /  "+(size-humans)+(size-humans===1?" bot":" bots"):
          stake?"At least one human opponent is needed. Bots can fill the remaining seats.":"Bots will fill any seats still open when the search ends."}</Text>
        {!matched && <View style={styles.buttons}>{failed && <Pressable accessibilityRole="button" onPress={() => void start(stake,size)} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}><MaterialCommunityIcons name="refresh" size={18} color={colors.ink} /><Text style={styles.primaryText}><Phrase label={"Try again"}/></Text></Pressable>}<Pressable accessibilityRole="button" onPress={cancel} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}><Text style={styles.secondaryText}>{failed ? "Back to Play" : "Cancel search"}</Text></Pressable></View>}
      </View>
    </LinearGradient>
  </AppScreen>;
}
const arrivals = new WeakMap<object, number>();
function receivedAt(found: object) { if (!arrivals.has(found)) arrivals.set(found, Date.now()); return arrivals.get(found)!; }
const styles = StyleSheet.create({

  panel:{padding:20,gap:16,borderRadius:22,borderColor:"#B79860",borderWidth:1},
  row:{flexDirection:"row",alignItems:"center",gap:14},
  signal:{width:54,height:54,borderRadius:27,backgroundColor:"#092735",alignItems:"center",justifyContent:"center"},
  count:{color:colors.gold,fontSize:17,fontWeight:"900",fontVariant:["tabular-nums"]},
  kicker:{fontSize:10,letterSpacing:1.4,fontWeight:"800",color:colors.gold},
  title:{fontSize:26,fontWeight:"800",color:colors.ivory},
  seat:{flexGrow:1,flexBasis:84,alignItems:"center",backgroundColor:"#0C2835",borderColor:"#557981",borderWidth:1,borderRadius:16,paddingVertical:10,paddingHorizontal:4,gap:5},
  avatar:{padding:3,borderWidth:1,borderRadius:40,backgroundColor:"#0B2330",alignItems:"center",justifyContent:"center"},
  name:{maxWidth:"100%",fontWeight:"700",fontSize:13,color:colors.ivory},
  copy:{flexGrow:1,flexBasis:195,color:"#C6DFE4",fontSize:13,lineHeight:18},
  buttons:{flexDirection:"row",flexWrap:"wrap",gap:8},
  primary: { paddingHorizontal:16,minHeight: 44, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.gold }, primaryText: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  secondary: { minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#86B6BD", paddingHorizontal: 12 }, secondaryText: { color: colors.ivory, fontSize: 13, fontWeight: "600" }, pressed: { opacity: 0.72 }
});
