import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AppScreen } from "@/components/ui/AppScreen";
import { tournamentById } from "@/data/events";
import { useNativeGameStore } from "@/store/gameStore";
import { colors, glassPanel, type } from "@/theme/tokens";

export function TournamentDetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const event = tournamentById(id);
  const startTournament = useNativeGameStore((state) => state.startTournament);
  if (!event) return <AppScreen title="Tournament unavailable" back><Text style={styles.muted}>This event is no longer listed.</Text></AppScreen>;
  const join = async () => {
    const ok = await startTournament("GB", event.difficulty, {
      eventId: event.id,
      eventName: event.name,
      reward: event.reward,
      turnSeconds: event.mode === "Turbo" ? 10 : 20
    });
    if (ok) router.push("/match");
  };
  return <AppScreen title={event.name} eyebrow="TOURNAMENT DETAILS" back>
    <View style={[styles.hero, glassPanel]}><View style={styles.icon}><MaterialCommunityIcons name={event.icon} size={38} color={colors.goldBright} /></View><View style={styles.grow}><Text style={styles.live}>{event.starts.toUpperCase()}</Text><Text style={styles.description}>{event.description}</Text></View><View style={styles.reward}><Text style={styles.rewardLabel}>TOP REWARD</Text><Text style={styles.rewardValue}>{event.reward}</Text></View></View>
    <View style={styles.metrics}><Metric label="PLAYERS" value={event.players} /><Metric label="MODE" value={event.mode} /><Metric label="ENTRY" value="OPEN" /></View>
    <View style={[styles.panel, glassPanel]}><Text style={styles.heading}>Entry requirements</Text>{event.requirements.map((requirement) => <View key={requirement} style={styles.requirement}><MaterialCommunityIcons name="check-decagram-outline" size={18} color={colors.emerald} /><Text style={styles.requirementText}>{requirement}</Text></View>)}</View>
    <View style={[styles.panel, glassPanel]}><Text style={styles.heading}>Tournament path</Text><View style={styles.bracket}>{event.schedule.map((stage, index) => <View key={stage.stage} style={styles.stage}><View style={[styles.stageDot, stage.status === "live" && styles.stageLive]}><Text style={styles.stageNo}>{index + 1}</Text></View><View style={styles.grow}><Text style={styles.stageName}>{stage.stage}</Text><Text style={styles.muted}>{stage.time}</Text></View><Text style={[styles.stageStatus, stage.status === "live" && styles.liveText]}>{stage.status.toUpperCase()}</Text></View>)}</View></View>
    <View style={[styles.panel, glassPanel]}><View style={styles.progressHead}><Text style={styles.heading}>Player list</Text><Text style={styles.live}>{event.registered}/{event.capacity}</Text></View><View style={styles.progress}><View style={[styles.progressFill, { width: `${Math.round(event.registered / event.capacity * 100)}%` }]} /></View><Text style={styles.muted}>Seats are reserved on the server when you join. Opponent hands always remain private.</Text></View>
    <Pressable onPress={() => void join()} style={styles.join}><MaterialCommunityIcons name="trophy-variant-outline" size={23} color={colors.ink} /><Text style={styles.joinText}>JOIN TOURNAMENT</Text></Pressable>
  </AppScreen>;
}

function Metric({ label, value }: { label: string; value: string }) { return <View style={[styles.metric, glassPanel]}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>; }
const styles = StyleSheet.create({
  hero: { borderRadius: 22, padding: 19, flexDirection: "row", alignItems: "center", gap: 14 }, icon: { width: 68, height: 68, borderRadius: 20, backgroundColor: "rgba(232,196,90,0.13)", alignItems: "center", justifyContent: "center" }, grow: { flex: 1 }, live: { ...type.label, color: colors.emerald, fontSize: 9 }, description: { color: colors.ivory, fontSize: 12, lineHeight: 18, marginTop: 6 }, reward: { alignItems: "flex-end" }, rewardLabel: { ...type.label, color: colors.gold, fontSize: 7 }, rewardValue: { color: colors.goldBright, fontWeight: "900", marginTop: 4 }, metrics: { flexDirection: "row", gap: 9 }, metric: { flex: 1, borderRadius: 17, padding: 14 }, metricLabel: { ...type.label, color: colors.ivoryMuted, fontSize: 7 }, metricValue: { color: colors.ivory, fontSize: 16, fontWeight: "900", marginTop: 4 }, panel: { borderRadius: 20, padding: 18, gap: 10 }, heading: { color: colors.ivory, fontSize: 18, fontWeight: "900" }, requirement: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 9 }, requirementText: { color: colors.ivoryMuted, fontSize: 11, fontWeight: "700" }, bracket: { gap: 7 }, stage: { minHeight: 58, borderRadius: 15, backgroundColor: "rgba(255,255,255,0.045)", paddingHorizontal: 11, flexDirection: "row", alignItems: "center", gap: 11 }, stageDot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: colors.whiteLine, alignItems: "center", justifyContent: "center" }, stageLive: { borderColor: colors.emerald, backgroundColor: "rgba(56,226,159,0.14)" }, stageNo: { color: colors.ivory, fontWeight: "900" }, stageName: { color: colors.ivory, fontSize: 12, fontWeight: "900" }, muted: { color: colors.ivoryMuted, fontSize: 9, marginTop: 2 }, stageStatus: { color: colors.ivoryMuted, fontSize: 8, fontWeight: "900" }, liveText: { color: colors.emerald }, progressHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, progress: { height: 7, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.09)", overflow: "hidden" }, progressFill: { height: "100%", backgroundColor: colors.emerald }, join: { height: 60, borderRadius: 20, backgroundColor: colors.gold, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 }, joinText: { color: colors.ink, fontSize: 13, fontWeight: "900", letterSpacing: 1 }
});
