import {PassEntry} from "@/components/PassEntry";
import {useJourney} from "@/hooks/useJourney";
import {journeyLevels} from "@getaway-cards/shared";
import {useEquipped} from "@/store/club";
import {Phrase} from "@/store/language";
import {SeasonLink} from "@/components/SeasonLink";
import { ClubArtwork } from "@/components/ui/ClubArtwork";
import { EventProgressBar } from "@/components/events/EventUi";
import { winProgress } from "@/game/offlineRewards";
import { useCoinNotice } from "@/components/ui/CoinNotice";
import { useOfflineWallet } from "@/store/offlineWallet";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { AppScreen } from "@/components/ui/AppScreen";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { useGoogleSignIn } from "@/hooks/useGoogleSignIn";
import { useNativeAuthStore } from "@/store/authStore";
import { useNativeGameStore } from "@/store/gameStore";
import { colors, glassPanel, type } from "@/theme/tokens";

export function ProfileScreen() {
  const {path}=useJourney();
  const frame=useEquipped("frame");
  const wallet = useOfflineWallet();
  const coinsNotice = useCoinNotice();
  const router = useRouter();
  const google = useGoogleSignIn();
  const { profile, guest, status, dailyReward, loading, refreshReward, claimReward, logout } = useNativeAuthStore();
  const activeTable = useNativeGameStore((state) => state.roomState);
  useEffect(() => { void refreshReward(); }, [refreshReward]);
  const name = profile?.displayName ?? guest?.displayName ?? "Player";
  const stats = profile?.stats ?? guest?.stats;
  const coins = (profile?.coins ?? guest?.coins ?? 0) + (wallet?.coins ?? 0);
  const level=path?.level??Math.min(10,profile?.level??1);
  const currentXP=Math.max(0,(profile?.xp??0)-(level-1)**2*140);
  const needed=(2*level-1)*140;
  const wins=winProgress(wallet,Date.now());
  const escapeRate = stats?.gamesPlayed ? Math.round((stats.wins / stats.gamesPlayed) * 100) : 0;
  const canReturnToMatch = Boolean(activeTable && activeTable.status !== "game_over");
  return <AppScreen title="Player Profile" eyebrow={status === "registered" ? "CLOUD CAREER" : "GUEST CAREER"} right={<Pressable onPress={() => router.push("/settings")} style={styles.settings}><MaterialCommunityIcons name="cog-outline" size={23} color={colors.ivory} /></Pressable>}>
    <PassEntry place="profile"/>
    <SeasonLink tab="Career"/>
    {canReturnToMatch && <Pressable accessibilityLabel="Return to active match" onPress={() => router.replace("/match")} style={styles.returnMatch}><View style={styles.returnIcon}><MaterialCommunityIcons name="cards-playing-spade-multiple" size={24} color={colors.ink} /></View><View style={styles.grow}><Text style={styles.returnLabel}>MATCH IN PROGRESS</Text><Text style={styles.returnTitle}>Return to table · {activeTable?.roomCode}</Text></View><MaterialCommunityIcons name="arrow-right" size={22} color={colors.emeraldSoft} /></Pressable>}
    <Pressable onPress={() => router.push("/edit-profile" as never)} style={[styles.identity, glassPanel,{overflow:"hidden",borderColor:"#BE9962"}]}><ClubArtwork scene="palace"/><View style={frame?{borderRadius:55,padding:4,backgroundColor:"#7a3724",borderWidth:2,borderColor:frame.color}:undefined}><PlayerAvatar name={name} url={profile?.photoUrl} avatarId={profile?.selectedAvatarId ?? guest?.avatarId} size={78} online />{frame&&<MaterialCommunityIcons name="crown" color={frame.color} size={29} style={{position:"absolute",top:-15,alignSelf:"center"}}/>}</View><View style={styles.grow}><Text style={styles.rank}>{journeyLevels[level-1]??"Rookie"} · LEVEL {profile?.level ?? 1}</Text><Text style={styles.name}>{name}</Text><Text style={styles.handle}>{profile ? `@${profile.username}` : "Progress saved on this device"}</Text>
      <View style={{gap:5,marginTop:9,maxWidth:280}}>
        {profile ? <><EventProgressBar value={Math.min(needed,currentXP)} total={needed}/><Text style={styles.handle}>{level===10?"♛ Prestige "+(path?.prestige??1):currentXP+" / "+needed+" XP · Level "+(level+1)}</Text></> :
        <Text style={{color:colors.goldBright,fontWeight:"700",fontSize:11}}>+{wallet?.coins??0} offline coins</Text>}
      </View></View><View style={styles.coins}><MaterialCommunityIcons name="circle-multiple" size={21} color={colors.goldBright} /><Text style={styles.coinText}>{coins}</Text></View><MaterialCommunityIcons name="chevron-right" size={22} color={colors.ivoryMuted} /></Pressable>
    <Pressable accessibilityRole="button" onPress={()=>router.push("/rankings" as never)} style={{backgroundColor:"#202f47",padding:15,borderRadius:16,borderWidth:1,borderColor:"#937c52",flexDirection:"row",alignItems:"center",gap:12}}>
      <MaterialCommunityIcons name="shield-star" size={26} color={colors.gold}/>
      <View style={styles.grow}><Text style={styles.rank}><Phrase label={"COMPETITIVE RANKINGS"}/></Text><Text style={{fontSize:13,color:colors.ivory,fontWeight:"700",marginTop:3}}>Career tiers · Weekly and country standings</Text></View>
      <MaterialCommunityIcons name="chevron-right" size={18} color={colors.gold}/>
    </Pressable>
    <Pressable accessibilityRole="button" onPress={()=>router.push("/(tabs)/events")} style={{backgroundColor:"#10383E",paddingHorizontal:15,paddingVertical:12,borderRadius:15,flexDirection:"row",alignItems:"center",gap:10,borderColor:"#346062",borderWidth:1}}>
      <MaterialCommunityIcons name="trophy" size={24} color={colors.gold}/>
      <View style={styles.grow}><Text style={styles.rank}><Phrase label={"OFFLINE WINS"}/></Text><Text style={{fontSize:13,color:colors.ivory,fontWeight:"700",marginTop:3}}>Today {wins.dailyWins}   ·   This week {wins.weeklyWins}</Text></View>
      <Text style={styles.rank}><Phrase label={"BONUSES"}/></Text><MaterialCommunityIcons name="chevron-right" size={17} color={colors.gold}/>
    </Pressable>
    <View style={styles.stats}><Stat icon="cards-outline" label="Games" value={stats?.gamesPlayed ?? 0} /><Stat icon="trophy-outline" label="Wins" value={stats?.wins ?? 0} /><Stat icon="run-fast" label="Escape rate" value={escapeRate} suffix="%" /><Stat icon="emoticon-sad-outline" label="Bhabhi" value={stats?.bhabhiCount ?? 0} /></View>
    {profile?.teamName && <View style={[styles.team, glassPanel]}><MaterialCommunityIcons name="shield-account-outline" size={25} color={colors.emerald} /><View style={styles.grow}><Text style={styles.rank}>TEAM</Text><Text style={styles.teamName}>{profile.teamName}</Text></View></View>}
    {profile&&<Pressable onPress={()=>router.push({pathname:"/clubhouse",params:{tab:"Career"}} as never)} style={{backgroundColor:"#113545",borderColor:"#9b895d",borderWidth:1,padding:14,borderRadius:18,gap:8}}>
     <Text style={styles.rank}>MY SHOWCASE   ·   EDIT  ›</Text>
     <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
      {path?.showcase.map(id=><Text key={id} style={{color:"#ffdb86",fontWeight:"900"}}>★ {profile.achievements.find(a=>a.id===id)?.name}</Text>)}
      {!path?.showcase.length&&<Text style={styles.handle}>Choose three favourite achievements</Text>}
      {!!path?.prestige&&<Text style={styles.rank}>♛ Prestige {path.prestige}</Text>}
      {path?.crests.map(c=><Text key={c} style={{color:["#ffe29e","#8fffe6","#e8c4ff"][Number(c.slice(-2))%3],fontWeight:"900"}}>◆ {c}</Text>)}
     </View></Pressable>}
    <View style={[styles.reward, glassPanel,{overflow:"hidden"}]}><ClubArtwork scene="oasis"/><View style={styles.rewardIcon}><MaterialCommunityIcons name="gift-outline" size={31} color={colors.goldBright} /></View><View style={styles.grow}><Text style={styles.rank}><Phrase label={"DAILY REWARD"}/></Text><Text style={styles.rewardTitle}>{dailyReward?.canClaim ? "Your reward is ready" : `Streak ${dailyReward?.streak ?? 0}`}</Text><Text style={styles.handle}>{dailyReward?.canClaim ? `${dailyReward.rewardAmount} coins waiting` : "Come back tomorrow to continue"}</Text></View><Pressable disabled={!dailyReward?.canClaim || loading} onPress={() => void claimReward().then(coinsNotice.show)} style={[styles.claim, !dailyReward?.canClaim && styles.disabled]}><Text style={styles.claimText}>{dailyReward?.canClaim ? "CLAIM" : "CLAIMED"}</Text></Pressable></View>
    {dailyReward && <View style={[styles.calendar, glassPanel]}><View style={styles.calendarHead}><View><Text style={styles.rank}>SEVEN-DAY STREAK</Text><Text style={styles.rewardTitle}>Day 7 · Legendary chest</Text></View><Text style={styles.streak}>{dailyReward.streak} DAY STREAK</Text></View><View style={styles.calendarDays}>{dailyReward.calendar.map((day) => <View key={day.day} style={[styles.calendarDay, day.state === "available" && styles.calendarAvailable, day.state === "claimed" && styles.calendarClaimed]}><Text style={styles.dayLabel}>DAY {day.day}</Text><MaterialCommunityIcons name={day.state === "claimed" ? "check-circle" : day.day === 7 ? "crown" : "treasure-chest"} size={20} color={day.state === "locked" ? colors.ivoryMuted : day.state === "claimed" ? colors.emerald : colors.goldBright} /><Text style={styles.dayAmount}>{day.amount}</Text></View>)}</View></View>}
    {profile && <View style={[styles.panel, glassPanel]}><Text style={styles.sectionTitle}><Phrase label={"Achievements"}/></Text>{profile.achievements.slice(0, 4).map((item) => <View key={item.id} style={styles.achievement}><MaterialCommunityIcons name={item.unlockedAt ? "medal" : "lock-outline"} size={22} color={item.unlockedAt ? colors.gold : colors.ivoryMuted} /><View style={styles.grow}><Text style={styles.achievementName}>{item.name}</Text><Text style={styles.handle}>{item.description}</Text></View><Text style={styles.progressText}>{Math.min(item.progress, item.requirement)}/{item.requirement}</Text></View>)}</View>}
    <View style={[styles.panel, glassPanel]}><Text style={styles.sectionTitle}><Phrase label={"Match history"}/></Text>{profile?.recentMatches.length ? profile.recentMatches.slice(0, 5).map((match) => <View key={match.id} style={styles.history}><Text style={styles.historyResult}>{match.result.toUpperCase()}</Text><View style={styles.grow}><Text style={styles.achievementName}>{match.gameMode}</Text><Text style={styles.handle}>{match.playerCount} players · position #{match.finalPosition}</Text></View><Text style={styles.handle}>{new Date(match.completedAt).toLocaleDateString()}</Text></View>) : <Text style={styles.empty}>Completed matches will appear here.</Text>}</View>
    {status === "guest" && google.configured && <View style={[styles.panel, glassPanel]}>
      <Text style={styles.sectionTitle}>Make this progress yours</Text>
      <Text style={styles.handle}>Connect Google to keep your profile across devices. Offline match coins stay on this device.</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Continue with Google" disabled={google.busy || loading} onPress={() => void google.signIn()} style={({ pressed }) => [styles.googleSignIn, (google.busy || loading) && styles.disabled, pressed && { opacity: 0.8 }]}>
        {google.busy ? <ActivityIndicator color={colors.ivory} size="small" /> : <MaterialCommunityIcons name="google" size={19} color={colors.ivory} />}
        <Text style={styles.googleLabel}>{google.busy ? "Connecting your account…" : "Continue with Google"}</Text>
      </Pressable>
      {google.error && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{google.error}</Text>}
    </View>}
    <Pressable disabled={google.busy || loading} onPress={() => void logout().then(() => router.replace("/auth"))} style={styles.logout}><Text style={styles.logoutText}>{profile ? "Sign out" : "Reset guest profile"}</Text></Pressable>
    {coinsNotice.notice}
  </AppScreen>;
}
function Stat({ icon, label, value, suffix = "" }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; value: number; suffix?: string }) { return <View style={[styles.stat, glassPanel,{backgroundColor:"#102F40",flexDirection:"row",alignItems:"center",gap:7,flexWrap:"wrap"}]}><MaterialCommunityIcons name={icon} size={21} color={colors.emerald} /><Text style={styles.statValue}>{value}{suffix}</Text><Text style={styles.handle}>{label}</Text></View>; }
const styles = StyleSheet.create({
  googleSignIn: { minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: "#83B6BC", backgroundColor: "#2E697C", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 6 },
  googleLabel: { color: colors.ivory, fontSize: 13, fontWeight: "700" },
  returnMatch: { minHeight: 66, borderRadius: 20, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#2B6273", borderWidth: 1, borderColor: colors.emerald },
  returnIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: colors.emerald, alignItems: "center", justifyContent: "center" },
  returnLabel: { color: colors.goldBright, fontSize: 10, fontWeight: "700", letterSpacing: 1.2 },
  returnTitle: { color: colors.ivory, fontSize: 15, fontWeight: "700", marginTop: 2 },
  settings: { width: 46, height: 46, borderRadius: 23, backgroundColor: "#34778A", alignItems: "center", justifyContent: "center" }, identity: { borderRadius: 22, padding: 20, flexDirection: "row", alignItems: "center", gap: 14 }, grow: { flex: 1 }, rank: { ...type.label, color: colors.gold, fontSize: 10 }, name: { color: colors.ivory, fontSize: 25, fontWeight: "700", marginTop: 3 }, handle: { color: colors.ivoryMuted, fontSize: 10, marginTop: 3 }, coins: { height: 43, borderRadius: 22, paddingHorizontal: 14, backgroundColor: "rgba(246,204,131,0.2)", borderWidth: 1, borderColor: colors.line, flexDirection: "row", alignItems: "center", gap: 7 }, coinText: { color: colors.goldBright, fontWeight: "700" }, stats: { flexDirection: "row", flexWrap: "wrap", gap: 9 }, stat: { minWidth: 120, flex: 1, borderRadius: 17, padding: 14 }, statValue: { color: colors.ivory, fontSize: 22, fontWeight: "700", marginTop: 5 }, team: { minHeight: 70, borderRadius: 20, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", gap: 12 }, teamName: { color: colors.ivory, fontSize: 17, fontWeight: "700", marginTop: 3 }, reward: { borderRadius: 22, padding: 18, flexDirection: "row", alignItems: "center", gap: 12 }, rewardIcon: { width: 57, height: 57, borderRadius: 17, backgroundColor: "rgba(246,204,131,0.19)", alignItems: "center", justifyContent: "center" }, rewardTitle: { color: colors.ivory, fontSize: 16, fontWeight: "700", marginTop: 3 }, claim: { height: 42, borderRadius: 21, paddingHorizontal: 15, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" }, claimText: { color: colors.ink, fontSize: 10, fontWeight: "700" }, disabled: { opacity: 0.45 }, calendar: { borderRadius: 20, padding: 17, gap: 13 }, calendarHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, streak: { color: colors.emeraldSoft, fontSize: 10, fontWeight: "700" }, calendarDays: { flexDirection: "row", gap: 6 }, calendarDay: { flex: 1, minHeight: 72, borderRadius: 13, borderWidth: 1, borderColor: colors.whiteLine, backgroundColor: "#153747", alignItems: "center", justifyContent: "center", gap: 4 }, calendarAvailable: { borderColor: colors.gold, backgroundColor: "#665D49" }, calendarClaimed: { borderColor: "#74BCB1", backgroundColor: "#2A6574" }, dayLabel: { color: colors.ivoryMuted, fontSize: 9, fontWeight: "700" }, dayAmount: { color: colors.ivory, fontSize: 10, fontWeight: "700" }, panel: { borderRadius: 20, padding: 18, gap: 9 }, sectionTitle: { color: colors.ivory, fontSize: 19, fontWeight: "700" }, achievement: { minHeight: 58, borderRadius: 15, backgroundColor: "rgba(80,154,166,0.24)", flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 13 }, achievementName: { color: colors.ivory, fontSize: 12, fontWeight: "800" }, progressText: { color: colors.emerald, fontSize: 10, fontWeight: "700" }, history: { minHeight: 56, borderRadius: 14, backgroundColor: "rgba(80,154,166,0.24)", paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 12 }, historyResult: { color: colors.gold, fontSize: 10, fontWeight: "700", width: 54 }, empty: { color: colors.ivoryMuted, textAlign: "center", padding: 20 }, logout: { height: 52, alignItems: "center", justifyContent: "center" }, logoutText: { color: colors.danger, fontWeight: "800" }
});
