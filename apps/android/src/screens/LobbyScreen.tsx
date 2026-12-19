import {useClubMotion} from "@/components/ui/ClubMotion";
import {Animated} from "react-native";
import {StakePicker} from "@/components/StakePicker";
import {ArenaControl} from "@/components/game/ArenaControl";
import {useCallback} from "react";
import {Phrase} from "@/store/language";
import { useMatchSetup } from "@/components/game/MatchSetup";
import { TablePreparation } from "@/components/game/TablePreparation";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { BackHandler, Modal, ScrollView, Pressable, Share, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { AppScreen } from "@/components/ui/AppScreen";
import { GameButton } from "@/components/ui/GameButton";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { WEB_APP_URL } from "@/config/env";
import { useNativeGameStore } from "@/store/gameStore";
import { colors } from "@/theme/tokens";

function ChampionArrival({children}:{children:React.ReactNode}){
 const {entrance}=useClubMotion();
 return <Animated.View style={{transform:[{scale:entrance.interpolate({inputRange:[0,.78,1],outputRange:[.65,1.12,1]})},{rotate:entrance.interpolate({inputRange:[0,1],outputRange:["-25deg","0deg"]})}],borderRadius:36,borderWidth:2,borderColor:"#ffe08c"}}>
  {children}
  <MaterialCommunityIcons name="crown" size={19} color="#ffd569" style={{position:"absolute",right:-5,top:-7,backgroundColor:"#34243a",borderRadius:10}}/>
 </Animated.View>
}
export function LobbyScreen() {
  const setup = useMatchSetup();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const landscape = width > height && width >= 700;
  const compact = landscape && height < 520;
  const state = useNativeGameStore(store => store.roomState);
  const error = useNativeGameStore(store => store.error);
  const setReady = useNativeGameStore(store => store.setReady);
  const addBot = useNativeGameStore(store => store.addBot);
  const startGame = useNativeGameStore(store => store.startGame);
  const quitMatch = useNativeGameStore(store => store.quitMatch);
  const [quote,setQuote]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (state?.status === "playing") router.replace("/match"); }, [state?.status, router]);
  useFocusEffect(useCallback(()=>{
    const subscription=BackHandler.addEventListener("hardwareBackPress",()=>{
      if(!state || state.status==="playing")return false;
      if(!busy)setConfirm(true);
      return true;
    });
    return ()=>subscription.remove();
  },[!!state,state?.status,busy]));
  if (!state) return <AppScreen title="Room unavailable" back><View style={styles.emptyState}><MaterialCommunityIcons name="cards-outline" size={40} color={colors.gold} /><Text style={styles.title}>This table has closed.</Text><Text style={styles.body}>Return to Play to find your next hand.</Text><GameButton label="Back to Play" onPress={() => router.replace("/(tabs)/play")} /></View></AppScreen>;
  const self = state.players.find(player => player.isYou);
  const isHost = self?.id === state.hostId;
  const readyCount = state.players.filter(player => player.ready || player.isBot).length;
  const share = async () => { await Share.share({ title: "Join my Bhabhi Thulla table", message: `Join room ${state.roomCode}: ${WEB_APP_URL}/join/${state.roomCode}`, url: `${WEB_APP_URL}/join/${state.roomCode}` }); };
  const leave=()=>{if(!busy)setConfirm(true)};
  const stay=()=>{if(!busy)setConfirm(false)};
  const leaveRoom=async()=>{
    if(busy || useNativeGameStore.getState().roomState?.status==="playing")return;
    setBusy(true);
    try{if(await quitMatch(false)){setConfirm(false);router.replace("/(tabs)/play");}}
    finally{setBusy(false);}
  };
  const start = async (stake:number) => { if (busy) return; setBusy(true); try { if (await startGame(stake)) router.replace("/match"); } finally { setBusy(false); } };
  return <AppScreen title="Your table" eyebrow="ROOM LOBBY" back onBack={leave} right={<Pressable accessibilityRole="button" accessibilityLabel="Share room invitation" onPress={() => void share()} style={styles.share}><MaterialCommunityIcons name="share-variant-outline" size={20} color={colors.gold} /><Text style={styles.shareText}><Phrase label={"Invite"}/></Text></Pressable>}>
    <Modal visible={confirm && state.status!=="playing"} transparent animationType="fade" onRequestClose={stay} statusBarTranslucent>
      <Pressable style={styles.confirmShade} onPress={stay}>
        <ScrollView style={{width:"100%",maxWidth:520,flexGrow:0}} contentContainerStyle={{flexGrow:1,justifyContent:"center"}} bounces={false}>
          <Pressable accessibilityRole="alert" style={styles.confirmCard} onPress={()=>undefined}>
            <View style={styles.confirmIcon}><MaterialCommunityIcons name="exit-to-app" size={27} color={colors.danger}/></View>
            <Text style={styles.confirmEyebrow}>ROOM · {state.roomCode}</Text>
            <Text style={styles.confirmTitle}>Leave this table?</Text>
            <Text style={styles.confirmBody}>You can return with the room code while the lobby is open.</Text>
            {!!error && <Text style={styles.confirmError}>{error}</Text>}
            <View style={styles.confirmActions}>
              <ArenaControl disabled={busy} icon="exit-to-app" label={busy?"Leaving…":"Leave table"} style={{flex:1}} onPress={()=>void leaveRoom()}/>
              <ArenaControl disabled={busy} icon="cards-playing-outline" tone="gold" label="Stay at table" style={{flex:1}} onPress={stay}/>
            </View>
          </Pressable>
        </ScrollView>
      </Pressable>
    </Modal>
    <TablePreparation />
    <View style={[styles.layout, landscape && styles.layoutWide]}>
      <View style={[styles.roster, compact && styles.compactPanel]}>
        <View style={styles.heading}><View><Text style={styles.kicker}>THE GUEST LIST</Text><Text style={styles.title}>{state.players.length} of {state.settings.maxPlayers} seats filled</Text></View><View style={styles.live}><View style={styles.dot} /><Text style={styles.liveText}>{readyCount} ready</Text></View></View>
        <View style={styles.players}>{Array.from({ length: state.settings.maxPlayers }, (_, index) => {
          const player = state.players[index];
          const title=player&&!player.isBot&&["World Champion","Royal Challenger","Elite Champion","Royal Champion","Grandmaster","World’s Elite"].includes(player.rankBadge??"")?player.rankBadge:undefined;
          const avatar=player&&<PlayerAvatar name={player.username} url={player.avatarUrl} avatarId={player.avatar} size={compact ? 34 : 44} online={player.connected && !player.isBot} />;
          return player ? <View key={player.id} style={[styles.player, compact && styles.playerCompact, player.isYou && styles.self]}>
            {title?<ChampionArrival>{avatar}</ChampionArrival>:avatar}
            <View style={styles.grow}><Text numberOfLines={1} style={styles.playerName}>{player.username}{player.isYou ? " · You" : ""}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={styles.playerMeta}>{title?title+" · ":""}{player.isBot ? `${player.botDifficulty ?? "normal"} bot` : player.id === state.hostId ? "Host" : player.ready ? "Ready to play" : "Not ready yet"}</Text></View>
            <MaterialCommunityIcons name={player.ready || player.isBot ? "check-circle" : "clock-outline"} size={18} color={player.ready || player.isBot ? colors.emerald : "#B3D6DB"} />
          </View> : <Pressable key={index} accessibilityRole="button" accessibilityLabel={isHost ? "Add smart bot" : "Open seat"} disabled={!isHost || busy} onPress={() => void addBot("hard")} style={[styles.player, styles.openSeat, compact && styles.playerCompact]}>
            <View style={styles.openAvatar}><MaterialCommunityIcons name={isHost ? "plus" : "account-outline"} size={23} color="#B3D6DB" /></View><View style={styles.grow}><Text style={styles.openName}><Phrase label={"Open seat"}/></Text><Text style={styles.playerMeta}>{isHost ? "Invite a friend or add a bot" : "Waiting for another player"}</Text></View>{isHost && <MaterialCommunityIcons name="robot-outline" size={18} color={colors.gold} />}
          </Pressable>;
        })}</View>
        <View style={styles.rosterFooter}><MaterialCommunityIcons name="account-multiple-outline" size={17} color={colors.gold} /><Text style={styles.body}>{isHost ? "Invite your friends, then start when everyone is ready." : "Get ready. Your host will start the hand."}</Text></View>
      </View>
      <View style={[styles.details, landscape && styles.detailsWide]}>
        <View style={[styles.codePanel, compact && styles.compactPanel]}><Text style={styles.kicker}>YOUR INVITATION CODE</Text><Text selectable style={styles.code}>{state.roomCode}</Text><Pressable accessibilityRole="button" onPress={() => void share()} style={styles.codeLink}><Text style={styles.codeLinkText}><Phrase label={"Share invitation"}/></Text><MaterialCommunityIcons name="arrow-top-right" size={15} color={colors.gold} /></Pressable></View>
        <View style={styles.rules}><Info icon="timer-outline" label={`${state.settings.turnSeconds}s turns`} /><Info icon="cards-outline" label={state.settings.funMode[0]!.toUpperCase() + state.settings.funMode.slice(1)} /><Info icon="account-eye-outline" label={state.settings.allowSpectators ? "Spectators on" : "Spectators off"} /><Info icon="microphone-outline" label={state.settings.voiceEnabled ? "Voice on" : "Voice off"} /></View>
        {self && (isHost ? <GameButton loading={busy} label="Start Game" icon="play" onPress={() => setup.ask(()=>setQuote(true))} /> : <GameButton label={self.ready ? "Ready · Cancel & refund" : "I’m ready"} icon="check-circle-outline" secondary={self.ready} onPress={() => self.ready ? void setReady(false) : setup.ask(()=>setQuote(true))} />)}
        <Pressable accessibilityRole="button" disabled={busy} onPress={leave} style={styles.leave}><Text style={styles.leaveText}><Phrase label={"Leave table"}/></Text></Pressable>
      </View>
    </View>
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {setup.dialog}
    {quote && <Modal visible onRequestClose={()=>setQuote(false)} animationType="fade">
      <StakePicker key={state.matchId+state.players.length} seats={state.players.length} casualOnly={state.settings.targetScore!==1 || state.players.filter(p=>!p.isBot).length<2} cancel={()=>setQuote(false)} confirm={amount=>{setQuote(false);if(isHost)void start(amount);else void setReady(true,amount)}}/>
    </Modal>}
  </AppScreen>;
}
function Info({ icon, label }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string }) { return <View style={styles.info}><MaterialCommunityIcons name={icon} size={16} color="#C5DFE4" /><Text style={styles.infoText}>{label}</Text></View>; }
const styles = StyleSheet.create({
  confirmShade: { flex: 1, backgroundColor: "rgba(0,0,0,0.72)", alignItems: "center", justifyContent: "center", padding: 18 },
  confirmCard: { width: "100%", maxWidth: 520, borderRadius: 24, padding: 20, alignItems: "center", backgroundColor: colors.panel, borderWidth: 1, borderColor: "rgba(232,196,90,0.34)" },
  confirmIcon: { width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(244,100,121,0.1)", borderWidth: 1, borderColor: "rgba(244,100,121,0.28)" },
  confirmEyebrow: { fontWeight:"800", color: colors.danger, fontSize: 10, marginTop: 11 },
  confirmTitle: { color: colors.ivory, fontSize: 20, fontWeight: "700", textAlign: "center", marginTop: 3 },
  confirmBody: { maxWidth: 390, color: colors.ivoryMuted, fontSize: 11, lineHeight: 16, textAlign: "center", marginTop: 6 },
  confirmError: { color: colors.danger, fontSize: 10, fontWeight: "800", textAlign: "center", marginTop: 10 },
  confirmActions: { width: "100%", flexDirection: "row", gap: 9, marginTop: 16 },

  layout: { gap: 18 }, layoutWide: { flexDirection: "row", alignItems: "flex-start" }, grow: { flex: 1, minWidth: 0 },
  roster: { flex: 1, padding: 24, borderRadius: 22, backgroundColor: "#205568", borderWidth: 1, borderColor: "#7BAEB9", gap: 20 }, compactPanel: { padding: 18 },
  heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }, kicker: { color: colors.gold, fontSize: 9, letterSpacing: 1.8, fontWeight: "700" }, title: { color: colors.ivory, fontSize: 22, fontWeight: "700", letterSpacing: -0.4, marginTop: 5 },
  live: { flexDirection: "row", gap: 6, alignItems: "center" }, dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.emerald }, liveText: { color: colors.emerald, fontSize: 11, fontWeight: "600" },
  players: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, player: { flexGrow: 1, flexBasis: "46%", minWidth: 150, minHeight: 78, borderRadius: 14, backgroundColor: "#2C697A", borderWidth: 1, borderColor: "#6A9FAE", paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 10 }, playerCompact: { minHeight: 64, paddingHorizontal: 10 }, self: { borderColor: "#C0C6A2" },
  playerName: { color: colors.ivory, fontSize: 13, fontWeight: "600" }, playerMeta: { color: colors.ivoryMuted, fontSize: 10, marginTop: 4, textTransform: "capitalize" }, openSeat: { borderStyle: "dashed", backgroundColor: "#1B4C60", borderColor: "#6E9EAD" }, openAvatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#6E9EAD" }, openName: { color: "#C5DFE4", fontSize: 13, fontWeight: "600" },
  rosterFooter: { flexDirection: "row", alignItems: "center", gap: 8 }, body: { color: colors.ivoryMuted, fontSize: 12, lineHeight: 18, flexShrink: 1 },
  details: { gap: 12 }, detailsWide: { width: "31%", minWidth: 230, maxWidth: 350 }, codePanel: { borderRadius: 20, padding: 24, backgroundColor: "#375C69", borderWidth: 1, borderColor: "#B7BD91" }, code: { color: colors.ivory, fontSize: 32, letterSpacing: 5, fontWeight: "700", marginTop: 8 }, codeLink: { minHeight: 35, flexDirection: "row", alignItems: "center", gap: 7, marginTop: 3 }, codeLinkText: { color: colors.gold, fontSize: 12, fontWeight: "600" },
  rules: { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 3 }, info: { flexBasis: "46%", flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 6 }, infoText: { color: colors.ivoryMuted, fontSize: 10 },
  share: { minHeight: 42, borderRadius: 12, backgroundColor: "#2B6273", borderWidth: 1, borderColor: "#6E9EAD", paddingHorizontal: 14, flexDirection: "row", gap: 8, alignItems: "center" }, shareText: { color: colors.ivory, fontSize: 12, fontWeight: "600" },
  leave: { minHeight: 44, alignItems: "center", justifyContent: "center" }, leaveText: { color: "#C5DFE4", fontSize: 12, fontWeight: "600" }, error: { color: colors.danger, fontSize: 13, lineHeight: 19 }, emptyState: { gap: 18, maxWidth: 400, alignSelf: "center", marginTop: 30 }
});
