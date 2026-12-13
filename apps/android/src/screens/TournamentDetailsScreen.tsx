import { useMatchSetup } from "@/components/game/MatchSetup";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { AppScreen } from "@/components/ui/AppScreen";
import { EventJourney } from "@/components/events/EventJourney";
import { EndEventDialog, EventButton, EventMedal, EventNotice, EventRewardShimmer, StarPill, useEventRewardClaim } from "@/components/events/EventUi";
import { ArenaPlate } from "@/components/game/ArenaControl";
import { eventCircuits, getEventById } from "@/data/events";
import { isEventUnlocked, utcDayKey } from "@/game/eventProgress";
import { useEventsProgress } from "@/hooks/useEventsProgress";
import { canClaimEventReward, hasEventInProgress, useEventsStore } from "@/store/eventsStore";
import { useNativeGameStore } from "@/store/gameStore";
import { colors } from "@/theme/tokens";

export function TournamentDetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const setup = useMatchSetup();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { progress, hydrated, hydrationError, launching, error, notice, now } = useEventsProgress();
  const [endOpen, setEndOpen] = useState(false);
  const reward = useEventRewardClaim();
  const run = progress.run;
  const active = hasEventInProgress(progress);
  const claimable = canClaimEventReward(progress);
  const same = Boolean(run && run.eventId === id && (run.event.kind !== "daily" || run.dailyKey === utcDayKey(now) || active || claimable));
  const event = same && run ? run.event : getEventById(id, now);
  const room = useNativeGameStore(state => state.roomState);
  if (!event) return <AppScreen title="Event unavailable" back><Text style={s.body}>Choose a current challenge from the Events hub.</Text><EventButton label="Browse Events" onPress={() => router.replace("/(tabs)/events")} /></AppScreen>;
  const unlocked = isEventUnlocked(progress, event);
  const prerequisite = eventCircuits.find(item => item.id === event.prerequisiteId);
  const dailyDone = event.kind === "daily" && progress.dailyClaims.includes(utcDayKey(now));
  const record = event.kind === "daily" ? undefined : progress.records[event.id];
  const current = same && run ? run : undefined;
  const continueRun = Boolean(current && active);
  const rewardReady = Boolean(current && claimable);
  const busy = launching || !hydrated;
  const otherRun = (active || claimable) && !same;
  const tableElsewhere = Boolean(room && room.status !== "game_over" && (!current || current.matchId !== room.matchId));
  const action = async () => {
    if (rewardReady) { reward.claim(); return; }
    const ok = continueRun ? await useEventsStore.getState().continueStage() : await useEventsStore.getState().start(event.id);
    if (ok) router.replace("/match");
  };
  const label = rewardReady ? `Collect ${event.rewardStars} Club Stars` : continueRun ? current?.status === "playing" ? "Resume table" : current?.status === "stage_complete" ? "Play next stage" : "Continue stage" : dailyDone ? "Completed today" : !unlocked ? "Journey locked" : record?.completedAt !== undefined ? "Replay journey" : event.kind === "daily" ? "Play daily challenge" : "Start journey";
  const completed = current ? current.status === "won" ? event.stages.length : current.stageIndex + (current.status === "stage_complete" ? 1 : 0) : event.kind === "daily" ? dailyDone ? event.stages.length : 0 : record?.bestStage ?? 0;
  return <AppScreen title={event.name} eyebrow={event.kind === "daily" ? "DAILY CHALLENGE" : "YOUR NEXT JOURNEY"} back right={<StarPill stars={progress.stars} />} footer={<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><View style={{ flex: 1 }}><EventButton label={label} icon={rewardReady ? "star-four-points" : continueRun ? "play" : !unlocked ? "lock-outline" : "arrow-right"} rewardAvailable={rewardReady} loading={launching} disabled={busy || !unlocked || otherRun || tableElsewhere || (dailyDone && !continueRun && !rewardReady)} onPress={() => rewardReady || current?.status === "playing" ? void action() : setup.ask(action)} /></View>{continueRun && <Pressable accessibilityRole="button" accessibilityLabel="End current event run" disabled={launching} onPress={() => setEndOpen(true)} style={s.end}><ArenaPlate style={s.endPlate}><Text style={s.endText}>End run</Text></ArenaPlate></Pressable>}</View>}>
    {reward.celebration}
    <EventNotice text={error ?? notice} error={Boolean(error)} onClose={useEventsStore.getState().clearMessage} />
    {hydrationError && <EventButton label="Retry loading progress" secondary onPress={() => void useEventsStore.getState().retryRestore()} />}
    <View style={s.hero}><View pointerEvents="none" style={StyleSheet.absoluteFill}><Image accessible={false} source={require("../../assets/arena-sanctum-v6.png")} resizeMode="cover" style={[StyleSheet.absoluteFill, { opacity: 0.65 }]} /><LinearGradient colors={["rgba(29,88,102,0.95)", "rgba(25,76,94,0.84)", "rgba(20,63,83,0.2)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} /><View style={s.heroEdge} /></View><View style={s.heroTop}><View style={s.grow}><Text style={s.kicker}>{event.kind === "daily" ? "A FRESH CHALLENGE, EVERY DAY" : "FREE ENTRY · BOT OPPONENTS"}</Text><Text style={s.title}>{event.tagline}</Text></View><EventMedal icon={event.icon as keyof typeof MaterialCommunityIcons.glyphMap} size={52} earned={unlocked} /></View><Text style={s.body}>{event.description}</Text><View style={s.metrics}><Metric label="JOURNEY" value={`${event.stages.length} ${event.stages.length === 1 ? "stage" : "stages"}`} /><Metric label="REWARD" value={`${event.rewardStars} Club Stars`} /><Metric label="OPPONENTS" value="Tactical bots" /></View></View>
    {!unlocked && <EventNotice text={`Clear ${prerequisite?.name ?? "the previous circuit"} to unlock this journey.`} />}
    {otherRun && run && <View style={s.panel}><Text style={s.heading}>{claimable ? "Your stars are waiting" : "You have a journey in progress"}</Text><Text style={s.body}>{run.event.name}. {claimable ? "Collect your reward before starting another event." : "Continue it or end the run before choosing another."}</Text><EventButton label={claimable ? "Collect earned stars" : "View current journey"} secondary rewardAvailable={claimable} onPress={claimable ? reward.claim : () => router.replace(`/event/${run.eventId}` as never)} /></View>}
    {tableElsewhere && <View style={s.panel}><Text style={s.heading}>A table is already in progress</Text><EventButton label="Return to table" secondary onPress={() => router.push(room?.status === "lobby" ? "/lobby" : "/match")} /></View>}
    <EventJourney event={event} stageIndex={current?.stageIndex ?? 0} completedStages={completed} status={current?.status ?? ((event.kind === "daily" ? dailyDone : record?.completedAt !== undefined) ? "won" : "ready")} compact={width > height && height < 600} />
    <View style={s.panel}><Text style={s.heading}>Your objective</Text><Rule icon="run-fast" text="Escape: empty your hand before the final player." /><Rule icon="crown-outline" text="First out: be the first player to empty your hand." /><Rule icon="flag-checkered" text="Meet every stage goal to clear the journey. A missed goal ends the run; your personal best stays saved." /></View>
    <ArenaPlate style={s.reward}><EventRewardShimmer active={rewardReady} /><EventMedal icon="star-four-points" size={42} /><View style={s.grow}><Text style={s.heading}>{event.rewardStars} Club Stars</Text><Text style={s.body}>{event.kind === "daily" ? "Collect once per UTC day after completing the challenge." : record?.rewardClaimedAt !== undefined ? "First-clear reward collected. Replays improve your personal best." : "Earned on your first clear. Collect them after the final stage."}</Text></View></ArenaPlate>
    <Text style={s.footnote}>Progress is saved for this player on this device. Interrupted hands restart at the current stage with a fresh deal.</Text>
    <EndEventDialog visible={endOpen} busy={launching} onCancel={() => setEndOpen(false)} onEnd={() => void useEventsStore.getState().abandon().then(ok => { if (ok) setEndOpen(false); })} />
    {setup.dialog}
  </AppScreen>;
}
function Metric({ label, value }: { label: string; value: string }) { return <ArenaPlate style={s.metric}><Text style={s.metricLabel}>{label}</Text><Text style={s.metricValue}>{value}</Text></ArenaPlate>; }
function Rule({ icon, text }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; text: string }) { return <View style={s.rule}><MaterialCommunityIcons name={icon} size={18} color={colors.gold} /><Text style={[s.body, { flex: 1, marginTop: 0 }]}>{text}</Text></View>; }
const s = StyleSheet.create({
  endPlate: { minHeight: 44, paddingHorizontal: 13, alignItems: "center", justifyContent: "center" },
  heroEdge: { position: "absolute", left: 20, right: 20, top: 1, height: 1, backgroundColor: "#DCC487", opacity: 0.75 },
  grow: { flex: 1, minWidth: 0 }, hero: { padding: 25, borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: "hidden", gap: 12 }, heroTop: { flexDirection: "row", gap: 20, alignItems: "center" }, kicker: { color: colors.gold, fontSize: 9, fontWeight: "800", letterSpacing: 1.5 }, title: { color: colors.ivory, fontSize: 27, fontWeight: "800", lineHeight: 33, marginTop: 9 }, body: { color: colors.ivoryMuted, fontSize: 13, lineHeight: 20, marginTop: 5 }, metrics: { flexDirection: "row", gap: 10, flexWrap: "wrap", marginTop: 8 }, metric: { flex: 1, minWidth: 108, borderRadius: 12, padding: 12, backgroundColor: "rgba(137,219,217,0.11)", gap: 5 }, metricLabel: { color: colors.ivoryMuted, fontSize: 8, letterSpacing: 1 }, metricValue: { color: colors.ivory, fontSize: 15, fontWeight: "700" }, panel: { padding: 20, borderRadius: 14, borderWidth: 1, borderColor: colors.whiteLine, backgroundColor: colors.panel, gap: 13 }, heading: { color: colors.ivory, fontSize: 18, fontWeight: "700" }, rule: { flexDirection: "row", gap: 10, alignItems: "center", minHeight: 35 }, reward: { padding: 20, borderRadius: 13, borderWidth: 1, borderColor: colors.line, backgroundColor: "#536B68", flexDirection: "row", alignItems: "center", gap: 15 }, end: { minHeight: 44, alignItems: "center", justifyContent: "center" }, endText: { color: colors.ivoryMuted, fontSize: 12, fontWeight: "600" }, footnote: { color: colors.ivoryMuted, fontSize: 10, lineHeight: 17, textAlign: "center" }
});
