import {PassEntry} from "@/components/PassEntry";
import {loadWorld} from "@/services/api";
import {useNativeAuthStore as useWorldAuth} from "@/store/authStore";
import {RANK_TIERS as tiers,rankTier as league,type WorldBoard} from "@getaway-cards/shared";
import {Phrase} from "@/store/language";
import {SeasonLink} from "@/components/SeasonLink";
import {RoyalLink} from "@/components/RoyalLink";
import { refreshTables, useTables } from "@/store/tableSession";
import { returnToTable } from "@/store/gameStore";
import { useCoinNotice } from "@/components/ui/CoinNotice";
import { DEFAULT_SETTINGS } from "@/game/defaultSettings";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { BotDifficulty, RoomVisibility, SocialPlayerProfile } from "@getaway-cards/shared";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { HomeHeader } from "@/components/home/HomeHeader";
import { HomeQuickActions, HomeSecondaryGrid } from "@/components/home/HomeDashboardPanels";
import { PlayOnlineHero } from "@/components/home/PlayOnlineHero";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { ArenaAmbient } from "@/components/ui/ArenaAmbient";
import { useHomeLobbyState } from "@/hooks/useHomeLobbyState";
import { useNativeGameStore } from "@/store/gameStore";
import { colors, radius } from "@/theme/tokens";


export function HomeScreen() {
  const coinsNotice = useCoinNotice();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  useFocusEffect(useCallback(() => {
    const game = useNativeGameStore.getState();
    if (game.localMatch) game.clearRoom();
    else if (game.roomState?.status === "playing" && game.roomState.players.some(p => p.isYou)) void game.quitMatch(true);
  }, []));
  const home = useHomeLobbyState();
  const { games, results } = useTables();
  const [historyOpen,showHistory]=useState(false);
  const tables=games.length ? games : home.activeGame ? [home.activeGame] : [];
  useFocusEffect(useCallback(()=>{
    if(home.offline) return;
    void refreshTables();
    const timer=setInterval(()=>void refreshTables(),5000);
    return ()=>clearInterval(timer);
  },[home.offline,home.activeGame?.roomCode]));
  const result = useNativeGameStore(s => s.awayResult);
  const dismissResult = () => useNativeGameStore.setState({ awayResult: undefined });
  const landscape = width > height;
  const portrait = !landscape;
  const compact = portrait || height < 520 || width < 1024;
  const [privateOpen, setPrivateOpen] = useState(false);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [roomCode, setRoomCode] = useState("");
  const [visibility, setVisibility] = useState<RoomVisibility>("private");
  const [players, setPlayers] = useState(4);
  const [difficulty, setDifficulty] = useState<BotDifficulty>("hard");
  const [waitingForFriendRoom, setWaitingForFriendRoom] = useState(false);
  const matching = home.connectionState === "matching";
  const busy = matching || home.connectionState === "connecting";
  const hapticsEnabled = home.preferences?.vibrationEnabled !== false;
  const registered = home.authStatus === "registered";
  const standings=useHomeStandings(registered&&!home.offline);
  const incomingInvite = home.pendingInvites.find((invite) => invite.recipient.id === home.profile?.id) ?? home.pendingInvites[0];

  useEffect(() => {
    if (!waitingForFriendRoom || !home.roomState) return;
    setWaitingForFriendRoom(false);
    setFriendsOpen(false);
    if (home.roomState.status === "playing") router.push("/match");
    else router.push("/lobby");
  }, [home.roomState, router, waitingForFriendRoom]);

  useEffect(() => {
    if (!home.gameError && !home.notice && !home.connectionMessage) return;
    const timer = setTimeout(home.clearMessage, 5_000);
    return () => clearTimeout(timer);
  }, [home.clearMessage, home.connectionMessage, home.gameError, home.notice]);

  const startOnline = async () => {
    if(tables.length>=2) await refreshTables();
    if(useTables.getState().games.length>=2) return useNativeGameStore.setState({error:"Two matches in progress. Rejoin either table or wait for one to finish before starting a third."});
    if (hapticsEnabled) await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push("/online-match" as never);
  };

  const rejoinMatch = async (code?:string) => {
    if (home.offline) return;
    if (hapticsEnabled) await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const ok = code ? await returnToTable(code).catch(()=>false) : await home.rejoinActiveGame();
    if (!ok) { void refreshTables(); if(!useNativeGameStore.getState().error) useNativeGameStore.setState({error:"Could not rejoin. Check your connection and try again."}); return; }
    const recovered = useNativeGameStore.getState().roomState;
    router.push(recovered?.status === "lobby" ? "/lobby" : "/match");
  };

  const startOfflineMatch = async () => {
    if (hapticsEnabled) await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (home.activeGame && !home.offline && !useNativeGameStore.getState().awaySeat) {
      const recovered = await home.rejoinActiveGame();
      if (recovered && !(await home.quitMatch(true))) return;
      else home.clearRoom();
      home.clearMessage();
    }
    router.push("/prepare" as never);
  };

  const claimReward = async () => {
    if (!home.dailyReward?.canClaim) return;
    const amount = await home.claimReward();
    coinsNotice.show(amount);

  };

  const joinPrivate = async (input=roomCode) => {
    const code = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length !== 6) {
      useNativeGameStore.setState({error:"Enter the six-character code shared by the host."});
      return;
    }
    if (hapticsEnabled) await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const ok = tables.some(g=>g.roomCode===code) ? await returnToTable(code) : await home.joinRoom(code);
    if (ok) {
      setPrivateOpen(false);
      setRoomCode("");
      router.push(useNativeGameStore.getState().roomState?.status==="playing"?"/match":"/lobby");
    }
  };

  const createPrivate = async () => {
    if (hapticsEnabled) await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const ok = await home.createRoom({ ...DEFAULT_SETTINGS, maxPlayers: players }, visibility);
    if (ok) {
      setPrivateOpen(false);
      router.push("/lobby");
    }
  };

  const startPractice = async () => {
    if (hapticsEnabled) await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPracticeOpen(false);
    router.push({pathname:"/prepare",params:{practice:"1", difficulty, players:String(players)}} as never);
  };

  const actOnFriend = (friend: SocialPlayerProfile) => {
    const joinable = friend.presence.joinable;
    Alert.alert(friend.displayName, presenceLabel(friend), [
      { text: "Cancel", style: "cancel" },
      ...(joinable ? [{ text: "Join table", onPress: () => { setWaitingForFriendRoom(true); home.joinFriend(friend.id); } }] : []),
      { text: "Invite", onPress: () => { setWaitingForFriendRoom(true); home.inviteFriend(friend.id); } }
    ]);
  };

  const mainContent = (
    <>
      <PlayOnlineHero
        compact={compact}
        activeRoomCode={tables[0]?.roomCode}
        matching={matching}
        offline={home.offline}
        publicRooms={home.rooms.length}
        onPlay={() => void startOnline()}
        onOffline={() => void startOfflineMatch()}
        onRejoin={() => void rejoinMatch()}
        onCancel={home.cancelMatchmaking}
        onInvite={() => setFriendsOpen(true)}
      />
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
        {!home.offline && tables.map(g=><Pressable key={g.roomCode} onPress={()=>void rejoinMatch(g.roomCode)} style={styles.tableAction}><MaterialCommunityIcons name="login" size={19} color="#79efd0"/><Text style={styles.tableLabel}>Rejoin {g.roomCode}</Text></Pressable>)}
        {!!results.length && <Pressable style={styles.tableAction} onPress={()=>showHistory(true)}><MaterialCommunityIcons name="trophy" size={18} color="#ffd677"/><Text style={styles.tableLabel}>Last results ({results.length})</Text></Pressable>}
      </View>
      <Modal transparent animationType="fade" visible={historyOpen} onRequestClose={()=>showHistory(false)}>
        <View style={{flex:1,backgroundColor:"#010915dc",justifyContent:"center",padding:24}}>
          <View style={{maxHeight:"92%",width:"100%",maxWidth:500,alignSelf:"center",backgroundColor:"#0a2031",borderRadius:20,padding:18,borderWidth:1,borderColor:"#b99758"}}>
            <Text style={{color:"#ffdb91",fontWeight:"900",fontSize:21}}>This session</Text>
            <ScrollView>{results.map(r=><View key={r.matchId} style={{paddingVertical:12,borderBottomWidth:1,borderColor:"#214358"}}>
              <Text style={styles.tableLabel}>{r.roomCode}   {new Date(r.finished).toLocaleTimeString()} {r.cost ? "   -"+r.cost+" coins":""}</Text>
              <Text style={{color:"#ade3dc",marginTop:5}}>{r.summary}</Text>
            </View>)}</ScrollView>
            <Pressable onPress={()=>showHistory(false)} style={styles.tableAction}><Text style={styles.tableLabel}><Phrase label={"Close"}/></Text></Pressable>
          </View>
        </View>
      </Modal>
      <RoyalLink/>
    <SeasonLink home/>
      <HomeSecondaryGrid
        compact={compact}
        portrait={portrait}
        reward={home.dailyReward}
        rewardLoading={home.rewardLoading}
        achievement={home.nextAchievement}
        registered={registered}
        onPrivate={() => setPrivateOpen(true)}
        onClaimReward={() => void claimReward()}
        onChallenges={() => router.push("/(tabs)/profile" as never)}
        onEvents={() => router.push("/(tabs)/events" as never)}
        onPractice={() => setPracticeOpen(true)}
      />
      {!compact && (
        <HomeQuickActions
          portrait={portrait}
          onPractice={() => setPracticeOpen(true)}
          onEvents={() => router.push("/(tabs)/events" as never)}
          onSocial={() => router.push("/(tabs)/social" as never)}
          onLeaderboard={() => router.push("/rankings" as never)}
        />
      )}
    </>
  );

  return (
    <SafeAreaView edges={landscape ? ["top", "right", "bottom"] : ["top", "left", "right", "bottom"]} style={styles.safe}>
      <LinearGradient pointerEvents="none" colors={["#0D3038", "#081D2A", "#050F19"]} locations={[0, 0.48, 1]} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: 0.52 }]}><ArenaAmbient /></View>
      <LinearGradient pointerEvents="none" colors={["rgba(115,237,215,0.045)", "rgba(96,205,223,0)", "rgba(249,199,100,0.035)"]} locations={[0, 0.6, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {coinsNotice.notice}
      <HomeHeader
        compact={compact}
        portrait={portrait}
        world={standings?.me}
        name={home.name}
        rank={home.rank}
        level={home.level}
        xp={home.xp}
        currentLevelXp={home.currentLevelXp}
        nextLevelXp={home.nextLevelXp}
        coins={home.coins}
        avatarUrl={home.profile?.photoUrl}
        avatarId={home.profile?.selectedAvatarId ?? home.guest?.avatarId}
        guest={!registered}
        socialBadge={home.friendsSnapshot.incomingRequests.length}
        notificationBadge={home.pendingInvites.length + (result ? 1 : 0)}
        onProfile={() => router.push("/(tabs)/profile" as never)}
        onSaveProgress={() => router.push("/auth" as never)}
        onSocial={() => router.push("/(tabs)/social" as never)}
        onNotifications={() => result&&results.length?showHistory(true):setFriendsOpen(true)}
        onSettings={() => router.push("/settings")}
      />

      {result && <View accessibilityRole="alert" style={[styles.inviteBanner, { position:"absolute", top: compact ? 68 : 90, left: 12, right: 12, zIndex: 20, elevation: 10, backgroundColor:"#123341" }]}>
        <MaterialCommunityIcons name="trophy-outline" size={24} color={colors.gold} />
        <View style={styles.grow}><Text style={styles.bannerTitle}>Match finished · {result.outcome}</Text><Text style={styles.bannerMeta}>{result.summary}</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss result" hitSlop={8} onPress={dismissResult} style={styles.bannerDecline}><MaterialCommunityIcons name="close" size={19} color={colors.ivory} /></Pressable>
      </View>}
      {incomingInvite && (
        <View style={styles.inviteBanner}>
          <PlayerAvatar name={incomingInvite.sender.displayName} url={incomingInvite.sender.avatarUrl} avatarId={incomingInvite.sender.selectedAvatarId ?? incomingInvite.sender.avatarId} size={32} online />
          <View style={styles.grow}><Text style={styles.bannerTitle}>{incomingInvite.sender.displayName} invited you</Text><Text style={styles.bannerMeta}>Join their private table</Text></View>
          <Pressable accessibilityLabel="Decline invitation" onPress={() => home.declineInvite(incomingInvite.id)} style={styles.bannerDecline}><MaterialCommunityIcons name="close" size={19} color={colors.ivory} /></Pressable>
          <Pressable accessibilityLabel="Accept invitation" onPress={() => { setWaitingForFriendRoom(true); home.acceptInvite(incomingInvite.id); }} style={styles.bannerAccept}><Text style={styles.bannerAcceptText}><Phrase label={"JOIN"}/></Text></Pressable>
        </View>
      )}

      {!privateOpen && !incomingInvite && (home.gameError || home.notice || home.connectionMessage) && (
        <Pressable accessibilityLabel="Dismiss connection message" onPress={home.clearMessage} style={[styles.notice, home.gameError && styles.noticeError]}>
          <MaterialCommunityIcons name={home.gameError ? "alert-circle-outline" : "information-outline"} size={17} color={home.gameError ? colors.danger : colors.emeraldSoft} />
          <Text numberOfLines={4} style={styles.noticeText}>{friendlyError(home.gameError ?? home.notice ?? home.connectionMessage)}</Text>
          <MaterialCommunityIcons name="close" size={17} color={colors.ivoryMuted} />
        </Pressable>
      )}

      <ScrollView contentContainerStyle={[styles.dashboard, compact && styles.dashboardCompact, landscape && height < 430 && styles.dashboardShort, portrait && styles.dashboardPortrait]} showsVerticalScrollIndicator={false}>
        {mainContent}
        <PassEntry place="home" name={home.name} offline={home.offline}/>
        {registered&&!home.offline&&<WorldProgress board={standings}/>}
        {!compact && <View style={styles.clubFooter}><MaterialCommunityIcons name="cards-spade" size={13} color={colors.gold} /><Text style={styles.clubFooterText}>BHABHI THULLA</Text><View style={styles.footerRule} /><Text style={styles.clubFooterText}>PLAY A GOOD HAND.</Text></View>}
      </ScrollView>

      <PrivateTableModal
        error={home.gameError}
        visible={privateOpen}
        busy={busy}
        offline={home.offline}
        roomCode={roomCode}
        players={players}
        visibility={visibility}
        rooms={home.rooms}
        onCode={setRoomCode}
        onPlayers={setPlayers}
        onVisibility={setVisibility}
        onClose={() => setPrivateOpen(false)}
        onJoin={() => void joinPrivate()}
        onCreate={() => void createPrivate()}
        onJoinRoom={(code) => {setRoomCode(code);void joinPrivate(code);}}
      />
      <PracticeModal visible={practiceOpen} busy={busy} offline={home.offline} players={players} difficulty={difficulty} onPlayers={setPlayers} onDifficulty={setDifficulty} onClose={() => setPracticeOpen(false)} onStart={() => void startPractice()} />
      <FriendsModal visible={friendsOpen} registered={registered} loading={home.friendsLoading || waitingForFriendRoom} friends={home.onlineFriends} onClose={() => setFriendsOpen(false)} onFriend={actOnFriend} onAll={() => { setFriendsOpen(false); router.push("/(tabs)/social" as never); }} />
    </SafeAreaView>
  );
}

function PrivateTableModal(props: {
  visible: boolean;
  busy: boolean;
  offline: boolean;
  roomCode: string;
  players: number;
  visibility: RoomVisibility;
  rooms: Array<{ roomCode: string; playerCount: number; maxPlayers: number }>;
  onCode: (value: string) => void;
  onPlayers: (value: number) => void;
  onVisibility: (value: RoomVisibility) => void;
  onClose: () => void;
  onJoin: () => void;
  onCreate: () => void;
  error?:string;
  onJoinRoom: (code: string) => void;
}) {
  return (
    <Sheet visible={props.visible} onClose={props.onClose}>
      <SheetHeader icon="shield-lock-outline" title="Private table" subtitle="Create a room or join with a code" onClose={props.onClose} />
      {props.offline ? <OfflineMessage /> : <>
        {!!props.error && <Text accessibilityRole="alert" style={{color:"#ffd094",fontWeight:"700"}}>{friendlyError(props.error)}</Text>}
        <Text style={styles.sheetLabel}><Phrase label={"JOIN WITH CODE"}/></Text>
        <View style={styles.joinRow}>
          <TextInput autoCapitalize="characters" autoCorrect={false} maxLength={6} onChangeText={(value) => props.onCode(value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="ABC123" placeholderTextColor="#7B9687" style={styles.codeInput} value={props.roomCode} />
          <Pressable accessibilityLabel="Join Room" disabled={props.busy} onPress={props.onJoin} style={styles.sheetPrimary}><Text style={styles.sheetPrimaryText}><Phrase label={"JOIN"}/></Text></Pressable>
        </View>
        {props.rooms.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.roomList}>{props.rooms.slice(0, 6).map((room) => <Pressable key={room.roomCode} onPress={() => props.onJoinRoom(room.roomCode)} style={styles.roomChip}><Text style={styles.roomChipCode}>{room.roomCode}</Text><Text style={styles.roomChipMeta}>{room.playerCount}/{room.maxPlayers}</Text></Pressable>)}</ScrollView>}
        <View style={styles.sheetDivider} />
        <View style={styles.sheetSplit}><View><Text style={styles.sheetLabel}><Phrase label={"HOST A TABLE"}/></Text><Text style={styles.sheetHint}><Phrase label={"Choose the table size"}/></Text></View><View style={styles.switchRow}><Text style={styles.switchText}>PUBLIC</Text><Switch value={props.visibility === "public"} onValueChange={(value) => props.onVisibility(value ? "public" : "private")} trackColor={{ false: "#26332d", true: colors.emerald }} thumbColor={colors.ivory} /></View></View>
        <View style={styles.choices}>{[2, 3, 4, 5, 6].map((count) => <Choice key={count} active={props.players === count} label={String(count)} onPress={() => props.onPlayers(count)} />)}</View>
        <Pressable accessibilityLabel="Create Room" disabled={props.busy} onPress={props.onCreate} style={[styles.widePrimary, props.busy && styles.disabled]}><MaterialCommunityIcons name="plus-circle-outline" size={20} color={colors.ink} /><Text style={styles.widePrimaryText}><Phrase label={"CREATE ROOM"}/></Text></Pressable>
      </>}
    </Sheet>
  );
}

function PracticeModal(props: { visible: boolean; busy: boolean; offline: boolean; players: number; difficulty: BotDifficulty; onPlayers: (value: number) => void; onDifficulty: (value: BotDifficulty) => void; onClose: () => void; onStart: () => void }) {
  return (
    <Sheet visible={props.visible} onClose={props.onClose}>
      <SheetHeader icon="robot-outline" title="Bot practice" subtitle="A relaxed table. Your rules, your pace." onClose={props.onClose} />
      <View style={styles.localReady}><MaterialCommunityIcons name="robot-happy-outline" size={20} color={colors.emerald} /><Text style={styles.localReadyText}>Bot practice works without an internet connection.</Text></View>
      <Text style={styles.sheetLabel}><Phrase label={"BOT DIFFICULTY"}/></Text>
      <View style={styles.choices}>{(["easy", "normal", "hard"] as const).map((item) => <Choice key={item} active={props.difficulty === item} label={item.toUpperCase()} onPress={() => props.onDifficulty(item)} />)}</View>
      <Text style={styles.sheetLabel}>PLAYERS</Text>
      <View style={styles.choices}>{[2, 3, 4, 5, 6].map((count) => <Choice key={count} active={props.players === count} label={String(count)} onPress={() => props.onPlayers(count)} />)}</View>
      <Pressable accessibilityLabel="Start Practice" disabled={props.busy} onPress={props.onStart} style={[styles.widePrimary, props.busy && styles.disabled]}><MaterialCommunityIcons name="play" size={20} color={colors.ink} /><Text style={styles.widePrimaryText}><Phrase label={"START PRACTICE"}/></Text></Pressable>
    </Sheet>
  );
}

function FriendsModal(props: { visible: boolean; registered: boolean; loading: boolean; friends: SocialPlayerProfile[]; onClose: () => void; onFriend: (friend: SocialPlayerProfile) => void; onAll: () => void }) {
  return (
    <Sheet visible={props.visible} onClose={props.onClose}>
      <SheetHeader icon="account-group-outline" title="Friends online" subtitle="Invite friends or join an open table" onClose={props.onClose} />
      {!props.registered ? <View style={styles.emptySheet}><MaterialCommunityIcons name="cloud-lock-outline" size={32} color={colors.goldBright} /><Text style={styles.emptyTitle}>Save your profile to use friends</Text><Text style={styles.sheetHint}>Google sign-in keeps your friends and invitations across devices.</Text></View> : props.friends.length ? <ScrollView style={styles.friendList}>{props.friends.map((friend) => <Pressable key={friend.id} onPress={() => props.onFriend(friend)} style={styles.friendRow}><PlayerAvatar name={friend.displayName} url={friend.avatarUrl ?? friend.photoUrl} avatarId={friend.selectedAvatarId ?? friend.avatarId} size={38} online /><View style={styles.grow}><Text style={styles.friendName}>{friend.displayName}</Text><Text style={styles.friendPresence}>{presenceLabel(friend)}</Text></View><MaterialCommunityIcons name={friend.presence.joinable ? "login" : "send-outline"} size={20} color={colors.emerald} /></Pressable>)}</ScrollView> : <View style={styles.emptySheet}><MaterialCommunityIcons name="account-clock-outline" size={34} color={colors.emeraldSoft} /><Text style={styles.emptyTitle}>No friends online right now</Text><Text style={styles.sheetHint}>Open Social to find players and manage requests.</Text></View>}
      <Pressable accessibilityLabel="Open Social" disabled={props.loading} onPress={props.onAll} style={[styles.wideOutline, props.loading && styles.disabled]}><Text style={styles.wideOutlineText}>{props.loading ? "CONNECTING…" : "OPEN SOCIAL"}</Text><MaterialCommunityIcons name="arrow-right" size={18} color={colors.ivory} /></Pressable>
    </Sheet>
  );
}

function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalRoot}>
        <Pressable accessibilityLabel="Close dialog" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={styles.sheet}><ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetContent}>{children}</ScrollView></View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function SheetHeader({ icon, title, subtitle, onClose }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; title: string; subtitle: string; onClose: () => void }) {
  return <View style={styles.sheetHeader}><View style={styles.sheetIcon}><MaterialCommunityIcons name={icon} size={25} color={colors.goldBright} /></View><View style={styles.grow}><Text style={styles.sheetTitle}>{title}</Text><Text style={styles.sheetHint}>{subtitle}</Text></View><Pressable accessibilityLabel="Close" onPress={onClose} style={styles.closeButton}><MaterialCommunityIcons name="close" size={22} color={colors.ivory} /></Pressable></View>;
}

function Choice({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }} onPress={onPress} style={({ pressed }) => [styles.choice, active && styles.choiceActive, pressed && { transform: [{ translateY: 1 }], opacity: 0.85 }]}><LinearGradient pointerEvents="none" colors={["rgba(255,255,255,0.14)", "rgba(255,255,255,0)"]} style={[StyleSheet.absoluteFill, { borderRadius: 8 }]} /><Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text></Pressable>;
}

function OfflineMessage() {
  return <View style={styles.offlineBox}><MaterialCommunityIcons name="wifi-off" size={20} color={colors.danger} /><View style={styles.grow}><Text style={styles.offlineTitle}><Phrase label={"No connection"}/></Text><Text style={styles.sheetHint}>Reconnect to start a server-validated table.</Text></View></View>;
}

function presenceLabel(friend: SocialPlayerProfile) {
  if (friend.presence.status === "in_match") return friend.presence.joinable ? "In match · Joinable" : "In match";
  if (friend.presence.status === "in_tournament") return "In tournament";
  if (friend.presence.status === "in_lobby" || friend.presence.status === "in_room") return friend.presence.joinable ? "At a joinable table" : "At a table";
  if (friend.presence.status === "away") return "Away";
  return "Online";
}

function friendlyError(value?: string) {
  if (!value) return "";
  if (value.toLowerCase().includes("reach") || value.toLowerCase().includes("network")) return "The game server is taking longer than expected. Check your connection and try again.";
  return value;
}

const styles = StyleSheet.create({
  tableAction:{minHeight:44,flexDirection:"row",gap:8,alignItems:"center",justifyContent:"center",paddingHorizontal:15,borderRadius:12,backgroundColor:"#114239",borderWidth:1,borderColor:"#528b76"},
  tableLabel:{color:"#fff2cd",fontWeight:"800",fontSize:14},
  safe: { flex: 1, backgroundColor: colors.ink },
  dashboard: { flexGrow: 1, width: "100%", maxWidth: 1500, alignSelf: "center", padding: 28, paddingTop: 10, gap: 18 },
  dashboardCompact: { padding: 16, paddingTop: 4, gap: 12 },
  dashboardShort: { padding: 12, paddingTop: 2, paddingBottom: 12, gap: 10 },
  dashboardPortrait: { padding: 16, gap: 14 },
  clubFooter: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 20, paddingHorizontal: 2 },
  clubFooterText: { color: "#7C96AA", fontSize: 8, fontWeight: "700", letterSpacing: 1.5 },
  footerRule: { flex: 1, height: 1, backgroundColor: "#243B50" },
  grow: { flex: 1, minWidth: 0 },
  inviteBanner: { position: "absolute", zIndex: 50, top: 91, alignSelf: "center", width: "92%", maxWidth: 540, minHeight: 53, padding: 8, borderRadius: 17, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#173B4D", borderWidth: 1, borderColor: colors.gold },
  bannerTitle: { color: colors.ivory, fontSize: 13, fontWeight: "700" },
  bannerMeta: { color: colors.ivoryMuted, fontSize: 11, marginTop: 2 },
  bannerDecline: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.whiteLine },
  bannerAccept: { height: 38, borderRadius: 12, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.emerald },
  bannerAcceptText: { color: colors.ink, fontSize: 9, fontWeight: "900" },
  notice: { position: "absolute", zIndex: 45, top: 91, alignSelf: "center", width: "74%", minHeight: 43, borderRadius: 14, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#173B4D", borderWidth: 1, borderColor: "rgba(56,226,159,0.34)" },
  noticeError: { borderColor: "rgba(239,108,132,0.5)" },
  noticeText: { flex: 1, color: colors.ivory, fontSize: 11, fontWeight: "500" },
  modalRoot: { flex: 1, alignItems: "center", justifyContent: "center", padding: 16, backgroundColor: "rgba(0,0,0,0.78)" },
  sheet: { width: "100%", maxWidth: 560, maxHeight: "90%", borderTopLeftRadius: 6, borderTopRightRadius: 24, borderBottomLeftRadius: 24, borderBottomRightRadius: 6, overflow: "hidden", backgroundColor: "#102635", borderWidth: 1, borderTopWidth: 2, borderTopColor: "#D9BA81", borderColor: "#617A80", shadowColor: "#000", shadowOpacity: 0.6, shadowRadius: 26, elevation: 24 },
  sheetContent: { padding: 22, gap: 14 },
  sheetHeader: { flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 2 },
  sheetIcon: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(232,196,90,0.11)" },
  sheetTitle: { color: colors.ivory, fontSize: 20, fontWeight: "900" },
  sheetHint: { color: colors.ivoryMuted, fontSize: 12, lineHeight: 17, marginTop: 2 },
  closeButton: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.05)", borderWidth: 1, borderColor: colors.whiteLine },
  sheetLabel: { color: colors.gold, fontSize: 10, fontWeight: "700", letterSpacing: 1.2, marginTop: 2 },
  joinRow: { minHeight: 50, flexDirection: "row", gap: 9 },
  codeInput: { flex: 1, minWidth: 0, borderRadius: 14, paddingHorizontal: 16, color: colors.ivory, fontSize: 18, fontWeight: "900", letterSpacing: 3, backgroundColor: "rgba(255,255,255,0.055)", borderWidth: 1, borderColor: colors.whiteLine },
  sheetPrimary: { width: 100, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.emerald },
  sheetPrimaryText: { color: colors.ink, fontSize: 11, fontWeight: "900" },
  roomList: { gap: 7 },
  roomChip: { minWidth: 90, minHeight: 47, borderRadius: 13, paddingHorizontal: 11, justifyContent: "center", backgroundColor: "rgba(255,255,255,0.045)", borderWidth: 1, borderColor: colors.whiteLine },
  roomChipCode: { color: colors.emeraldSoft, fontSize: 11, fontWeight: "900", letterSpacing: 1.2 },
  roomChipMeta: { color: colors.ivoryMuted, fontSize: 8, marginTop: 2 },
  sheetDivider: { height: 1, backgroundColor: colors.whiteLine, marginVertical: 2 },
  sheetSplit: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  switchText: { color: colors.ivoryMuted, fontSize: 8, fontWeight: "900" },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { minWidth: 52, minHeight: 44, borderTopLeftRadius: 4, borderTopRightRadius: 12, borderBottomLeftRadius: 12, borderBottomRightRadius: 4, paddingHorizontal: 13, alignItems: "center", justifyContent: "center", backgroundColor: "#1A3445", borderWidth: 1, borderBottomWidth: 3, borderColor: "#4B6A79" },
  choiceActive: { backgroundColor: "#493D28", borderColor: colors.gold, borderTopColor: "#FFEDBE" },
  choiceText: { color: colors.ivoryMuted, fontSize: 10, fontWeight: "900" },
  choiceTextActive: { color: colors.goldBright },
  widePrimary: { minHeight: 50, borderTopLeftRadius: 4, borderTopRightRadius: 15, borderBottomLeftRadius: 15, borderBottomRightRadius: 4, borderWidth: 1, borderBottomWidth: 4, borderColor: "#9E793F", borderTopColor: "#FFF1C8", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, backgroundColor: colors.gold },
  widePrimaryText: { color: colors.ink, fontSize: 11, fontWeight: "900", letterSpacing: 0.8 },
  wideOutline: { minHeight: 48, borderTopLeftRadius: 4, borderTopRightRadius: 15, borderBottomLeftRadius: 15, borderBottomRightRadius: 4, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderBottomWidth: 3, backgroundColor: "#1B3747", borderColor: "#52798A", borderTopColor: "#93B7C2" },
  wideOutlineText: { color: colors.ivory, fontSize: 10, fontWeight: "900" },
  localReady: { minHeight: 44, borderRadius: 14, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(56,226,159,0.08)", borderWidth: 1, borderColor: "rgba(56,226,159,0.25)" },
  localReadyText: { color: colors.emeraldSoft, fontSize: 9, fontWeight: "800" },
  offlineBox: { minHeight: 61, borderRadius: 15, padding: 11, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "rgba(239,108,132,0.08)", borderWidth: 1, borderColor: "rgba(239,108,132,0.3)" },
  offlineTitle: { color: colors.ivory, fontSize: 12, fontWeight: "900" },
  friendList: { maxHeight: 280 },
  friendRow: { minHeight: 58, borderBottomWidth: 1, borderBottomColor: colors.whiteLine, flexDirection: "row", alignItems: "center", gap: 10 },
  friendName: { color: colors.ivory, fontSize: 14, fontWeight: "700" },
  friendPresence: { color: colors.ivoryMuted, fontSize: 11, marginTop: 2 },
  emptySheet: { minHeight: 140, alignItems: "center", justifyContent: "center", gap: 7, paddingHorizontal: 24 },
  emptyTitle: { color: colors.ivory, fontSize: 14, fontWeight: "900", textAlign: "center" },
  disabled: { opacity: 0.45 }
});

function useHomeStandings(enabled:boolean){
 const token=useWorldAuth(s=>enabled?s.authToken:undefined);
 const [board,set]=useState<WorldBoard>();
 useFocusEffect(useCallback(()=>{
  let live=true;set(undefined);
  if(token)void loadWorld(token,{summary:"1"}).then(b=>{if(live)set(b)}).catch(()=>{});
  return ()=>{live=false}
 },[token]));
 return token?board:undefined;
}
function WorldProgress({board}:{board?:WorldBoard}){
 const router=useRouter();
 const stats=useWorldAuth(s=>s.profile?.stats);
 const me=board?.me;
 if(!me)return null;
 const tier=league(me.career),next=tiers.find(t=>t.min>me.career);
 return <Pressable onPress={()=>router.push("/rankings" as never)} style={{backgroundColor:"#0c2b3d",borderColor:tier.color,borderWidth:1,borderRadius:15,padding:12,flexDirection:"row",alignItems:"center",gap:12}}>
 <MaterialCommunityIcons name="earth" color={tier.color} size={25}/>
 <View style={{flex:1,gap:6}}><Text style={{color:tier.color,fontWeight:"900"}}>World #{me.world}   ·   {me.title||tier.name}   ·   {me.career} RP</Text>
 {stats&&<Text style={{fontSize:12,color:"#cae6eb"}}>{stats.gamesPlayed} games   ·   {stats.wins} wins   ·   Best streak {stats.bestWinStreak}</Text>}
 <View style={{height:4,borderRadius:2,backgroundColor:"#355468"}}><View style={{backgroundColor:tier.color,height:4,width:next?((me.career-tier.min)/(next.min-tier.min)*100)+"%" as `${number}%`:"100%"}}/></View></View>
 <Text style={{fontSize:12,color:"#ffe1a2"}}>{board.weekly||board.monthly?"Claim prize →":next?(next.min-me.career)+" to "+next.name+" ›":"Royal Champion"}</Text>
 </Pressable>
}
