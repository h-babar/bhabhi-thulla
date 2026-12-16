import {Phrase} from "@/store/language";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { SocialPlayerProfile } from "@getaway-cards/shared";
import type { ReactNode } from "react";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { useSceneControls } from "@/components/game/SceneControls";
import { usePlayerEventProgress } from "@/hooks/useEventsProgress";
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

export function ProgressSidebar({ rank, xp, coins, friends, onViewFriends }: ProgressSidebarProps) {
  const scene = useSceneControls();
  const router = useRouter();
  const progress = usePlayerEventProgress();
  const run = progress.run;
  const active = run && ["ready", "playing", "stage_complete"].includes(run.status);
  const online = friends.filter((friend) => friend.presence.status !== "offline").slice(0, 5);
  const foreground = scene && { color: scene.foreground };
  const muted = scene && { color: scene.muted };
  const accent = scene && { color: scene.accent };
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      style={styles.root}
    >
      <Panel>
        <View style={styles.row}><MaterialCommunityIcons name="crown-outline" size={24} color={scene?.accent ?? colors.goldBright} /><View style={styles.grow}><Text style={[styles.title, foreground]}>{rank || "Rookie"}</Text><Text style={[styles.meta, muted]}>{xp} XP</Text></View><Text style={[styles.coin, accent]}>{coins} coins</Text></View>
      </Panel>
      <Panel>
        <View style={styles.row}><MaterialCommunityIcons name="star-four-points" size={25} color={scene?.accent ?? colors.goldBright} /><View style={styles.grow}><Text style={[styles.title, foreground]}>{progress.stars} Club Stars</Text><Text style={[styles.meta, muted]}>Earned in Events</Text></View></View>
      </Panel>
      <Panel>
        <Text style={[styles.kicker, accent]}>{active ? "YOUR JOURNEY" : "CLUB EVENTS"}</Text>
        <Text style={[styles.challenge, foreground]}>{active ? run.event.name : "A new challenge every day"}</Text>
        {active && <><Text style={[styles.meta, muted]}>Stage {run.stageIndex + 1} of {run.event.stages.length}</Text><Progress value={run.stageIndex / run.event.stages.length * 100} /></>}
        <Pressable accessibilityRole="button" accessibilityLabel="View Events" onPress={() => router.push("/(tabs)/events")} style={{ minHeight: 44, justifyContent: "center" }}><Text style={[styles.viewAllText, foreground]}>VIEW EVENTS →</Text></Pressable>
      </Panel>
      <View style={[styles.friendsPanel, scene && { backgroundColor: scene.base[2], borderColor: scene.border, borderTopColor: scene.accent, borderRadius: scene.radius + 5 }]}>
        <View style={styles.friendsHead}><Text style={[styles.kicker, accent]}><Phrase label={"FRIENDS ONLINE"}/></Text><Text style={[styles.onlineCount, scene && { backgroundColor: scene.primary[1], color: scene.primaryInk, borderRadius: scene.radius }]}>{online.length}</Text></View>
        {online.length ? online.map((friend) => (
          <View key={friend.id} style={styles.friend}>
            <PlayerAvatar name={friend.displayName} url={friend.avatarUrl ?? friend.photoUrl} avatarId={friend.selectedAvatarId ?? friend.avatarId} size={27} online />
            <View style={styles.grow}><Text numberOfLines={1} style={[styles.friendName, foreground]}>{friend.displayName}</Text><Text style={[styles.friendStatus, accent]}>{friend.presence.status === "in_match" ? "In match" : "Online"}</Text></View>
          </View>
        )) : <Text style={[styles.empty, muted]}>Your online friends will appear here.</Text>}
        <Pressable accessibilityLabel="View all friends" onPress={onViewFriends} style={[styles.viewAll, scene && { backgroundColor: scene.base[1], borderColor: scene.border, borderRadius: scene.radius }]}><Text style={[styles.viewAllText, foreground]}>VIEW ALL</Text><MaterialCommunityIcons name="chevron-right" size={17} color={scene?.foreground ?? colors.ivory} /></Pressable>
      </View>
    </ScrollView>
  );
}

function Panel({ children }: { children: ReactNode }) {
  const scene = useSceneControls();
  return <View style={[styles.panel, scene && { backgroundColor: scene.base[2], borderColor: scene.border, borderTopColor: scene.accent, borderRadius: scene.radius + 5 }]}>{children}</View>;
}

function Progress({ value }: { value: number }) {
  const scene = useSceneControls();
  return <View style={[styles.track, scene && { backgroundColor: scene.base[0] }]}><View style={[styles.fill, { width: `${Math.max(0, Math.min(100, value))}%` }, scene && { backgroundColor: scene.accent }]} /></View>;
}

const styles = StyleSheet.create({
  root: { position: "absolute", zIndex: 55, left: 12, top: 92, bottom: 92, width: 176 },
  content: { gap: 7, paddingBottom: 4 },
  panel: { borderRadius: radius.lg, padding: 12, gap: 8, backgroundColor: "rgba(2,9,7,0.9)", borderWidth: 1, borderColor: "rgba(232,196,90,0.2)" },
  friendsPanel: { flex: 1, minHeight: 150, borderRadius: radius.lg, padding: 12, backgroundColor: "rgba(2,9,7,0.9)", borderWidth: 1, borderColor: "rgba(232,196,90,0.2)" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  grow: { flex: 1 },
  title: { color: colors.ivory, fontSize: 12, fontWeight: "700" },
  meta: { color: colors.ivoryMuted, fontSize: 10, marginTop: 2 },
  coin: { color: colors.goldBright, fontSize: 10, fontWeight: "700" },
  kicker: { color: colors.goldBright, fontSize: 10, fontWeight: "700", letterSpacing: 1.2 },
  challenge: { color: colors.ivory, fontSize: 11, fontWeight: "800" },
  reward: { color: colors.goldBright, fontSize: 10, fontWeight: "700" },
  track: { height: 5, borderRadius: 3, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.1)" },
  fill: { height: "100%", borderRadius: 3, backgroundColor: colors.emerald },
  friendsHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  onlineCount: { minWidth: 20, height: 20, borderRadius: 10, textAlign: "center", textAlignVertical: "center", color: colors.ink, backgroundColor: colors.emerald, fontSize: 10, fontWeight: "700" },
  friend: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  friendName: { color: colors.ivory, fontSize: 10, fontWeight: "800" },
  friendStatus: { color: colors.emerald, fontSize: 9, marginTop: 1 },
  empty: { color: colors.ivoryMuted, fontSize: 10, lineHeight: 13, marginTop: 8 },
  viewAll: { position: "absolute", left: 10, right: 10, bottom: 10, height: 34, borderRadius: 17, paddingHorizontal: 12, backgroundColor: "rgba(255,255,255,0.055)", borderWidth: 1, borderColor: "rgba(255,255,255,0.09)", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  viewAllText: { color: colors.ivory, fontSize: 10, fontWeight: "700" }
});
