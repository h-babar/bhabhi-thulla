import {PassEntry} from "@/components/PassEntry";
import {Phrase} from "@/store/language";
import {SeasonLink} from "@/components/SeasonLink";
import {RoyalLink} from "@/components/RoyalLink";
import { ClubArtwork } from "@/components/ui/ClubArtwork";
import { useMatchSetup } from "@/components/game/MatchSetup";
import { dailyTargets, weeklyTargets, winProgress } from "@/game/offlineRewards";
import { ClubEntrance } from "@/components/ui/ClubMotion";
import { useOfflineWallet } from "@/store/offlineWallet";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { AppScreen } from "@/components/ui/AppScreen";
import { EndEventDialog, EventButton, EventMedal, EventNotice, EventProgressBar, EventRewardShimmer, masteryFor, StarPill, useEventRewardClaim } from "@/components/events/EventUi";
import { ArenaPlate } from "@/components/game/ArenaControl";
import { eventCircuits, getDailyEvent } from "@/data/events";
import { isEventUnlocked, utcDayKey } from "@/game/eventProgress";
import { useEventsProgress } from "@/hooks/useEventsProgress";
import { canClaimEventReward, hasEventInProgress, useEventsStore } from "@/store/eventsStore";
import { useNativeGameStore } from "@/store/gameStore";
import { colors } from "@/theme/tokens";

export function EventsScreen() {
  const wallet = useOfflineWallet();
  const setup = useMatchSetup();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { progress, hydrated, hydrationError, launching, error, notice, now } = useEventsProgress();
  const [tab, setTab] = useState<"play" | "collection">("play");
  const [endOpen, setEndOpen] = useState(false);
  const reward = useEventRewardClaim();
  const room = useNativeGameStore(state => state.roomState);
  const daily = getDailyEvent(now);
  const dailyDone = progress.dailyClaims.includes(utcDayKey(now));
  const run = progress.run;
  const active = hasEventInProgress(progress);
  const claimable = canClaimEventReward(progress);
  const tableElsewhere = Boolean(room && room.status !== "game_over" && room.matchId !== run?.matchId);
  const mastery = masteryFor(progress.stars);
  const split = width >= 810;
  const wins = winProgress(wallet, now);
  const busy = launching || !hydrated;
  const enter = async (id: string) => { if (await useEventsStore.getState().start(id)) router.push("/match"); };
  const resume = async () => { if (await useEventsStore.getState().continueStage()) router.push("/match"); };
  const detail = (id: string) => router.push(`/event/${id}` as never);
  const minutes = Math.max(1, Math.ceil(((Math.floor(now / 86_400_000) + 1) * 86_400_000 - now) / 60_000));
  return <AppScreen title="Events" eyebrow="THE ARENA SERIES" right={<StarPill stars={progress.stars} />}>
    <PassEntry place="events"/>
    <RoyalLink daily/>
    <SeasonLink tab="Weekly Cup"/>
    <View style={s.tabs}>{(["play", "collection"] as const).map(value => <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: tab === value }} onPress={() => setTab(value)}><ArenaPlate tone={tab === value ? "cyan" : "steel"} style={s.tab}><MaterialCommunityIcons name={value === "play" ? "flag-checkered" : "trophy-outline"} size={17} color={tab === value ? "#C5F6F2" : colors.ivoryMuted} /><Text style={[s.tabText, tab === value && s.tabTextActive]}>{value === "play" ? "Challenges" : "Trophy room"}</Text></ArenaPlate></Pressable>)}</View>
    {reward.celebration}
    <EventNotice text={error ?? notice} error={Boolean(error)} onClose={useEventsStore.getState().clearMessage} />
    {!hydrated && (hydrationError ? <EventButton label="Retry loading progress" secondary onPress={() => void useEventsStore.getState().retryRestore()} /> : <Text accessibilityLiveRegion="polite" style={s.body}>Restoring your journeys…</Text>)}
    {tab === "play" ? <>
      {run && (active || claimable) && <View style={[s.current, { overflow: "hidden" }]}>
        <LinearGradient pointerEvents="none" colors={["#2A6876", "#22596C", "#1B495E"]} style={StyleSheet.absoluteFill} />
        <EventRewardShimmer active={claimable} />
        <View style={s.sectionHead}><View style={s.grow}><Text style={s.kicker}>{claimable ? "REWARD EARNED" : run.status === "stage_complete" ? "NEXT STAGE UNLOCKED" : "YOUR JOURNEY"}</Text><Text style={s.currentTitle}>{run.event.name}</Text><Text style={s.body}>{claimable ? `Journey complete. Collect ${run.event.rewardStars} Club Stars.` : `Stage ${run.stageIndex + 1} of ${run.event.stages.length} · ${run.event.stages[run.stageIndex]?.name}`}</Text></View><EventMedal icon={claimable ? "star-four-points" : "flag-checkered"} size={47} /></View>
        <EventProgressBar value={claimable ? run.event.stages.length : run.stageIndex + (run.status === "stage_complete" ? 1 : 0)} total={run.event.stages.length} />
        <View style={s.currentActions}><View style={s.grow}><EventButton label={claimable ? `Collect ${run.event.rewardStars} Club Stars` : run.status === "playing" ? "Resume table" : run.status === "stage_complete" ? "Play next stage" : "Continue stage"} icon={claimable ? "star-four-points" : "play"} rewardAvailable={claimable} loading={launching} disabled={busy || (!claimable && tableElsewhere)} onPress={claimable ? reward.claim : () => run.status === "playing" ? void resume() : setup.ask(resume)} /></View>{active && <Pressable accessibilityRole="button" accessibilityLabel="End current event run" onPress={() => setEndOpen(true)} style={s.end}><Text style={s.endText}>End run</Text></Pressable>}</View>
        {run.status === "ready" && <Text style={s.small}>Stage progress is saved. This hand starts with a fresh deal.</Text>}
      </View>}
      {tableElsewhere && room && <View style={s.current}><Text style={s.currentTitle}>You have a table in progress</Text><Text style={s.body}>Finish or leave your table before starting a challenge.</Text><EventButton label="Return to table" secondary onPress={() => router.push(room.status === "lobby" ? "/lobby" : "/match")} /></View>}
      <View style={[s.featureRow, split && s.row]}>
        <View style={[s.daily, split && s.dailyWide, height < 470 && {padding:14,gap:6}]}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Image accessible={false} source={require("../../assets/arena-aurora-v7.png")} resizeMode="cover" style={[StyleSheet.absoluteFill,{width:"100%",height:"100%"}]} />
            <LinearGradient colors={["#041728FA","#092333CC","#10233D33"]} start={{x:0,y:0.7}} end={{x:1,y:0}} style={StyleSheet.absoluteFill} />
            <View style={s.heroCrestLine}/>
          </View>
          <EventRewardShimmer active={!dailyDone && !active && !claimable} />
          <View style={s.featureTop}><Text style={s.kicker}>TODAY’S CHALLENGE</Text><Text style={s.reset}>Resets in {Math.floor(minutes / 60)}h {minutes % 60}m</Text></View>
          <Text style={s.dailyTitle}>{daily.name}</Text><Text style={[s.body, { maxWidth: "80%", marginTop: 0 }]}>{daily.tagline}</Text>
          <View style={s.tags}><Tag text={`${daily.stages[0]!.players} seats`} /><Tag text={`${daily.stages[0]!.turnSeconds}s turns`} /><Tag text="+2 Club Stars" gold /></View>
          <View style={s.featureActions}><EventButton label={dailyDone ? "Completed today" : "Play daily challenge"} icon={dailyDone ? "check" : "play"} disabled={busy || dailyDone || active || claimable} loading={launching && run?.eventId === "daily"} onPress={() => setup.ask(()=>enter("daily"))} /><Pressable accessibilityRole="button" accessibilityLabel="Daily challenge details" onPress={() => detail("daily")} style={s.link}><Text style={s.linkText}><Phrase label={"How to win"}/></Text><MaterialCommunityIcons name="arrow-top-right" size={15} color={colors.gold} /></Pressable></View>
          <Text style={s.small}>One reward each UTC day. Free entry.</Text>
        </View>
        <LinearGradient colors={["#173F46","#0B2233","#091B2B"]} style={[s.bonus,split && {width:236}]}>
          <View style={{flexDirection:"row",gap:7,alignItems:"center"}}><MaterialCommunityIcons name="trophy" size={19} color={colors.gold}/><Text style={s.kicker}><Phrase label={"OFFLINE WINS"}/></Text></View>
          <BonusLine label="Today" wins={wins.dailyWins} targets={dailyTargets}/>
          <BonusLine label="This week" wins={wins.weeklyWins} targets={weeklyTargets}/>
          <Text style={s.small}>First place counts. Resets at midnight UTC and on Mondays.</Text>
        </LinearGradient>
      </View>
      <View style={{flexDirection:"row",alignItems:"center",gap:10,flexWrap:"wrap"}}>
        <MaterialCommunityIcons name="circle-multiple" size={18} color={colors.goldBright} />
        <Text style={s.kicker}>{wallet?.coins ?? 0} OFFLINE COINS</Text>
        <Text style={s.small}>By place · 40 / 25 / 15 / 10 / 5 · Last place earns 0 · Saved on this device</Text>
      </View>
      <View style={s.sectionHead}><View style={s.grow}><Text style={s.kicker}>THE LONG GAME</Text><Text style={s.sectionTitle}>Choose your journey</Text></View><Text style={[s.small, { maxWidth: 120 }]}>Clear circuits to unlock the next</Text></View>
      <View style={[s.grid, split && s.row]}>{eventCircuits.map((event, index) => {
        const record = progress.records[event.id]; const unlocked = isEventUnlocked(progress, event); const complete = record?.completedAt !== undefined;
        const prerequisite = eventCircuits.find(item => item.id === event.prerequisiteId);
        const tones = event.tone === "ruby" ? ["#5C595E", "#34576B"] as const : event.tone === "gold" ? ["#6A5940", "#3A5963"] as const : ["#2A6876", "#24556F"] as const;
        return <ClubEntrance key={event.id} style={[s.circuit, split && s.circuitWide]}><LinearGradient colors={tones} style={StyleSheet.absoluteFill} />
          <View pointerEvents="none" style={StyleSheet.absoluteFill}><Image accessible={false} source={index === 0 ? require("../../assets/arena-garden-v7.png") : index === 1 ? require("../../assets/arena-rooftop-v8.png") : require("../../assets/arena-palace-v8.png")} resizeMode="cover" style={s.circuitArt} />
            <LinearGradient colors={["#06192933","#061929EE","#061929"]} locations={[0,0.44,1]} style={StyleSheet.absoluteFill}/><View style={s.cardTopEdge} /><View style={s.cardCorner} /></View>
          <View style={s.cardTop}><EventMedal icon={event.icon as keyof typeof MaterialCommunityIcons.glyphMap} size={47} earned={unlocked} /><Text style={s.sequence}>0{index + 1}</Text>{complete && <View style={s.completed}><MaterialCommunityIcons name="check-decagram" size={21} color={colors.emerald} /></View>}</View>
          <Text style={s.circuitTitle}>{event.name}</Text><Text style={s.cardBody}>{event.tagline}</Text><View style={s.tags}><Tag text={`${event.stages.length} stages`} /><Tag text={complete ? "Cleared" : `+${event.rewardStars} stars`} gold /></View>
          <View style={s.cardProgress}><EventProgressBar value={record?.bestStage ?? 0} total={event.stages.length} /><Text style={s.small}>{unlocked ? `Best journey: ${record?.bestStage ?? 0}/${event.stages.length} stages` : `Unlock: clear ${prerequisite?.name ?? "the previous circuit"}`}</Text></View>
          <EventButton label={unlocked ? complete ? "Replay journey" : "Explore journey" : "View locked journey"} secondary icon={unlocked ? "arrow-right" : "lock-outline"} onPress={() => detail(event.id)} />
        </ClubEntrance>;
      })}</View><Text style={s.footnote}>Bot opponents · No entry fees · Progress and Club Stars saved for this player on this device</Text>
    </> : <>
      <ClubEntrance style={[s.collectionHero,{overflow:"hidden",padding:16,borderColor:"#B19666"}]}>
        <ClubArtwork scene="stars"/>
        <EventRewardShimmer active={progress.stars>0}/>
        <EventMedal icon="crown-outline" size={62}/>
        <View style={[s.grow,{gap:6}]}>
          <Text style={s.kicker}>YOUR CLUB TITLE</Text>
          <Text style={[s.collectionTitle,{marginTop:0,fontSize:23}]}>{mastery.title}</Text>
          <EventProgressBar value={progress.stars>=24?1:progress.stars-mastery.floor} total={progress.stars>=24?1:mastery.next-mastery.floor}/>
          <Text style={s.small}>{progress.stars>=24?"Highest title unlocked":(mastery.next-progress.stars)+" stars to "+mastery.nextTitle}</Text>
        </View>
        {width>=680 && <View style={{flexDirection:"row",gap:7,width:215}}>
          <Stat value={eventCircuits.filter(e=>progress.records[e.id]?.completedAt!==undefined).length} label="Circuits"/>
          <Stat value={progress.dailyClaims.length} label="Daily clears"/>
        </View>}
      </ClubEntrance>
      {width<680 && <View style={s.collectionStats}><Stat value={eventCircuits.filter(e=>progress.records[e.id]?.completedAt!==undefined).length} label="Circuits"/><Stat value={progress.dailyClaims.length} label="Daily clears"/></View>}
      <View style={s.sectionHead}><Text style={[s.kicker,s.grow]}>CIRCUIT MEDALS</Text><Text style={s.small}>Tap a medal for details</Text></View>
      <View style={[s.grid,width>=710 && s.row]}>
        {eventCircuits.map((event,index)=>{
          const record=progress.records[event.id];
          const earned=record?.completedAt!==undefined;
          const unlocked=isEventUnlocked(progress,event);
          const best=record?.bestStage??0;
          return <Pressable key={event.id} accessibilityRole="button" accessibilityLabel={"View "+event.name+" medal"} onPress={()=>detail(event.id)}
            style={({pressed})=>[s.circuit,width>=710 && s.circuitWide,{alignItems:"center",gap:7,borderColor:earned?"#FFCE77":"#477080",opacity:pressed?0.82:1}]}>
            <ClubArtwork scene={index===0?"garden":index===1?"city":"palace"} vertical/>
            <View style={{backgroundColor:"#071A2DC9",paddingHorizontal:10,paddingVertical:4,borderRadius:12}}>
              <Text style={s.kicker}>{earned?"EARNED":unlocked?"AVAILABLE":"LOCKED"}</Text>
            </View>
            <EventMedal icon={unlocked?event.icon as keyof typeof MaterialCommunityIcons.glyphMap:"lock-outline"} size={54} earned={earned}/>
            <Text style={s.medalTitle}>{event.name}</Text>
            <View style={{width:"100%",gap:7}}>
              <EventProgressBar value={earned?event.stages.length:best} total={event.stages.length}/>
              <Text style={[s.small,{textAlign:"center"}]}>{earned?"Earned "+new Date(record!.completedAt!).toLocaleDateString()+" · "+(record?.bestFirstOut??0)+" first out":unlocked?best+" / "+event.stages.length+" stages · +"+event.rewardStars+" stars":"Clear "+eventCircuits.find(e=>e.id===event.prerequisiteId)?.name}</Text>
            </View>
          </Pressable>;
        })}
      </View>
      <View style={s.rules}><Text style={s.sectionTitle}>How Club Stars work</Text><Text style={s.body}>Collect 2 stars for each daily challenge, once per UTC day. Each circuit awards its stars on your first clear. Replay circuits to improve your personal best.</Text><Text style={s.small}>Club Stars unlock titles here. They are separate from profile coins and stay on this device.</Text></View>
    </>}
    <EndEventDialog visible={endOpen} busy={launching} onCancel={() => setEndOpen(false)} onEnd={() => void useEventsStore.getState().abandon().then(ok => { if (ok) setEndOpen(false); })} />
    {setup.dialog}
  </AppScreen>;
}
function BonusLine({label,wins,targets}:{label:string; wins:number; targets:readonly (readonly [number,number])[]}) {
  const next = targets.find(([n]) => wins < n);
  return <View style={{gap:4}}>
    <View style={{flexDirection:"row",justifyContent:"space-between"}}>
      <Text style={{color:colors.ivory,fontWeight:"700",fontSize:12}}>{label} · {wins}</Text>
      <Text style={{color:colors.goldBright,fontSize:11}}>{next ? "+" + next[1] + " at " + next[0] + " wins" : "All earned"}</Text>
    </View>
    <EventProgressBar value={Math.min(wins,next?.[0] ?? 1)} total={next?.[0] ?? 1}/>
    <View style={{flexDirection:"row",justifyContent:"space-between"}}>{targets.map(([n,amount]) =>
      <Text key={n} style={{fontSize:10,color:wins>=n ? "#74FFCA":colors.ivoryMuted}}>{wins>=n ? "✓" : n+"W"} +{amount}</Text>)}</View>
  </View>;
}
function Tag({ text, gold = false }: { text: string; gold?: boolean }) { return <Text style={[s.tag, gold && s.tagGold]}>{text}</Text>; }
function Stat({ value, label }: { value: number; label: string }) { return <View style={s.stat}><Text style={s.statValue}>{value}</Text><Text style={s.small}>{label}</Text></View>; }
const s = StyleSheet.create({
  heroCrestLine: { position: "absolute", left: 20, right: 20, top: 1, height: 1, backgroundColor: "#EBD39D", opacity: 0.68 },
  circuitArt: {position:"absolute",top:0,width:"100%",height:"65%"},
  bonus:{borderRadius:20,padding:14,gap:9,borderColor:"#977446",borderWidth:1,justifyContent:"space-between"},
  cardTopEdge: { position: "absolute", left: 16, right: 16, top: 1, height: 1, backgroundColor: "#C0DDE1", opacity: 0.4 },
  cardCorner: { position: "absolute", right: 8, bottom: 8, width: 13, height: 13, borderRightWidth: 1, borderBottomWidth: 1, borderColor: "#C9B57C", opacity: 0.62 },
  grow: { flex: 1, minWidth: 0 }, row: { flexDirection: "row" }, intro: { flexDirection: "row", alignItems: "center", gap: 12 }, headline: { color: colors.ivory, fontSize: 29, fontWeight: "800", letterSpacing: -0.8 }, headlineCompact: { fontSize: 23 }, body: { color: colors.ivoryMuted, fontSize: 13, lineHeight: 20, marginTop: 5 }, small: { color: colors.ivoryMuted, fontSize: 10, lineHeight: 16 }, kicker: { color: colors.goldBright, fontSize: 9, fontWeight: "800", letterSpacing: 1.6 }, offline: { flexDirection: "row", gap: 5, alignItems: "center", borderRadius: 9, padding: 8, backgroundColor: "rgba(117,214,181,0.08)" }, offlineText: { color: colors.emerald, fontSize: 8, fontWeight: "700", letterSpacing: 0.6 },
  tabs: { flexDirection: "row", gap: 8, borderBottomWidth: 1, borderColor: colors.whiteLine, paddingBottom: 9 }, tab: { minHeight: 44, paddingHorizontal: 17, borderRadius: 12, flexDirection: "row", alignItems: "center", gap: 8 }, tabActive: { backgroundColor: "#347C83" }, tabText: { color: colors.ivoryMuted, fontSize: 12, fontWeight: "600" }, tabTextActive: { color: colors.goldBright },
  current: { padding: 20, borderRadius: 14, borderWidth: 1, borderColor: "#A78B56", backgroundColor: "#22596C", gap: 14 }, sectionHead: { flexDirection: "row", alignItems: "center", gap: 15 }, currentTitle: { color: colors.ivory, fontSize: 22, fontWeight: "800", marginTop: 6 }, currentActions: { flexDirection: "row", alignItems: "center", gap: 12 }, end: { minHeight: 44, paddingHorizontal: 13, justifyContent: "center" }, endText: { color: colors.ivoryMuted, fontSize: 11, fontWeight: "600" },
  featureRow: { gap: 16 }, daily: { borderRadius: 22, borderWidth: 1, borderColor: "#9ABCB0", overflow: "hidden", padding: 23, gap: 10 }, dailyWide: { flex: 2.3 }, dailyArt: { position: "absolute", right: -65, top: -40, width: "80%", height: "150%", opacity: 0.6 }, featureTop: { flexDirection: "row", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }, reset: { color: "#BFF8DD", backgroundColor:"#051F30DE",borderRadius:10,paddingHorizontal:8,paddingVertical:3,fontSize: 10 }, dailyTitle: { color: colors.ivory, fontSize: 30, fontWeight: "800", letterSpacing: -0.7 }, tags: { flexDirection: "row", gap: 6, flexWrap: "wrap" }, tag: { color: colors.ivoryMuted, fontSize: 10, fontWeight: "600", paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7, backgroundColor: "rgba(150,219,222,0.15)" }, tagGold: { color: colors.goldBright, backgroundColor: "rgba(255,220,156,0.16)" }, featureActions: { flexDirection: "row", alignItems: "center", gap: 15, marginTop: 5, flexWrap: "wrap" }, link: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }, linkText: { color: colors.gold, fontSize: 12, fontWeight: "600" }, mastery: { flex: 1, borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: "#4D625F", padding: 23, justifyContent: "center", gap: 16 }, masteryTitle: { color: colors.ivory, fontSize: 23, fontWeight: "800" }, sectionTitle: { color: colors.ivory, fontSize: 21, fontWeight: "800", marginTop: 5 },
  grid: { gap: 14 }, circuit: { borderRadius: 14, borderWidth: 1, borderColor: colors.whiteLine, padding: 14, gap: 12, overflow: "hidden" }, circuitWide: { flex: 1, minWidth: 0 }, cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, cardIcon: { width: 47, height: 47, borderRadius: 14, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(232,197,137,0.06)" }, sequence: { color: "rgba(255,226,169,0.5)", fontSize: 33, fontWeight: "800" }, completed: { position: "absolute", left: 35, top: -4 }, circuitTitle: { color: colors.ivory, fontSize: 23, fontWeight: "800", letterSpacing: -0.5 }, cardBody: { color: colors.ivoryMuted, fontSize: 12, lineHeight: 19 }, cardProgress: { gap: 7, marginVertical: 5 }, footnote: { color: colors.ivoryMuted, fontSize: 10, lineHeight: 17, textAlign: "center", marginVertical: 6 },
  collectionHero: { flexDirection: "row", alignItems: "center", gap: 18, borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: "#4D625F", padding: 24 }, collectionTitle: { color: colors.ivory, fontSize: 28, fontWeight: "800", marginTop: 8 }, collectionStats: { flexDirection: "row", gap: 12 }, stat: { flex: 1, backgroundColor: "#092535D9", borderRadius: 17, borderWidth: 1, borderColor: colors.whiteLine, padding: 11, gap: 4 }, statValue: { color: colors.goldBright, fontSize: 28, fontWeight: "800" }, medalRow: { minHeight: 93, padding: 17, borderRadius: 18, borderWidth: 1, borderColor: colors.whiteLine, backgroundColor: colors.panel, flexDirection: "row", alignItems: "center", gap: 15 }, medal: { width: 53, height: 59, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "#2B6A78", borderWidth: 1, borderColor: colors.whiteLine }, medalEarned: { backgroundColor: "#806846", borderColor: colors.gold }, medalTitle: { color: colors.ivory, fontSize: 17, fontWeight: "700", marginBottom: 3 }, rules: { borderRadius: 19, padding: 21, gap: 8, borderWidth: 1, borderColor: colors.whiteLine, backgroundColor: colors.panel }
});
