import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { DailyRewardStatus, PlayerAchievement } from "@getaway-cards/shared";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius } from "@/theme/tokens";

interface HomeSecondaryGridProps {
  compact: boolean;
  portrait?: boolean;
  reward?: DailyRewardStatus;
  rewardLoading: boolean;
  achievement?: PlayerAchievement;
  registered: boolean;
  onPrivate: () => void;
  onClaimReward: () => void;
  onChallenges: () => void;
  onEvents: () => void;
  onPractice: () => void;
}

export function HomeSecondaryGrid(props: HomeSecondaryGridProps) {
  if (props.compact) {
    return (
      <View style={styles.compactRow}>
        <CompactAction icon="lock-outline" label="PRIVATE" onPress={props.onPrivate} />
        <CompactAction active={Boolean(props.reward?.canClaim)} icon="gift-outline" label={props.reward?.canClaim ? "CLAIM" : "REWARD"} onPress={props.reward?.canClaim ? props.onClaimReward : props.onClaimReward} />
        <CompactAction icon="robot-outline" label="PRACTICE" onPress={props.onPractice} />
        <CompactAction icon="trophy-outline" label="EVENTS" onPress={props.onEvents} />
      </View>
    );
  }

  const challengeProgress = props.achievement
    ? Math.max(4, Math.min(100, props.achievement.progress / props.achievement.requirement * 100))
    : 0;
  return (
    <View style={[styles.grid, props.portrait && styles.gridPortrait]}>
      <View style={[styles.card, props.portrait && styles.cardPortrait]}>
        <Text style={styles.kicker}>PRIVATE TABLE</Text>
        <View style={styles.cardBody}><View style={styles.iconGold}><MaterialCommunityIcons name="shield-lock-outline" size={29} color={colors.goldBright} /></View><View style={styles.grow}><Text style={styles.cardTitle}>Play with friends</Text><Text numberOfLines={2} style={styles.meta}>Create or join a private room</Text></View></View>
        <Pressable accessibilityLabel="Join or Create Private Table" onPress={props.onPrivate} style={styles.outlineAction}><Text style={styles.outlineText}>PRIVATE TABLE OPTIONS</Text><MaterialCommunityIcons name="chevron-right" size={16} color={colors.ivory} /></Pressable>
      </View>

      <View style={[styles.card, styles.rewardCard, props.portrait && styles.cardPortrait]}>
        <Text style={[styles.kicker, styles.goldText]}>DAILY REWARD</Text>
        <View style={styles.cardBody}><View style={styles.iconGold}><MaterialCommunityIcons name="treasure-chest-outline" size={32} color={colors.goldBright} /></View><View style={styles.grow}><Text style={styles.cardTitle}>{props.reward?.streak ?? 0} day streak</Text><Text style={styles.meta}>{props.reward?.canClaim ? `${props.reward.rewardAmount} coins ready` : "Come back after the reset"}</Text></View></View>
        <Pressable accessibilityLabel="Claim Daily Reward" disabled={!props.reward?.canClaim || props.rewardLoading} onPress={props.onClaimReward} style={[styles.claim, !props.reward?.canClaim && styles.disabled]}>
          {props.rewardLoading ? <ActivityIndicator size="small" color={colors.ink} /> : <Text style={styles.claimText}>{props.reward?.canClaim ? "CLAIM REWARD" : "CLAIMED"}</Text>}
        </Pressable>
      </View>

      <View style={[styles.card, props.portrait && styles.cardPortrait]}>
        <Text style={styles.kicker}>CHALLENGES</Text>
        <Text numberOfLines={1} style={styles.cardTitle}>{props.achievement?.name ?? (props.registered ? "Career goals" : "Save your progress")}</Text>
        <Text numberOfLines={2} style={styles.meta}>{props.achievement?.description ?? (props.registered ? "Review your next achievement" : "Sign in to sync achievements and progress")}</Text>
        {props.achievement && <View style={styles.progressRow}><View style={styles.track}><View style={[styles.fill, { width: `${challengeProgress}%` }]} /></View><Text style={styles.progressText}>{Math.min(props.achievement.progress, props.achievement.requirement)}/{props.achievement.requirement}</Text></View>}
        <Pressable accessibilityLabel="View All Challenges" onPress={props.onChallenges} style={styles.outlineAction}><Text style={styles.outlineText}>VIEW PROGRESS</Text><MaterialCommunityIcons name="chevron-right" size={16} color={colors.ivory} /></Pressable>
      </View>

      <View style={[styles.card, styles.eventCard, props.portrait && styles.cardPortrait]}>
        <Text style={[styles.kicker, styles.eventKicker]}>TOURNAMENT CIRCUIT</Text>
        <View style={styles.cardBody}><View style={styles.iconEvent}><MaterialCommunityIcons name="trophy-variant-outline" size={32} color={colors.goldBright} /></View><View style={styles.grow}><Text style={styles.cardTitle}>Open events</Text><Text numberOfLines={2} style={styles.meta}>View available competitions and results</Text></View></View>
        <Pressable accessibilityLabel="Open Tournaments" onPress={props.onEvents} style={styles.eventAction}><Text style={styles.eventActionText}>VIEW EVENTS</Text><MaterialCommunityIcons name="arrow-right" size={16} color={colors.ivory} /></Pressable>
      </View>
    </View>
  );
}

export function HomeQuickActions({ portrait = false, onPractice, onEvents, onSocial, onLeaderboard }: { portrait?: boolean; onPractice: () => void; onEvents: () => void; onSocial: () => void; onLeaderboard: () => void }) {
  return (
    <View style={[styles.quickRow, portrait && styles.quickRowPortrait]}>
      <Quick portrait={portrait} icon="robot-outline" title="PRACTICE" subtitle="Play with Bots" color={colors.emerald} onPress={onPractice} />
      <Quick portrait={portrait} icon="trophy-outline" title="TOURNAMENTS" subtitle="Compete & Win" color={colors.goldBright} onPress={onEvents} />
      <Quick portrait={portrait} icon="account-group-outline" title="TEAMS" subtitle="Friends & Groups" color={colors.cyan} onPress={onSocial} />
      <Quick portrait={portrait} icon="chart-bar" title="LEADERBOARD" subtitle="Ranks & Results" color="#c676ff" onPress={onLeaderboard} />
    </View>
  );
}

function CompactAction({ icon, label, active = false, onPress }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.compactAction, active && styles.compactActionActive, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={icon} size={18} color={active ? colors.goldBright : colors.emeraldSoft} /><Text style={styles.compactLabel}>{label}</Text>
    </Pressable>
  );
}

function Quick({ portrait = false, icon, title, subtitle, color, onPress }: { portrait?: boolean; icon: keyof typeof MaterialCommunityIcons.glyphMap; title: string; subtitle: string; color: string; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [styles.quick, portrait && styles.quickPortrait, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={icon} size={25} color={color} /><View style={styles.grow}><Text style={[styles.quickTitle, { color }]}>{title}</Text><Text style={styles.quickSubtitle}>{subtitle}</Text></View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { minHeight: 170, flexDirection: "row", gap: 8 },
  gridPortrait: { flexDirection: "column" },
  cardPortrait: { minHeight: 142 },
  card: { flex: 1, minWidth: 0, borderRadius: radius.lg, padding: 13, gap: 8, backgroundColor: "rgba(2,13,10,0.92)", borderWidth: 1, borderColor: "rgba(56,226,159,0.2)" },
  rewardCard: { borderColor: "rgba(232,196,90,0.3)" },
  eventCard: { flex: 1.35, backgroundColor: "rgba(24,5,38,0.94)", borderColor: "rgba(198,118,255,0.35)" },
  kicker: { color: colors.emerald, fontSize: 8, fontWeight: "900", letterSpacing: 1.1 },
  goldText: { color: colors.goldBright },
  eventKicker: { color: "#d9a3ff" },
  cardBody: { flex: 1, flexDirection: "row", alignItems: "center", gap: 9 },
  grow: { flex: 1 },
  iconGold: { width: 48, height: 48, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(232,196,90,0.11)" },
  iconEvent: { width: 52, height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(119,40,169,0.28)" },
  cardTitle: { color: colors.ivory, fontSize: 12, lineHeight: 15, fontWeight: "900" },
  meta: { color: colors.ivoryMuted, fontSize: 8, lineHeight: 11, marginTop: 2 },
  outlineAction: { minHeight: 38, borderRadius: 12, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderColor: "rgba(56,226,159,0.3)" },
  outlineText: { color: colors.ivory, fontSize: 7, fontWeight: "900" },
  claim: { minHeight: 39, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.gold },
  claimText: { color: colors.ink, fontSize: 8, fontWeight: "900" },
  disabled: { opacity: 0.42 },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  track: { flex: 1, height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.08)" },
  fill: { height: "100%", backgroundColor: colors.emerald },
  progressText: { color: colors.emerald, fontSize: 8, fontWeight: "900" },
  eventAction: { minHeight: 39, borderRadius: 13, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#6a209a" },
  eventActionText: { color: colors.ivory, fontSize: 8, fontWeight: "900" },
  quickRow: { minHeight: 66, flexDirection: "row", borderRadius: radius.lg, overflow: "hidden", borderWidth: 1, borderColor: "rgba(232,196,90,0.16)", backgroundColor: "rgba(2,10,8,0.92)" },
  quickRowPortrait: { minHeight: 132, flexWrap: "wrap" },
  quick: { flex: 1, minWidth: 0, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 10, borderRightWidth: 1, borderRightColor: "rgba(255,255,255,0.07)" },
  quickPortrait: { flexBasis: "48%", minHeight: 64 },
  quickTitle: { fontSize: 9, fontWeight: "900" },
  quickSubtitle: { color: colors.ivory, fontSize: 8, marginTop: 2 },
  compactRow: { height: 48, flexDirection: "row", gap: 6 },
  compactAction: { flex: 1, minWidth: 0, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, backgroundColor: "rgba(2,13,10,0.93)", borderWidth: 1, borderColor: "rgba(255,255,255,0.09)" },
  compactActionActive: { borderColor: colors.gold, backgroundColor: "rgba(232,196,90,0.11)" },
  compactLabel: { color: colors.ivory, fontSize: 7, fontWeight: "900" },
  pressed: { opacity: 0.8, transform: [{ scale: 0.985 }] }
});
