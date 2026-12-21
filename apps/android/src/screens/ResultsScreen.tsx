import {RewardVideo} from "@/components/RewardVideo";
import {PassEntry} from "@/components/PassEntry";
import {useContext as useAgeContext} from "react";
import {Teen} from "@/components/PlayerAccess";
import {RematchCountdown} from "@/components/game/RematchCountdown";
import {VictoryPodium} from "@/components/game/VictoryPodium";
import {RoyalReward,type Award} from "@/components/ui/RoyalReward";
import {PayoutBurst} from "@/components/PayoutBurst";
import {useWalletData} from "@/components/StakePicker";
import {Phrase} from "@/store/language";
import {InstantReplay} from "@/components/InstantReplay";
import {useT} from "@/store/language";
import { useNativeAuthStore } from "@/store/authStore";
import { rankedFinish } from "@/services/api";
import { rankTier, type RankedFinish } from "@getaway-cards/shared";
import { matchHighlights } from "@/store/highlights";
import { ClubArtwork } from "@/components/ui/ClubArtwork";
import { EventMedal } from "@/components/events/EventUi";
import { useMatchSetup } from "@/components/game/MatchSetup";
import { useOfflineWallet,isPractice,markPractice } from "@/store/offlineWallet";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Sharing from "expo-sharing";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { captureRef } from "react-native-view-shot";
import { AppScreen } from "@/components/ui/AppScreen";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { ResultCelebration } from "@/components/game/ResultCelebration";
import { EventResultActions } from "@/components/events/EventResultActions";
import { usePlayerEventProgress } from "@/hooks/useEventsProgress";
import { useNativeGameStore } from "@/store/gameStore";
import { useOnlineMatchStore } from "@/store/onlineMatchStore";
import { colors } from "@/theme/tokens";

export function ResultsScreen() {
 const teen=useAgeContext(Teen);
  const t=useT();
  const wallet = useOfflineWallet();
  const setup = useMatchSetup();
  const router = useRouter();
  const eventProgress = usePlayerEventProgress();
  const { width, height } = useWindowDimensions();
  const landscape = width > height && width >= 700;
  const compact = landscape && height < 520;
  const state = useNativeGameStore(store => store.roomState ?? store.lastCompletedState);
  const {wallet:account}=useWalletData(state && state.roomCode!=="OFFLINE" && state.status==="game_over"?state.matchId:"");
  const slip=account?.slips.find(s=>s.matchId===state?.matchId && s.status==="finished");
  const profit=slip?(slip.returned??0)-slip.amount:0;
  const rematch = useNativeGameStore(store => store.rematch);
  const clearRoom = useNativeGameStore(store => store.clearRoom);
  const error = useNativeGameStore(store => store.error);
  const cardRef = useRef<View>(null);
  const token=useNativeAuthStore(s=>s.authToken);
  const [finish,setFinish]=useState<RankedFinish|null>(null);
  useEffect(()=>{
    let active=true;
    setFinish(null);
    if(token && state?.roomMode==="online_quick_match" && state.status==="game_over"){
      void rankedFinish(state.matchId,token).then(({finish})=>{if(active)setFinish(finish);}).catch(()=>{});
    }
    return ()=>{active=false;};
  },[token,state?.matchId,state?.roomMode,state?.status]);
  const [viewPrize,openPrize]=useState(false);
  const [sharing, setSharing] = useState(false);
  const [rematchAccepted, setRematchAccepted] = useState(false);
  const placements = useMemo(() => {
    if (!state) return [];
    const escaped = state.escapeOrder.map(id => state.players.find(player => player.id === id)).filter(Boolean);
    return [...escaped, ...state.players.filter(player => !state.escapeOrder.includes(player.id))];
  }, [state]);
  useEffect(() => {
    if (state && state.status !== "game_over" && state.status !== "lobby") router.replace("/match");
  }, [router, state]);
  useEffect(() => {
    if (state?.roomMode === "online_quick_match") void useOnlineMatchStore.getState().prepareRecovery();
  }, [state?.roomMode]);
  if (!state) return <AppScreen title="Result unavailable" back><Text style={styles.body}>This completed match is no longer available.</Text></AppScreen>;
  const self = state.players.find(player => player.isYou);
  const eventOutcome = eventProgress.lastOutcome?.matchId === state.matchId && eventProgress.lastOutcome.runId === eventProgress.run?.id ? eventProgress.lastOutcome : undefined;
  const recap=matchHighlights.read(state);
  const prize = wallet?.receipt.matchId === state.matchId ? wallet.receipt : undefined;
  const won = eventOutcome ? eventOutcome.qualified : Boolean(self && self.id !== state.bhabhiId);
  const place = self ? placements.findIndex(p => p?.id === self.id)+1 : 0;
  const first = place===1 && self?.id!==state.bhabhiId;
  const crowded = compact && placements.length>4;
  const acceptedBySelf = Boolean(self && state.rematch?.acceptedPlayerIds.includes(self.id));
  const acceptedCount = state.rematch?.acceptedPlayerIds.length ?? (rematchAccepted ? 1 : 0);
  const requiredCount = state.rematch?.requiredPlayerIds.length ?? state.players.filter(player => !player.isBot).length;
  const share = async () => {
    try {
      setSharing(true);
      await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
      const uri = await captureRef(cardRef, { format: "png", quality: 1, result: "tmpfile" });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Share match result" });
      else Alert.alert("Share result", `${self ? won ? "Escaped" : "Became Bhabhi" : "Match complete"} in room ${state.roomCode}.`);
    } catch { Alert.alert("Share unavailable", "The result image could not be created."); }
    finally { setSharing(false); }
  };
  const replay = async () => { const practice=isPractice(state.matchId); if (await rematch()){if(practice)markPractice(useNativeGameStore.getState().roomState?.matchId);setRematchAccepted(true)} };
  return <AppScreen title={eventOutcome ? won ? "Stage cleared" : "A fresh start" : first ? "First out!" : "Match results"} eyebrow={eventOutcome ? eventProgress.run?.event.name.toUpperCase() : "MATCH COMPLETE"}>
    {!teen && state.roomMode==="online_quick_match" && first && <PassEntry place="results"/>}
    <View style={[styles.layout, landscape && styles.layoutWide]}>
      <View style={[styles.summary, landscape && styles.summaryWide, compact && styles.summaryCompact]}>
        <ClubArtwork scene={won?"palace":"city"}/>
        <LinearGradient pointerEvents="none" colors={["#061B3100","#071E2EED"]} style={StyleSheet.absoluteFill} />
        <ResultCelebration resultId={`${state.matchId}:${state.round}`} champion={first} streak={recap.streak} earnedAt={recap.earnedAt ?? state.lastTrick?.resolvedAt ?? state.updatedAt} won={won && Boolean(self)} />
        <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}>
          <EventMedal icon={won ? first ? "crown" : "trophy" : "cards-spade"} size={compact?50:75} earned={won}/>
          {!!place && <View style={{alignItems:"flex-end"}}>
            <Text style={styles.kicker}><Phrase label={"YOUR PLACE"}/></Text>
            <Text style={{color:colors.ivory,fontSize:24,fontWeight:"900"}}>{place} <Text style={{fontSize:14,color:colors.ivoryMuted}}>of {placements.length}</Text></Text>
          </View>}
        </View>
        <Text style={styles.kicker}>{eventOutcome ? won ? "GOAL ACHIEVED" : "YOUR NEXT RUN AWAITS" : self ? won ? first ? "TABLE WINNER" : "HAND CLEARED" : "THE COMEBACK STARTS HERE" : "THANKS FOR WATCHING"}</Text>
        <Text style={[styles.outcome, compact && styles.outcomeCompact]}>{eventOutcome ? won ? eventProgress.run?.status === "won" ? "Journey complete." : "You’re through." : "Another route?" : self ? won ? first ? "You won!" : "You escaped!" : "You’re Bhabhi" : "Final standings"}</Text>
        {recap.streak>=2 && <View style={styles.streak}>
          <MaterialCommunityIcons name="fire" size={20} color="#ffd677"/>
          <Text style={{color:"#ffe39e",fontWeight:"900"}} numberOfLines={1} adjustsFontSizeToFit>{recap.streak} wins in a row{recap.streak>=10?" · Legend":recap.streak>=5?" · Unstoppable":recap.streak>=3?" · On fire":""}</Text>
        </View>}
        {slip && <LinearGradient colors={profit<0?["#592638","#251E31"]:["#134B44","#0A2333"]} style={{borderRadius:16,padding:14,gap:6,borderWidth:1,borderColor:"#AC905B"}}>
          {profit>0 && <PayoutBurst/>}
          <Text style={styles.kicker}>{profit<0?"BHABHI":profit?"ROYAL PAYOUT":"STAKE RETURNED"}</Text>
          <Text accessibilityLiveRegion="polite" style={{fontSize:26,fontWeight:"900",color:profit<0?"#FFA998":"#FFE0A0"}}>{profit>0?"+":""}{profit.toLocaleString()} coins</Text>
          <Text style={styles.body}>Stake {slip.amount}   ·   Returned {slip.returned}</Text>
          <Text style={styles.body}>Balance after settlement  {slip.balance}</Text>
        </LinearGradient>}
        {prize&&prize.place===1&&prize.total>0&&!wallet?.doubled?.includes(prize.matchId)&&<RewardVideo win={prize}/>}
        {viewPrize&&<RoyalReward award={{label:prize?"Offline match":"Royal Stakes",amount:prize?.total??profit,balance:prize?wallet?.coins:undefined,source:"match"}} close={()=>openPrize(false)}/>}
        {(prize?.total??profit)>0&&<Pressable onPress={()=>openPrize(true)}><Text style={{color:colors.goldBright,fontWeight:"800",paddingVertical:8}}>View match reward →</Text></Pressable>}
        {!!state.luckySeatId&&<Text style={styles.body}>Lucky Seat · {state.players.find(p=>p.id===state.luckySeatId)?.username} {prize?.lucky?"· +25 coins":state.escapeOrder.slice(0,Math.floor(state.players.length/2)).includes(state.luckySeatId)?"· Challenge won":"· Missed top half"}</Text>}
        {prize && <View accessibilityLiveRegion="polite" style={styles.rematchStatus}><MaterialCommunityIcons name="circle-multiple" size={20} color={colors.goldBright}/><Text style={{color:colors.goldBright,fontWeight:"800",flex:1,fontSize:13}}>{prize.total>0?"+":""}{prize.total} coins{prize.daily || prize.weekly ? " · Base "+prize.base : ""}{prize.daily ? " · Daily +" + prize.daily : ""}{prize.weekly ? " · Weekly +" + prize.weekly : ""}</Text></View>}
        {!slip && !prize && !eventOutcome && <Text style={styles.body}>{self ? won ? "You cleared your hand." : "Ready for another hand?" : "The final standings are in."}</Text>}
        {eventOutcome ? <EventResultActions matchId={state.matchId} /> : <>
        {state.rematch&&<RematchCountdown key={state.rematch.id} state={state}/>}
        {(state.rematch || rematchAccepted) && <View accessibilityLiveRegion="polite" style={styles.rematchStatus}><MaterialCommunityIcons name="account-check-outline" size={17} color={colors.emerald} /><Text style={styles.rematchStatusText}>{acceptedCount} of {requiredCount} players accepted{state.roomMode === "online_quick_match" ? " · Open seats will search for players" : ""}</Text></View>}
        {self && <Pressable accessibilityRole="button" disabled={rematchAccepted || acceptedBySelf} onPress={() => state.roomCode==="OFFLINE" ? setup.ask(replay) : void replay()} style={({ pressed }) => [styles.rematch, (rematchAccepted || acceptedBySelf) && styles.disabled, pressed && styles.pressed]}><MaterialCommunityIcons name={rematchAccepted || acceptedBySelf ? "check" : "refresh"} size={19} color={colors.ink} /><Text style={styles.rematchText}>{rematchAccepted || acceptedBySelf ? "Rematch accepted" : state.roomCode==="OFFLINE"?t("Play again"):"Free rematch"}</Text></Pressable>}
        <View style={styles.actions}><Pressable accessibilityRole="button" disabled={sharing} onPress={() => void share()} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}><MaterialCommunityIcons name="share-variant-outline" size={16} color={colors.gold} /><Text style={styles.secondaryText}>{sharing ? "Preparing…" : "Share certificate"}</Text></Pressable><Pressable accessibilityRole="button" onPress={() => { clearRoom(); router.replace(teen?"/":"/(tabs)"); }} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}><MaterialCommunityIcons name="home-outline" size={17} color={colors.ivoryMuted} /><Text style={styles.secondaryText}><Phrase label={"Home"}/></Text></Pressable></View>
        </>}
      </View>
      <View ref={cardRef} collapsable={false} style={[styles.capture, landscape && {flex:1}, compact && styles.captureCompact]}>
        <ClubArtwork scene="stars"/>
        <LinearGradient pointerEvents="none" colors={["#07172D22","#021525CC"]} style={StyleSheet.absoluteFill}/>
        <View style={[styles.captureHead,compact && {paddingBottom:10}]}><MaterialCommunityIcons name="cards-spade" size={25} color={colors.gold} /><View style={styles.grow}><Text style={styles.brand}>BHABHI THULLA</Text><Text style={styles.caption}>MATCH CERTIFICATE</Text></View><Text style={styles.resultId}>#{state.matchId.slice(-6).toUpperCase()}</Text></View>
        <VictoryPodium key={state.matchId} players={placements.flatMap(p=>p&&p.id!==state.bhabhiId?[p]:[]).slice(0,3)} compact={compact} sharing={sharing}/>
        <Text style={{color:"#FFDF9D",fontWeight:"800",marginVertical:6,textAlign:"center"}}>♛  {recap.tricks} tricks   ·   {recap.thullas} Thullas   ·   {state.players.length} players</Text>
        {!!recap.highlights[0] && <Text numberOfLines={1} style={{color:"#D4F6EF",textAlign:"center"}}>{recap.highlights[0].title} · {recap.highlights[0].detail}</Text>}
        <View style={[styles.placements,crowded && {gap:4}]}>{placements.map((player, index) => player && <View key={player.id} style={[styles.place, compact && styles.placeCompact, crowded && {minHeight:36}, index===0 && styles.champion, player.id === state.bhabhiId && styles.bhabhi, player.isYou && index!==0 && styles.self]}>
          {index===0 && <LinearGradient pointerEvents="none" colors={["#845827","#473119","#251E23"]} start={{x:0,y:0}} end={{x:1,y:0}} style={[StyleSheet.absoluteFill,{borderRadius:8}]} />}
          <View style={styles.rank}>{index===0 ? <MaterialCommunityIcons name="crown" size={21} color="#FFE39C"/> : <Text style={[styles.rankText, index === 0 && styles.first]}>{player.id === state.bhabhiId ? "—" : String(index + 1).padStart(2, "0")}</Text>}</View>
          <PlayerAvatar name={player.username} url={player.avatarUrl} avatarId={player.avatar} size={crowded?26:compact ? 32 : 40} />
          <View style={styles.grow}><Text numberOfLines={1} style={[styles.player,index===0 && {color:"#FFEDBE",fontWeight:"900",fontSize:15}]}>{player.username}{player.isYou ? " · You" : ""}</Text>{!crowded && <Text style={styles.playerKind}>{player.isBot ? "BOT" : "PLAYER"}</Text>}</View>
          <View style={styles.placementStatus}>{index === 0 && player.id !== state.bhabhiId && <MaterialCommunityIcons name="star-four-points" size={15} color={colors.gold} />}<Text style={[styles.status,index===0 && {color:"#FFE49F"}, player.id === state.bhabhiId && styles.bhabhiText]}>{player.id === state.bhabhiId ? "BHABHI" : index === 0 ? "FIRST OUT" : "ESCAPED"}</Text></View>
        </View>)}</View>
        {finish && finish.matchId===state.matchId && <Pressable accessibilityRole="button" onPress={()=>teen?router.replace("/"):router.push("/rankings" as never)} style={[styles.streak,{marginTop:9,backgroundColor:"#102d3f"}]}>
          <MaterialCommunityIcons name="shield-star" size={18} color={rankTier(finish.career).color}/>
          <Text style={{color:rankTier(finish.career).color,fontWeight:"800"}}>{rankTier(finish.career-finish.delta).name!==rankTier(finish.career).name?(finish.delta>0?"↑ Promoted · ":"↓ Relegated · "):""}{rankTier(finish.career).name} · {finish.career} RP</Text>
          <Text style={{color:colors.ivory}}>{finish.delta>0?"+":""}{finish.delta} RP</Text>
        </Pressable>}
        <InstantReplay fastest={recap.fastest} recovery={recap.recovery} resolution={recap.resolution} big={recap.replay} final={recap.final}/>
        {recap.tricks>0 && <View style={styles.highlights}>
          <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:4}}>
            <Text style={styles.kicker}>{recap.partial?"HIGHLIGHTS WHILE SEATED":"MATCH HIGHLIGHTS"}</Text>
            <Text style={styles.numbers}>{recap.tricks} tricks · {recap.thullas} Thullas</Text>
          </View>
          {recap.highlights.map(item=><View key={item.title} style={styles.award}>
            <MaterialCommunityIcons name={item.icon} size={17} color={item.icon==="fire"?"#ffad68":"#f3ce86"}/>
            <Text style={{fontSize:11,color:"#ffe5ac",fontWeight:"800"}}>{item.title}</Text>
            <Text style={{flex:1,textAlign:"right",fontSize:12,color:"#e2f7fa"}}>{item.detail}</Text>
          </View>)}
        </View>}
        {!!finish?.after && finish.matchId===state.matchId && <Text style={[styles.caption,{color:colors.gold,fontSize:12}]}>World #{finish.before} → #{finish.after}   {finish.promotion?"  +500 promotion coins":""}</Text>}
        <View style={[styles.captureFooter,compact && {marginTop:5}]}><Text style={styles.caption}>{state.settings.funMode.toUpperCase()} · {state.players.length} PLAYERS</Text><Text style={[styles.caption,{color:colors.gold}]}>♠   ♥   ♦   ♣</Text></View>
      </View>
    </View>
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {setup.dialog}
  </AppScreen>;
}
const styles = StyleSheet.create({
  highlights:{marginTop:10,borderRadius:14,padding:12,gap:9,backgroundColor:"#061c30de",borderWidth:1,borderColor:"#345066"},
  award:{flexDirection:"row",alignItems:"center",gap:6},
  numbers:{fontSize:11,fontWeight:"700",color:"#91e3d2"},
  streak:{alignSelf:"flex-start",flexDirection:"row",alignItems:"center",backgroundColor:"#562c19",borderRadius:14,paddingHorizontal:10,paddingVertical:5,gap:5},
  layout: { gap: 14 }, layoutWide: { flexDirection: "row", alignItems: "flex-start" }, grow: { flex: 1, minWidth: 0 },
  summary: { gap: 15,padding:19,borderRadius:20,overflow:"hidden",borderColor:"#9B865C",borderWidth:1,backgroundColor:"#102D3E" }, summaryWide: { flex: 0.8, maxWidth: 380 }, summaryCompact: { gap: 7,padding:13 },
  kicker: { color: colors.gold, fontSize: 9, letterSpacing: 1.8, fontWeight: "700" }, outcome: { color: colors.ivory, fontSize: 36, lineHeight: 41, fontWeight: "700", letterSpacing: -1 }, outcomeCompact: { fontSize: 27, lineHeight: 32 },
  body: { color: colors.ivoryMuted, fontSize: 13, lineHeight: 20 }, rematchStatus: { flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 3 }, rematchStatusText: { flex: 1, color: colors.emeraldSoft, fontSize: 11, lineHeight: 17 },
  rematch: { minHeight: 48, borderTopLeftRadius: 4, borderTopRightRadius: 14, borderBottomLeftRadius: 14, borderBottomRightRadius: 4, borderWidth: 1, borderBottomWidth: 4, borderTopColor: "#FFF3CD", borderColor: "#9B763F", backgroundColor: colors.gold, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, marginTop: 4 }, rematchText: { color: colors.ink, fontSize: 14, fontWeight: "800" }, disabled: { opacity: 0.5 },
  actions: { flexDirection: "row", gap: 8 }, secondary: { flex: 1, minHeight: 44, borderTopLeftRadius: 4, borderTopRightRadius: 12, borderBottomLeftRadius: 12, borderBottomRightRadius: 4, borderWidth: 1, borderBottomWidth: 3, borderColor: "#83B6C0", backgroundColor: "#16384A", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }, secondaryText: { color: colors.ivoryMuted, fontSize: 11, fontWeight: "700" },
  capture: { overflow:"hidden", minWidth: 0, backgroundColor: "#0B2035", borderWidth: 1, borderTopWidth: 2, borderColor: "#8DB7BD", borderTopColor: "#C6AC7B", borderTopLeftRadius: 5, borderTopRightRadius: 22, borderBottomLeftRadius: 22, borderBottomRightRadius: 5, padding: 24 }, captureCompact: { padding: 12 },
  captureHead: { flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 18 }, brand: { color: colors.ivory, fontSize: 13, fontWeight: "700", letterSpacing: 1.1 }, caption: { color: "#C5DFE4", fontSize: 8, fontWeight: "600", letterSpacing: 0.6, marginTop: 4 }, resultId: { color: colors.gold, fontSize: 10, fontWeight: "600" },
  placements: { gap: 7 }, champion:{borderColor:"#F4CD79",backgroundColor:"#503617"}, place: { minHeight: 66, borderRadius: 9, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "#102C3FEB", borderWidth: 1, borderColor: "#385566" }, placeCompact: { minHeight: 45, paddingHorizontal: 10, gap: 8 },
  rank: { width: 22, alignItems: "center" }, rankText: { color: "#B9DADF", fontSize: 16, fontWeight: "600" }, first: { color: colors.gold }, player: { color: colors.ivory, fontSize: 13, fontWeight: "600" }, playerKind: { color: "#C5DFE4", fontSize: 8, fontWeight: "600", letterSpacing: 1, marginTop: 3 },
  placementStatus: { flexDirection: "row", alignItems: "center", gap: 5 }, status: { color: colors.emeraldSoft, fontSize: 9, fontWeight: "700", letterSpacing: 0.6 }, self: { borderColor: "#C0BD96" }, bhabhi: { backgroundColor: "#482638", borderColor: "#A65B68" }, bhabhiText: { color: colors.danger },
  captureFooter: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 5, marginTop: 13 }, error: { color: colors.danger, fontSize: 13, lineHeight: 19 }, pressed: { opacity: 0.75 }
});
