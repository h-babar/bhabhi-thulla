import { useMatchSetup } from "@/components/game/MatchSetup";
import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { EventButton, EventMedal, EventNotice, EventProgressBar, EventRewardShimmer, useEventRewardClaim } from "@/components/events/EventUi";
import { ArenaPlate } from "@/components/game/ArenaControl";
import { useEventsProgress } from "@/hooks/useEventsProgress";
import { canClaimEventReward, useEventsStore } from "@/store/eventsStore";
import { useNativeGameStore } from "@/store/gameStore";
import { colors } from "@/theme/tokens";

export function EventResultActions({ matchId }: { matchId: string }) {
  const setup = useMatchSetup();
  const router = useRouter();
  const { progress, launching, error, notice } = useEventsProgress();
  const reward = useEventRewardClaim();
  const run = progress.run;
  const outcome = progress.lastOutcome;
  if (!run || !outcome || outcome.matchId !== matchId || outcome.runId !== run.id) return null;
  const claimable = canClaimEventReward(progress);
  const complete = run.status === "won";
  const next = async () => {
    const ok = run.status === "lost" ? await useEventsStore.getState().retry() : await useEventsStore.getState().continueStage();
    if (ok) router.replace("/match");
  };
  return <View style={s.root}>
    {setup.dialog}
    {reward.celebration}
    <ArenaPlate style={s.summary}><EventRewardShimmer active={claimable} /><View style={s.heading}><EventMedal icon={outcome.firstOut ? "crown-outline" : "flag-checkered"} size={39} earned={outcome.qualified} /><View style={{ flex: 1 }}><Text style={s.name}>{run.event.name}</Text><Text style={s.body}>Stage {outcome.stageIndex + 1} of {run.event.stages.length} · {outcome.firstOut ? "First out" : `Finished ${outcome.position} of ${outcome.totalPlayers}`}</Text></View></View><EventProgressBar value={outcome.stageIndex + (outcome.qualified ? 1 : 0)} total={run.event.stages.length} />
      <Text style={s.body}>{outcome.qualified ? complete ? run.event.kind === "daily" ? "Daily challenge complete. Your result is saved." : "Every stage cleared. Your medal is saved." : "Goal achieved. The next table is ready when you are." : run.event.stages[outcome.stageIndex]?.goal === "first" ? "This stage required first out. Try again with a fresh run." : "You finished as Bhabhi. Start a fresh run and take another route."}</Text>
    </ArenaPlate>
    <EventNotice text={error ?? notice} error={Boolean(error)} onClose={useEventsStore.getState().clearMessage} />
    {claimable ? <EventButton label={`Collect ${run.event.rewardStars} Club Stars`} icon="star-four-points" rewardAvailable onPress={reward.claim} /> : !complete && <EventButton label={run.status === "lost" ? "Try a new run" : "Play next stage"} icon="play" loading={launching} onPress={() => setup.ask(next)} />}
    {complete && !claimable && <Text accessibilityLiveRegion="polite" style={s.collected}>✓ Reward collected · {progress.stars} Club Stars</Text>}
    <EventButton label="Return to Events" icon="flag-checkered" secondary disabled={launching} onPress={() => { useNativeGameStore.getState().clearRoom(); router.replace("/(tabs)/events"); }} />
  </View>;
}
const s = StyleSheet.create({ root: { gap: 12 }, heading: { flexDirection: "row", alignItems: "center", gap: 13 }, summary: { padding: 17, borderWidth: 1, borderColor: colors.line, gap: 10 }, name: { color: colors.goldBright, fontSize: 17, fontWeight: "700" }, body: { color: colors.ivoryMuted, fontSize: 12, lineHeight: 18 }, collected: { color: colors.emerald, fontSize: 12, lineHeight: 18 } });
