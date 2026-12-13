import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, Text, View } from "react-native";

import type { EventStage, NativeEvent } from "@/data/events";
import { EventMedal } from "@/components/events/EventUi";
import { ArenaPlate } from "@/components/game/ArenaControl";
import { colors } from "@/theme/tokens";

interface EventJourneyProps {
  event: NativeEvent;
  stageIndex: number;
  completedStages: number;
  status?: "ready" | "playing" | "stage_complete" | "won" | "lost" | "abandoned";
  compact?: boolean;
}

type StageState = "complete" | "current" | "upcoming" | "failed";
const tones = {
  emerald: { accent: "#9DE5C8", surface: "#2B6A76", line: "#80C2B9", glow: "rgba(117,214,181,0.09)" },
  ruby: { accent: "#F1BBC7", surface: "#665264", line: "#BF909F", glow: "rgba(226,148,167,0.08)" },
  gold: { accent: "#F3D79F", surface: "#75694D", line: "#B9A474", glow: "rgba(232,197,137,0.08)" }
} as const;

/** A read-only ladder reflecting the circuit's saved stage progress. */
export function EventJourney({ event, stageIndex, completedStages, status = "ready", compact = false }: EventJourneyProps) {
  const tone = tones[event.tone];
  const completed = Math.min(event.stages.length, Math.max(0, completedStages));
  const currentIndex = Math.min(Math.max(0, stageIndex), Math.max(0, event.stages.length - 1));
  const cleared = status === "won"
    ? event.stages.length
    : Math.max(completed, status === "stage_complete" ? currentIndex + 1 : 0);

  const stateFor = (index: number): StageState => {
    if (index < cleared || (status === "stage_complete" && index <= currentIndex)) return "complete";
    if (index === currentIndex) return status === "lost" || status === "abandoned" ? "failed" : "current";
    return "upcoming";
  };

  return <View style={[styles.root, compact && styles.rootCompact]}>
    <View style={styles.heading}>
      <View style={styles.headingCopy}>
        <Text style={styles.eyebrow}>YOUR CIRCUIT</Text>
        <Text style={[styles.headingTitle, compact && styles.headingTitleCompact]}>The road to the final</Text>
      </View>
      <View accessibilityLabel={`${cleared} of ${event.stages.length} stages completed`} style={styles.progressBadge}>
        <MaterialCommunityIcons name="flag-checkered" size={15} color={colors.gold} />
        <Text style={styles.progressText}>{cleared}/{event.stages.length}</Text>
      </View>
    </View>

    <View style={styles.stages}>
      {event.stages.map((stage: EventStage, index: number) => {
        const state = stateFor(index);
        const complete = state === "complete";
        const current = state === "current";
        const failed = state === "failed";
        const final = index === event.stages.length - 1;
        const label = complete ? "Completed" : failed ? (status === "abandoned" ? "Stopped" : "Failed") : current ? (status === "playing" ? "In play" : "Current stage") : "Up next";
        const accent = failed ? colors.danger : complete ? colors.emerald : current ? tone.accent : "#B3D2DA";
        const goal = stage.goal === "first" ? "Finish first" : "Escape before the last player";
        return <View key={`${index}-${stage.name}`} style={[styles.stageRow, compact && styles.stageRowCompact]}>
          <View pointerEvents="none" style={[styles.track, compact && styles.trackCompact]}>
            {index !== event.stages.length - 1 && <View style={[styles.connector, complete && styles.connectorComplete]} />}
            <EventMedal icon={complete ? "check" : failed ? "close" : final ? "trophy-outline" : "cards-playing-outline"} size={compact ? 36 : 44} earned={complete || current} />
          </View>
          <View accessible accessibilityLabel={`Stage ${index + 1}, ${stage.name}. ${label}. ${stage.players} players, ${stage.turnSeconds} second turns, ${stage.difficulty} difficulty. ${goal}.`} style={[styles.stageCard, compact && styles.stageCardCompact, current && { borderColor: tone.line }, complete && styles.completeCard, failed && styles.failedCard]}>
            <LinearGradient pointerEvents="none" colors={failed ? ["#56404F", "#344A60"] : current ? ["#2A6876", "#265B73"] : ["#2C6278", "#225269"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <View pointerEvents="none" style={[styles.stageTopEdge, { backgroundColor: current ? tone.accent : "#B1D6DB" }]} />
            <View pointerEvents="none" style={[styles.stageCorner, { borderColor: current ? tone.accent : "#B1D6DB" }]} />
            <View style={styles.stageTopline}>
              <Text style={[styles.stageNumber, current && { color: tone.accent }]}>STAGE {String(index + 1).padStart(2, "0")}</Text>
              <View style={styles.state}><View style={[styles.stateDot, { backgroundColor: accent }]} /><Text style={[styles.stateText, { color: accent }]}>{label}</Text></View>
            </View>
            <Text style={[styles.stageName, compact && styles.stageNameCompact, state === "upcoming" && styles.upcomingName]}>{stage.name}</Text>
            <View style={styles.details}>
              <View style={styles.detailChip}><MaterialCommunityIcons name="account-multiple-outline" size={12} color="#C5DFE4" /><Text style={styles.detailText}>{stage.players} players</Text></View>
              <View style={styles.detailChip}><MaterialCommunityIcons name="timer-outline" size={12} color="#C5DFE4" /><Text style={styles.detailText}>{stage.turnSeconds}s turns</Text></View>
              <View style={styles.detailChip}><MaterialCommunityIcons name="signal" size={12} color="#C5DFE4" /><Text style={[styles.detailText, styles.difficulty]}>{stage.difficulty}</Text></View>
            </View>
            <View style={styles.goal}><MaterialCommunityIcons name={stage.goal === "first" ? "podium-gold" : "flag-outline"} size={14} color={current ? tone.accent : "#B3D2DA"} /><Text style={styles.goalText}>{goal}</Text></View>
          </View>
        </View>;
      })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  stageTopEdge: { position: "absolute", height: 1, left: 13, right: 13, top: 1, opacity: 0.64 },
  stageCorner: { position: "absolute", width: 11, height: 11, right: 6, bottom: 6, borderRightWidth: 1, borderBottomWidth: 1, opacity: 0.5 },
  root: { width: "100%", minWidth: 0, gap: 20 }, rootCompact: { gap: 14 },
  heading: { flexDirection: "row", alignItems: "center", gap: 12 }, headingCopy: { flex: 1, minWidth: 0 },
  eyebrow: { color: colors.gold, fontSize: 9, fontWeight: "700", letterSpacing: 1.9 },
  headingTitle: { color: colors.ivory, fontSize: 23, fontWeight: "700", letterSpacing: -0.5, marginTop: 5 }, headingTitleCompact: { fontSize: 19 },
  progressBadge: { minHeight: 34, borderRadius: 11, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", gap: 7, borderWidth: 1, borderColor: "rgba(232,197,137,0.21)", backgroundColor: "rgba(232,197,137,0.06)" }, progressText: { color: colors.goldBright, fontSize: 12, fontWeight: "700" },
  stages: { gap: 12 }, stageRow: { flexDirection: "row", alignItems: "stretch", gap: 14 }, stageRowCompact: { gap: 10 },
  track: { width: 44, alignItems: "center", paddingTop: 13 }, trackCompact: { width: 36, paddingTop: 12 },
  connector: { position: "absolute", width: 1, top: 48, bottom: -27, backgroundColor: "#568EA0" }, connectorComplete: { backgroundColor: "#A0D4C7" },
  node: { width: 44, height: 44, borderRadius: 15, borderWidth: 1, borderColor: "#81ACB9", backgroundColor: "#285F73", alignItems: "center", justifyContent: "center" }, nodeCompact: { width: 36, height: 36, borderRadius: 12 }, nodeComplete: { backgroundColor: "#347B80", borderColor: "#8FC9BF" }, nodeFailed: { backgroundColor: "#664B59", borderColor: "#C98C9B" },
  stageCard: { flex: 1, minWidth: 0, borderRadius: 17, borderWidth: 1, borderColor: "#76A4B6", backgroundColor: "#24596D", padding: 16, overflow: "hidden", gap: 8 }, stageCardCompact: { padding: 13, gap: 7, borderRadius: 14 }, completeCard: { backgroundColor: "#2D6D77", borderColor: "#8FC9BF" }, failedCard: { backgroundColor: "#5E4A59", borderColor: "#C98C9B" },
  stageTopline: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 10, rowGap: 5 }, stageNumber: { color: "#BCD9DC", fontSize: 9, fontWeight: "700", letterSpacing: 1.6 },
  state: { flexDirection: "row", alignItems: "center", gap: 5 }, stateDot: { width: 4, height: 4, borderRadius: 2 }, stateText: { fontSize: 10, fontWeight: "600" },
  stageName: { color: colors.ivory, fontSize: 19, lineHeight: 25, fontWeight: "700", letterSpacing: -0.2 }, stageNameCompact: { fontSize: 17, lineHeight: 23 }, upcomingName: { color: "#D1E6E8" },
  details: { flexDirection: "row", flexWrap: "wrap", gap: 6 }, detailChip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 6, backgroundColor: "rgba(176,230,229,0.12)" }, detailText: { color: "#C5DFE4", fontSize: 10 }, difficulty: { textTransform: "capitalize" },
  goal: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 1 }, goalText: { flex: 1, minWidth: 0, color: "#C5DFE4", fontSize: 11, lineHeight: 16 }
});
