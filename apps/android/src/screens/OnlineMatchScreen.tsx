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
  if(!size)return <AppScreen title="Choose your table" eyebrow="ONLINE MATCH" back onBack={()=>setReady(false)}>
    <View style={[styles.main,{gap:14}]}>
     <Text style={styles.description}>Play with another human to earn rank points. Empty seats fill with bots.</Text>
     <View style={{flexDirection:"row",gap:10}}>{[4,5,6].map(n=><Pressable key={n} onPress={()=>setSize(n)} style={[styles.seat,{padding:10}]}>
      <MaterialCommunityIcons name="cards-spade" size={24} color={colors.gold}/>
      <Text style={{fontSize:17,color:colors.ivory,fontWeight:"800"}}>{n} players</Text>
      <Text style={{color:colors.gold}}>First +{10*n-10} RP</Text>
     </Pressable>)}</View>
    </View></AppScreen>;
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
  const update = search?.update;
  const matched = search?.phase === "matched";
  const failed = search?.phase === "error";
  const limit=failed && /two matches|two active/i.test(search?.error ?? "");
  const humans = update?.humansFound ?? 0;
  const remaining = search?.found ? Math.max(1, Math.ceil((search.found.startsAt - search.found.serverNow - (now - receivedAt(search.found))) / 1000)) : 0;
  return <AppScreen title="Online Match" eyebrow={stake?stake+" COINS · HUMAN OPPONENT REQUIRED":"FREE TABLE"}>
    <TablePreparation />
    <View style={[styles.layout, landscape && styles.layoutWide]}>
      <View style={[styles.main, compact && styles.mainCompact]}>
        <View style={styles.topLine}><View style={[styles.statusDot, failed && styles.errorDot]} /><Text style={styles.eyebrow}>{matched ? "YOUR TABLE IS READY" : limit ? "TWO MATCHES IN PROGRESS" : failed ? "LET’S GET YOU RECONNECTED" : "LIVE MATCHMAKING"}</Text>{!failed && !matched && <ActivityIndicator size="small" color={colors.gold} />}</View>
        <Text style={[styles.title, compact && styles.titleCompact]}>{matched ? "A good hand starts here." : limit ? "Rejoin a table from Home." : failed ? "A brief interruption." : "Finding your table."}</Text>
        <Text style={styles.description}>{search?.error ?? (search?.phase === "connecting" ? "Connecting to the card room…" : matched ? `${humans} real ${humans === 1 ? "player" : "players"} · ${size - humans} ${size - humans === 1 ? "bot" : "bots"}` : "Real players first. We’ll fill any empty seats when the search ends.")}</Text>
        <View style={[styles.seats, !landscape && styles.seatsWrap, compact && styles.seatsCompact]}>
          {Array.from({ length: size }, (_, index) => {
            const player = update?.players[index];
            return <View key={player?.id ?? index} style={[styles.seat, !landscape && styles.seatPortrait, player && styles.seatReady, compact && styles.seatCompact]}>
              <View style={styles.avatarSlot}>{player ? <PlayerAvatar name={player.username} avatarId={player.avatar} url={player.avatarUrl} size={compact ? 40 : 56} /> : <MaterialCommunityIcons name="account-outline" size={compact ? 32 : 40} color="#8FA9BC" />}</View>
              <Text numberOfLines={1} style={styles.name}>{player?.username ?? "Open seat"}</Text>
              <View style={styles.seatStatus}>{player && <MaterialCommunityIcons name={player.isBot ? "robot-outline" : "check-circle"} size={12} color={player.isBot ? colors.gold : colors.emerald} />}<Text style={[styles.seatLabel, player && styles.seatLabelReady]}>{player ? player.isBot ? "BOT" : "READY" : "Searching"}</Text></View>
            </View>;
          })}
        </View>
        <View style={[styles.progressTrack, compact && styles.progressTrackCompact]}><View style={[styles.progressFill, { width: `${matched ? 100 : humans * 25}%` }]} /></View>
      </View>
      <View style={[styles.summary, landscape && styles.summaryWide, compact && styles.summaryCompact]}>
        <View style={[styles.countCircle, matched && styles.countCircleReady, compact && styles.countCircleCompact]}><MatchSignal active={!failed && !matched} reducedMotion={preferences?.reducedMotion} />{failed ? <MaterialCommunityIcons name="wifi-off" size={34} color={colors.gold} /> : matched ? <Text style={styles.countdown}>{remaining}</Text> : <><Text style={styles.count}>{humans}<Text style={styles.countOf}> / {size}</Text></Text><Text style={styles.countCaption}>PLAYERS FOUND</Text></>}</View>
        <Text style={styles.summaryTitle}>{matched ? "Taking your seats" : failed ? "Your next move" : "Humans first"}</Text>
        <Text style={styles.summaryCopy}>{matched ? "The cards will be dealt in a moment." : failed ? "Try the connection again or return to choose another table." : "Four players. One shared game. Bots only fill the seats left open."}</Text>
        {!matched && <View style={styles.buttons}>{failed && <Pressable accessibilityRole="button" onPress={() => void start(stake,size)} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}><MaterialCommunityIcons name="refresh" size={18} color={colors.ink} /><Text style={styles.primaryText}><Phrase label={"Try again"}/></Text></Pressable>}<Pressable accessibilityRole="button" onPress={cancel} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}><Text style={styles.secondaryText}>{failed ? "Back to Play" : "Cancel search"}</Text></Pressable></View>}
      </View>
    </View>
  </AppScreen>;
}
const arrivals = new WeakMap<object, number>();
function receivedAt(found: object) { if (!arrivals.has(found)) arrivals.set(found, Date.now()); return arrivals.get(found)!; }
const styles = StyleSheet.create({
  layout: { gap: 18 }, layoutWide: { flexDirection: "row", alignItems: "stretch" },
  main: { flex: 1, borderTopLeftRadius: 5, borderTopRightRadius: 22, borderBottomLeftRadius: 22, borderBottomRightRadius: 5, padding: 28, backgroundColor: "rgba(37,94,114,0.97)", borderWidth: 1, borderColor: "#8AB6BE", borderTopColor: "#C7C79D", shadowColor: "#000", shadowOpacity: 0.22, shadowRadius: 14, elevation: 5 }, mainCompact: { padding: 20 },
  topLine: { flexDirection: "row", alignItems: "center", gap: 8 }, statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.emerald }, errorDot: { backgroundColor: colors.gold },
  eyebrow: { flex: 1, color: colors.gold, fontSize: 10, fontWeight: "700", letterSpacing: 1.7 }, title: { color: colors.ivory, fontSize: 32, fontWeight: "700", letterSpacing: -0.8, marginTop: 16 }, titleCompact: { fontSize: 25, marginTop: 10 },
  description: { color: colors.ivoryMuted, fontSize: 13, lineHeight: 20, marginTop: 8, maxWidth: 580 },
  seats: { flexDirection: "row", gap: 10, marginTop: 26 }, seatsCompact: { marginTop: 16 }, seatsWrap: { flexWrap: "wrap" }, seat: { flex: 1, minWidth: 0, borderTopLeftRadius: 4, borderTopRightRadius: 17, borderBottomLeftRadius: 17, borderBottomRightRadius: 4, backgroundColor: "#285F76", borderWidth: 1, borderBottomWidth: 3, borderColor: "#76A4B6", padding: 16, alignItems: "center", gap: 11 },
  seatPortrait: { flexBasis: "45%" }, seatReady: { backgroundColor: "#2A6574", borderColor: "#A7E1D5" }, seatCompact: { padding: 12, gap: 7 }, avatarSlot: { minHeight: 46, alignItems: "center", justifyContent: "center" },
  name: { color: colors.ivory, fontSize: 13, fontWeight: "600", maxWidth: "100%" }, seatStatus: { flexDirection: "row", alignItems: "center", gap: 4 }, seatLabel: { color: "#BDDADF", fontSize: 10, fontWeight: "600" }, seatLabelReady: { color: colors.ivoryMuted },
  progressTrack: { height: 3, backgroundColor: "#397082", borderRadius: 2, marginTop: 20, overflow: "hidden" }, progressTrackCompact: { marginTop: 12 }, progressFill: { height: 3, backgroundColor: colors.gold },
  summary: { alignItems: "center", justifyContent: "center", borderTopLeftRadius: 5, borderTopRightRadius: 22, borderBottomLeftRadius: 22, borderBottomRightRadius: 5, padding: 25, backgroundColor: "rgba(33,83,105,0.97)", borderWidth: 1, borderColor: "#7FAEB8", borderTopColor: "#C7C79D", gap: 12 }, summaryWide: { width: "27%", minWidth: 190, maxWidth: 300 }, summaryCompact: { padding: 18, gap: 9 },
  countCircle: { width: 112, height: 112, borderRadius: 56, borderWidth: 2, borderColor: "#A0D2D0", alignItems: "center", justifyContent: "center", backgroundColor: "#2C6478", marginVertical: 9 }, countCircleReady: { borderColor: colors.gold, backgroundColor: "#615A46" },
  countCircleCompact: { width: 80, height: 80, borderRadius: 40 },
  count: { color: colors.ivory, fontSize: 35, fontWeight: "700" }, countOf: { color: "#BDDADF", fontSize: 19, fontWeight: "500" }, countCaption: { color: colors.ivoryMuted, fontSize: 8, letterSpacing: 1.1, marginTop: 4 }, countdown: { color: colors.goldBright, fontSize: 44, fontWeight: "700" },
  summaryTitle: { color: colors.ivory, fontSize: 17, fontWeight: "600", textAlign: "center" }, summaryCopy: { color: colors.ivoryMuted, fontSize: 12, lineHeight: 18, textAlign: "center" }, buttons: { width: "100%", gap: 8, marginTop: 4 },
  primary: { minHeight: 44, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.gold }, primaryText: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  secondary: { minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#86B6BD", paddingHorizontal: 12 }, secondaryText: { color: colors.ivory, fontSize: 13, fontWeight: "600" }, pressed: { opacity: 0.72 }
});
