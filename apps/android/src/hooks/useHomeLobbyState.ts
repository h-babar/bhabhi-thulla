import { useOfflineWallet } from "@/store/offlineWallet";
import type { PlayerAchievement, SocialPlayerProfile } from "@getaway-cards/shared";
import { useEffect, useMemo } from "react";
import { useNetInfo } from "@react-native-community/netinfo";

import { useNativeAuthStore } from "@/store/authStore";
import { useFriendsStore } from "@/store/friendsStore";
import { useNativeGameStore } from "@/store/gameStore";

const presenceOrder: Record<string, number> = {
  online: 5,
  in_lobby: 4,
  in_room: 3,
  in_match: 2,
  in_tournament: 2,
  away: 1,
  offline: 0
};

export function useHomeLobbyState() {
  const wallet = useOfflineWallet();
  const profile = useNativeAuthStore((state) => state.profile);
  const guest = useNativeAuthStore((state) => state.guest);
  const authStatus = useNativeAuthStore((state) => state.status);
  const authToken = useNativeAuthStore((state) => state.authToken);
  const dailyReward = useNativeAuthStore((state) => state.dailyReward);
  const rewardLoading = useNativeAuthStore((state) => state.loading);
  const authError = useNativeAuthStore((state) => state.error);
  const refreshReward = useNativeAuthStore((state) => state.refreshReward);
  const claimReward = useNativeAuthStore((state) => state.claimReward);

  const friendsSnapshot = useFriendsStore((state) => state.snapshot);
  const friendsLoading = useFriendsStore((state) => state.loading);
  const friendsError = useFriendsStore((state) => state.error);
  const authenticateFriends = useFriendsStore((state) => state.authenticate);
  const refreshFriends = useFriendsStore((state) => state.refresh);
  const inviteFriend = useFriendsStore((state) => state.invite);
  const acceptInvite = useFriendsStore((state) => state.acceptInvite);
  const declineInvite = useFriendsStore((state) => state.declineInvite);

  const roomState = useNativeGameStore((state) => state.roomState);
  const activeRoomCode = useNativeGameStore((state) => state.activeRoomCode);
  const activeGame = useNativeGameStore((state) => state.activeGame);
  const connectionState = useNativeGameStore((state) => state.connectionState);
  const connectionMessage = useNativeGameStore((state) => state.connectionMessage);
  const notice = useNativeGameStore((state) => state.notice);
  const gameError = useNativeGameStore((state) => state.error);
  const rooms = useNativeGameStore((state) => state.rooms);
  const refreshRooms = useNativeGameStore((state) => state.refreshRooms);
  const findActiveGame = useNativeGameStore((state) => state.findActiveGame);
  const quickPlay = useNativeGameStore((state) => state.quickPlay);
  const cancelMatchmaking = useNativeGameStore((state) => state.cancelMatchmaking);
  const rejoinActiveGame = useNativeGameStore((state) => state.rejoinActiveGame);
  const joinRoom = useNativeGameStore((state) => state.joinRoom);
  const createRoom = useNativeGameStore((state) => state.createRoom);
  const playWithBots = useNativeGameStore((state) => state.playWithBots);
  const quitMatch = useNativeGameStore((state) => state.quitMatch);
  const clearRoom = useNativeGameStore((state) => state.clearRoom);
  const clearMessage = useNativeGameStore((state) => state.clearMessage);
  const netInfo = useNetInfo();
  const offline = netInfo.isConnected === false || connectionState === "offline";

  useEffect(() => {
    void refreshReward();
  }, [refreshReward]);

  useEffect(() => {
    if (offline) return;
    void refreshRooms();
    void findActiveGame();
  }, [findActiveGame, offline, refreshRooms]);

  useEffect(() => {
    if (!authToken) return;
    authenticateFriends(authToken);
  }, [authToken, authenticateFriends]);

  const onlineFriends = useMemo(
    () => friendsSnapshot.friends
      .filter((friend) => friend.presence.status !== "offline")
      .sort((left, right) => {
        const order = (presenceOrder[right.presence.status] ?? 0) - (presenceOrder[left.presence.status] ?? 0);
        return order || left.displayName.localeCompare(right.displayName);
      }),
    [friendsSnapshot.friends]
  );
  const pendingInvites = useMemo(
    () => friendsSnapshot.gameInvites.filter((invite) => invite.status === "pending" && invite.expiresAt > Date.now()),
    [friendsSnapshot.gameInvites]
  );

  const name = profile?.displayName ?? guest?.displayName ?? "Player";
  const level = profile?.level ?? 1;
  const xp = profile?.xp ?? 0;
  const currentLevelXp = Math.max(0, xp - Math.pow(level - 1, 2) * 140);
  const nextLevelXp = Math.max(140, (Math.pow(level, 2) - Math.pow(level - 1, 2)) * 140);
  const nextAchievement: PlayerAchievement | undefined = profile?.achievements.find((achievement) => !achievement.unlockedAt);

  return {
    profile,
    guest,
    authStatus,
    authToken,
    name,
    rank: profile?.rank ?? "Rookie",
    level,
    xp,
    currentLevelXp,
    nextLevelXp,
    coins: (profile?.coins ?? guest?.coins ?? 0) + (wallet?.coins ?? 0),
    stats: profile?.stats ?? guest?.stats,
    preferences: profile?.preferences ?? guest?.preferences,
    nextAchievement,
    dailyReward,
    rewardLoading,
    authError,
    claimReward,
    refreshReward,
    friendsSnapshot,
    onlineFriends: onlineFriends as SocialPlayerProfile[],
    pendingInvites,
    friendsLoading,
    friendsError,
    refreshFriends,
    inviteFriend,
    acceptInvite,
    declineInvite,
    roomState,
    activeRoomCode,
    activeGame,
    connectionState,
    connectionMessage,
    notice,
    gameError,
    rooms,
    offline,
    quickPlay,
    cancelMatchmaking,
    rejoinActiveGame,
    joinRoom,
    createRoom,
    playWithBots,
    quitMatch,
    clearRoom,
    clearMessage,
    joinFriend: useFriendsStore.getState().join
  };
}
