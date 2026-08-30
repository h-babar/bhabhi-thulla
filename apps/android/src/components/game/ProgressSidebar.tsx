import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { SocialPlayerProfile } from "@getaway-cards/shared";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { colors, radius } from "@/theme/tokens";

interface ProgressSidebarProps {
  rank: string;
  xp: number;
  coins: number;
  wins: number;
  rewardProgress: number;
  friends: SocialPlayerProfile[];
  onViewFriends: () => void;
}

export function ProgressSidebar({ rank, xp, coins, wins, rewardProgress, friends, onViewFriends }: ProgressSidebarProps) {
  const rankProgress = Math.max(8, Math.min(100, xp % 600 / 6));
  const challengeDone = Math.min(1, wins);
  const online = friends.filter((friend) => friend.presence.status !== "offline").slice(0, 5);
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      style={styles.root}
    >
      <Panel>
        <View style={styles.row}><MaterialCommunityIcons name="crown-outline" size={24} color={colors.goldBright} /><View style={styles.grow}><Text style={styles.title}>{rank || "Rookie"}</Text><Text style={styles.meta}>{xp % 600} / 600 XP</Text></View></View>
        <Progress value={rankProgress} />
      </Panel>
      <Panel>
        <View style={styles.row}><MaterialCommunityIcons name="treasure-chest-outline" size={25} color={colors.goldBright} /><View style={styles.grow}><Text style={styles.title}>Daily chest</Text><Text style={styles.meta}>{Math.min(3, rewardProgress)} / 3 matches</Text></View><Text style={styles.coin}>{coins}</Text></View>
        <Progress value={Math.min(100, rewardProgress / 3 * 100)} />
      </Panel>
      <Panel>
        <Text style={styles.kicker}>DAILY CHALLENGE</Text>
        <Text style={styles.challenge}>Win one match</Text>
        <View style={styles.row}><View style={styles.grow}><Progress value={challengeDone * 100} /></View><Text style={styles.reward}>250</Text></View>
      </Panel>
      <View style={styles.friendsPanel}>
        <View style={styles.friendsHead}><Text style={styles.kicker}>FRIENDS ONLINE</Text><Text style={styles.onlineCount}>{online.length}</Text></View>
        {online.length ? online.map((friend) => (
          <View key={friend.id} style={styles.friend}>
            <PlayerAvatar name={friend.displayName} url={friend.avatarUrl ?? friend.photoUrl} avatarId={friend.selectedAvatarId ?? friend.avatarId} size={27} online />
            <View style={styles.grow}><Text numberOfLines={1} style={styles.friendName}>{friend.displayName}</Text><Text style={styles.friendStatus}>{friend.presence.status === "in_match" ? "In match" : "Online"}</Text></View>
          </View>
        )) : <Text style={styles.empty}>Your online friends will appear here.</Text>}
        <Pressable accessibilityLabel="View all friends" onPress={onViewFriends} style={styles.viewAll}><Text style={styles.viewAllText}>VIEW ALL</Text><MaterialCommunityIcons name="chevron-right" size={17} color={colors.ivory} /></Pressable>
      </View>
    </ScrollView>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return <View style={styles.panel}>{children}</View>;
}

function Progress({ value }: { value: number }) {
  return <View style={styles.track}><View style={[styles.fill, { width: `${Math.max(0, Math.min(100, value))}%` }]} /></View>;
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 55, left: 12, top: 92, bottom: 92, width: 176 },
  content: { gap: 7, paddingBottom: 4 },
  panel: { borderRadius: radius.lg, padding: 12, gap: 8, backgroundColor: "rgba(2,9,7,0.9)", borderWidth: 1, borderColor: "rgba(232,196,90,0.2)" },
  friendsPanel: { flex: 1, minHeight: 150, borderRadius: radius.lg, padding: 12, backgroundColor: "rgba(2,9,7,0.9)", borderWidth: 1, borderColor: "rgba(232,196,90,0.2)" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  grow: { flex: 1 },
  title: { color: colors.ivory, fontSize: 12, fontWeight: "900" },
  meta: { color: colors.ivoryMuted, fontSize: 8, marginTop: 2 },
  coin: { color: colors.goldBright, fontSize: 10, fontWeight: "900" },
  kicker: { color: colors.goldBright, fontSize: 8, fontWeight: "900", letterSpacing: 1.2 },
  challenge: { color: colors.ivory, fontSize: 11, fontWeight: "800" },
  reward: { color: colors.goldBright, fontSize: 9, fontWeight: "900" },
  track: { height: 5, borderRadius: 3, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.1)" },
  fill: { height: "100%", borderRadius: 3, backgroundColor: colors.emerald },
  friendsHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  onlineCount: { minWidth: 20, height: 20, borderRadius: 10, textAlign: "center", textAlignVertical: "center", color: colors.ink, backgroundColor: colors.emerald, fontSize: 9, fontWeight: "900" },
  friend: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  friendName: { color: colors.ivory, fontSize: 10, fontWeight: "800" },
  friendStatus: { color: colors.emerald, fontSize: 7, marginTop: 1 },
  empty: { color: colors.ivoryMuted, fontSize: 9, lineHeight: 13, marginTop: 8 },
  viewAll: { position: "absolute", left: 10, right: 10, bottom: 10, height: 34, borderRadius: 17, paddingHorizontal: 12, backgroundColor: "rgba(255,255,255,0.055)", borderWidth: 1, borderColor: "rgba(255,255,255,0.09)", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  viewAllText: { color: colors.ivory, fontSize: 8, fontWeight: "900" }
});
