import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { DailyRewardStatus, PlayerAchievement } from "@getaway-cards/shared";
import { LinearGradient } from "expo-linear-gradient";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { ClubEntrance } from "@/components/ui/ClubMotion";

function TileArt({kind}:{kind:"private"|"practice"|"reward"}) {
  const image = kind==="private" ? require("../../../assets/arena-palace-v8.png") :
    kind==="practice" ? require("../../../assets/arena-garden-v7.png") : require("../../../assets/arena-terrace-v9.png");
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image accessible={false} source={image} resizeMethod="resize" resizeMode="cover" fadeDuration={0}
      style={[StyleSheet.absoluteFill,{width:"100%",height:"100%",opacity:0.78}]} />
    <LinearGradient colors={kind==="reward" ? ["#36200DF5","#492811D9","#3B1F0C44"] :
      kind==="private" ? ["#0B2039FC","#102540DD","#13255044"] : ["#052B27FC","#09302CE0","#09302C44"]}
      locations={[0,0.58,1]} start={{x:0,y:1}} end={{x:1,y:0}} style={StyleSheet.absoluteFill}/>
  </View>;
}
interface HomeSecondaryGridProps {
  compact: boolean; portrait?: boolean; reward?: DailyRewardStatus; rewardLoading: boolean;
  achievement?: PlayerAchievement; registered: boolean; onPrivate: () => void; onClaimReward: () => void;
  onChallenges: () => void; onEvents: () => void; onPractice: () => void;
}
export function HomeSecondaryGrid(props: HomeSecondaryGridProps) {
  const { width, height } = useWindowDimensions();
  const narrow = width < 760 && !props.portrait;
  const short = width > height && height < 430;
  return <ClubEntrance style={[styles.row, props.portrait && styles.portrait]}>
    <Tile compact={props.compact} narrow={narrow} short={short} kind="private" icon="account-multiple-outline" eyebrow="YOUR PEOPLE" title="Private table" subtitle="Create or join a room" onPress={props.onPrivate} />
    <Tile compact={props.compact} narrow={narrow} short={short} kind="practice" icon="cards-playing-outline" eyebrow="YOUR PACE" title="Practice" subtitle="Bots, at your level" onPress={props.onPractice} />
    <Pressable accessibilityRole="button" accessibilityLabel={props.reward?.canClaim ? "Claim daily reward" : "View your progress"} disabled={props.rewardLoading} onPress={props.reward?.canClaim ? props.onClaimReward : props.onChallenges} style={({ pressed }) => [styles.tile, props.compact && styles.tileCompact, narrow && styles.tileNarrow, short && styles.tileShort, pressed && styles.pressed]}>
      <TileArt kind="reward" /><View pointerEvents="none" style={styles.highlight} />
      <View style={[styles.iconFrame, styles.rewardFrame, narrow && styles.iconNarrow]}>{props.rewardLoading ? <ActivityIndicator color="#E8C589" /> : <MaterialCommunityIcons name={props.reward?.canClaim ? "gift-outline" : "medal-outline"} size={narrow ? 23 : 28} color="#F1D7A4" />}</View>
      <View style={styles.copy}>{!short && !narrow && <Text style={styles.eyebrow}>A LITTLE EXTRA</Text>}<Text numberOfLines={1} style={[styles.title, props.compact && styles.titleCompact]}>{props.reward?.canClaim ? `Claim ${props.reward.rewardAmount}` : "Your progress"}</Text><Text numberOfLines={1} style={styles.subtitle}>{props.reward?.canClaim ? "Your daily coins are ready" : props.achievement?.name ?? "Achievements & rewards"}</Text></View>
      {!narrow && <MaterialCommunityIcons name="chevron-right" size={18} color="#C6AA76" />}
    </Pressable>
  </ClubEntrance>;
}
function Tile({ compact, narrow, short, kind, icon, eyebrow, title, subtitle, onPress }: { compact: boolean; narrow: boolean; short: boolean; kind: "private" | "practice"; icon: keyof typeof MaterialCommunityIcons.glyphMap; eyebrow: string; title: string; subtitle: string; onPress: () => void }) {
  const privateRoom = kind === "private";
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [styles.tile, compact && styles.tileCompact, narrow && styles.tileNarrow, short && styles.tileShort, pressed && styles.pressed]}>
    <TileArt kind={kind} /><View pointerEvents="none" style={styles.highlight} />
    <View style={[styles.iconFrame, privateRoom ? styles.privateFrame : styles.practiceFrame, narrow && styles.iconNarrow]}><MaterialCommunityIcons name={icon} size={narrow ? 23 : 28} color={privateRoom ? "#B8D6F0" : "#9DE8D6"} />{!narrow && <View style={styles.iconSpark} />}</View>
    <View style={styles.copy}>{!short && !narrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}<Text numberOfLines={1} style={[styles.title, compact && styles.titleCompact]}>{title}</Text><Text numberOfLines={1} style={styles.subtitle}>{subtitle}</Text></View>
    {!narrow && <MaterialCommunityIcons name="chevron-right" size={18} color={privateRoom ? "#91ADC7" : "#7AACA8"} />}
  </Pressable>;
}
export function HomeQuickActions({ onEvents, onSocial, onLeaderboard }: { portrait?: boolean; onPractice: () => void; onEvents: () => void; onSocial: () => void; onLeaderboard: () => void }) {
  return <View style={styles.quickRow}><Quick icon="trophy-outline" label="Explore events" onPress={onEvents} /><Quick icon="account-group-outline" label="Find your friends" onPress={onSocial} /><Quick icon="chart-bar" label="Ranks & results" onPress={onLeaderboard} /></View>;
}
function Quick({ icon, label, onPress }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.quick, pressed && styles.pressed]}><MaterialCommunityIcons name={icon} size={18} color="#A8C1D3" /><Text style={styles.quickText}>{label}</Text><MaterialCommunityIcons name="arrow-top-right" size={15} color="#7595AF" /></Pressable>;
}
const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 14 }, portrait: { flexDirection: "column" },
  tile: { flex: 1, minWidth: 0, minHeight: 116, borderRadius: 12, borderWidth: 1, borderColor: "rgba(224,198,132,0.48)", padding: 19, flexDirection: "row", alignItems: "center", gap: 14, overflow: "hidden" }, tileCompact: { minHeight: 94, borderRadius: 11, padding: 14, gap: 11 }, tileNarrow: { minHeight: 112, flexDirection: "column", alignItems: "flex-start", justifyContent: "center", gap: 8, padding: 13 }, tileShort: { minHeight: 84, padding: 12, gap: 9 },
  highlight: { position: "absolute", top: 0, left: 18, right: 18, height: 1, backgroundColor: "rgba(255,248,219,0.5)" },
  iconFrame: { width: 50, height: 56, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center", transform: [{ rotate: "-5deg" }] }, iconNarrow: { width: 34, height: 34, borderRadius: 10 }, privateFrame: { backgroundColor: "rgba(133,184,224,0.1)", borderColor: "rgba(133,184,224,0.28)" }, practiceFrame: { backgroundColor: "rgba(117,214,181,0.07)", borderColor: "rgba(117,214,181,0.24)" }, rewardFrame: { backgroundColor: "rgba(232,197,137,0.08)", borderColor: "rgba(232,197,137,0.28)" }, iconSpark: { position: "absolute", right: -3, top: -3, width: 7, height: 7, borderRadius: 4, backgroundColor: "#E8C589", borderWidth: 1, borderColor: "#3B3628" },
  copy: { flex: 1, minWidth: 0, justifyContent: "center" }, eyebrow: { color: "#D3E7E8", fontSize: 9, fontWeight: "700", letterSpacing: 1.5, marginBottom: 5 }, title: { color: "#FFF9E9", fontSize: 19, fontWeight: "800", letterSpacing: -0.3 }, titleCompact: { fontSize: 16 }, subtitle: { color: "#D7EBEE", fontSize: 11, marginTop: 5, lineHeight: 15 },
  quickRow: { flexDirection: "row", justifyContent: "space-between", gap: 16, paddingTop: 6 }, quick: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 }, quickText: { color: "#A8C1D3", fontSize: 12, fontWeight: "600" }, pressed: { opacity: 0.78, transform: [{ scale: 0.965 }] }
});
