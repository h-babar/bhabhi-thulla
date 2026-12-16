import {Phrase} from "@/store/language";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { DailyRewardStatus, PlayerAchievement, SocialPlayerProfile } from "@getaway-cards/shared";
import { type DimensionValue, Pressable, StyleSheet, Text, View } from "react-native";

import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { colors, radius } from "@/theme/tokens";

interface HomeSidebarProps {
  compact: boolean;
  portrait?: boolean;
  rank: string;
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  reward?: DailyRewardStatus;
  achievement?: PlayerAchievement;
  friends: SocialPlayerProfile[];
  friendsLoading: boolean;
  registered: boolean;
  onSeason: () => void;
  onReward: () => void;
  onChallenges: () => void;
  onFriends: () => void;
  onFriend: (friend: SocialPlayerProfile) => void;
}

export function HomeSidebar(props: HomeSidebarProps) {
  if (props.compact) {
    return (
      <View style={styles.rail}>
        <RailButton label="Season" icon="crown-outline" onPress={props.onSeason} />
        <RailButton label="Daily reward" icon="treasure-chest-outline" active={Boolean(props.reward?.canClaim)} onPress={props.onReward} />
        <RailButton label="Challenges" icon="target" onPress={props.onChallenges} />
        <RailButton label="Friends" icon="account-group-outline" badge={props.friends.length} onPress={props.onFriends} />
      </View>
    );
  }

  const xpProgress = `${Math.max(4, Math.min(100, props.currentLevelXp / props.nextLevelXp * 100))}%` as DimensionValue;
  const achievementProgress = props.achievement
    ? `${Math.max(4, Math.min(100, props.achievement.progress / props.achievement.requirement * 100))}%` as DimensionValue
    : "0%" as DimensionValue;
  return (
    <View style={[styles.root, props.portrait && styles.rootPortrait]}>
      <Pressable accessibilityLabel="Open Season Progress" onPress={props.onSeason} style={styles.panel}>
        <View style={styles.panelHead}><Text style={styles.kicker}><Phrase label={"SEASON PROGRESS"}/></Text><MaterialCommunityIcons name="chevron-right" size={17} color={colors.emerald} /></View>
        <View style={styles.featureRow}><View style={styles.goldIcon}><MaterialCommunityIcons name="crown-outline" size={25} color={colors.goldBright} /></View><View style={styles.grow}><Text numberOfLines={1} style={styles.title}>{props.rank}</Text><Text style={styles.meta}>Level {props.level}</Text></View></View>
        <Progress value={xpProgress} />
        <Text style={styles.progressMeta}>{props.currentLevelXp.toLocaleString()} / {props.nextLevelXp.toLocaleString()} level XP</Text>
      </Pressable>

      <Pressable accessibilityLabel="Open Daily Reward" onPress={props.onReward} style={styles.panel}>
        <View style={styles.featureRow}><View style={styles.goldIcon}><MaterialCommunityIcons name="treasure-chest-outline" size={25} color={colors.goldBright} /></View><View style={styles.grow}><Text style={styles.kicker}><Phrase label={"DAILY REWARD"}/></Text><Text style={styles.title}>{props.reward?.canClaim ? `${props.reward.rewardAmount} coins ready` : `${props.reward?.streak ?? 0} day streak`}</Text></View><MaterialCommunityIcons name={props.reward?.canClaim ? "gift-open-outline" : "check-circle-outline"} size={18} color={props.reward?.canClaim ? colors.goldBright : colors.emerald} /></View>
      </Pressable>

      <Pressable accessibilityLabel="Open Challenges" onPress={props.onChallenges} style={styles.panel}>
        <View style={styles.featureRow}><View style={styles.targetIcon}><MaterialCommunityIcons name="target" size={24} color={colors.ivory} /></View><View style={styles.grow}><Text style={styles.kicker}>NEXT CHALLENGE</Text><Text numberOfLines={2} style={styles.title}>{props.achievement?.name ?? (props.registered ? "Career goals are ready" : "Save progress for challenges")}</Text></View></View>
        {props.achievement && <><Progress value={achievementProgress} /><Text style={styles.progressMeta}>{Math.min(props.achievement.progress, props.achievement.requirement)} / {props.achievement.requirement}</Text></>}
      </Pressable>

      <View style={[styles.panel, styles.friendsPanel]}>
        <Pressable accessibilityLabel="Open Friends" onPress={props.onFriends} style={styles.panelHead}><Text style={styles.kicker}>FRIENDS ONLINE ({props.friends.length})</Text><MaterialCommunityIcons name="chevron-right" size={17} color={colors.ivoryMuted} /></Pressable>
        {props.friendsLoading ? <View style={styles.skeletonBlock} /> : props.friends.length ? props.friends.slice(0, 4).map((friend) => (
          <Pressable accessibilityLabel={`Open ${friend.displayName}`} key={friend.id} onPress={() => props.onFriend(friend)} style={styles.friend}>
            <PlayerAvatar name={friend.displayName} url={friend.avatarUrl ?? friend.photoUrl} avatarId={friend.selectedAvatarId ?? friend.avatarId} size={25} online />
            <View style={styles.grow}><Text numberOfLines={1} style={styles.friendName}>{friend.displayName}</Text><Text style={[styles.friendState, friend.presence.status === "in_match" && styles.inMatch]}>{presenceLabel(friend.presence.status)}</Text></View>
          </Pressable>
        )) : <Text style={styles.empty}>{props.registered ? "No friends online right now." : "Sign in to see friend presence."}</Text>}
        <Pressable accessibilityLabel="View All Friends" onPress={props.onFriends} style={styles.viewAll}><Text style={styles.viewAllText}>VIEW ALL FRIENDS</Text></Pressable>
      </View>
    </View>
  );
}

function RailButton({ label, icon, active = false, badge = 0, onPress }: { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; active?: boolean; badge?: number; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.railButton, active && styles.railButtonActive, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={icon} size={21} color={active ? colors.goldBright : colors.emeraldSoft} />
      {badge > 0 && <View style={styles.railBadge}><Text style={styles.railBadgeText}>{badge > 9 ? "9+" : badge}</Text></View>}
    </Pressable>
  );
}

function Progress({ value }: { value: DimensionValue }) {
  return <View style={styles.track}><View style={[styles.fill, { width: value }]} /></View>;
}

function presenceLabel(status: string) {
  if (status === "in_match") return "In match";
  if (status === "in_tournament") return "In tournament";
  if (status === "away") return "Away";
  return "Online";
}

const styles = StyleSheet.create({
  root: { width: 205, gap: 7 },
  rootPortrait: { width: "100%" },
  rail: { width: 54, paddingVertical: 7, gap: 7, alignItems: "center", borderRadius: 20, backgroundColor: "rgba(2,10,8,0.9)", borderWidth: 1, borderColor: "rgba(232,196,90,0.18)" },
  railButton: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.04)", borderWidth: 1, borderColor: "rgba(255,255,255,0.07)" },
  railButtonActive: { borderColor: colors.gold, backgroundColor: "rgba(232,196,90,0.12)" },
  railBadge: { position: "absolute", right: -2, top: -3, minWidth: 16, height: 16, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: colors.emerald },
  railBadgeText: { color: colors.ink, fontSize: 6, fontWeight: "900" },
  panel: { borderRadius: radius.lg, padding: 11, gap: 7, backgroundColor: "rgba(2,13,10,0.91)", borderWidth: 1, borderColor: "rgba(232,196,90,0.18)" },
  friendsPanel: { flex: 1, minHeight: 156 },
  panelHead: { minHeight: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  kicker: { color: colors.emerald, fontSize: 7, fontWeight: "900", letterSpacing: 1.05 },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  goldIcon: { width: 37, height: 37, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(232,196,90,0.1)" },
  targetIcon: { width: 37, height: 37, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(199,53,56,0.42)" },
  grow: { flex: 1 },
  title: { color: colors.ivory, fontSize: 10, lineHeight: 13, fontWeight: "900" },
  meta: { color: colors.ivoryMuted, fontSize: 7, marginTop: 1 },
  track: { height: 5, borderRadius: 3, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.08)" },
  fill: { height: "100%", borderRadius: 3, backgroundColor: colors.emerald },
  progressMeta: { color: colors.ivoryMuted, fontSize: 7, textAlign: "right" },
  friend: { minHeight: 34, flexDirection: "row", alignItems: "center", gap: 7 },
  friendName: { color: colors.ivory, fontSize: 9, fontWeight: "900" },
  friendState: { color: colors.emerald, fontSize: 7, marginTop: 1 },
  inMatch: { color: colors.goldBright },
  empty: { color: colors.ivoryMuted, fontSize: 8, lineHeight: 12, paddingVertical: 9 },
  skeletonBlock: { height: 70, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.055)" },
  viewAll: { minHeight: 34, borderRadius: 12, marginTop: "auto", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(56,226,159,0.22)" },
  viewAllText: { color: colors.ivory, fontSize: 7, fontWeight: "900", letterSpacing: 0.7 },
  pressed: { opacity: 0.8 }
});
