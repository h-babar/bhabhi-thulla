import { MaterialCommunityIcons } from "@expo/vector-icons";
import { isCardPlayableForState, type Card, type PublicGameState, type ReactionMessage } from "@getaway-cards/shared";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Share as NativeShare,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GameHUD } from "@/components/game/GameHUD";
import { LandscapeActionBar } from "@/components/game/LandscapeActionBar";
import { LandscapeGameTable } from "@/components/game/LandscapeGameTable";
import { MatchAudio } from "@/components/game/MatchAudio";
import { MatchSoundEffects } from "@/components/game/MatchSoundEffects";
import { ProgressSidebar } from "@/components/game/ProgressSidebar";
import { ReactionTray } from "@/components/game/ReactionTray";
import { TableThemeSelector } from "@/components/game/TableThemeSelector";
import { VoiceDock } from "@/components/game/VoiceDock";
import { useMatchLifecycle } from "@/hooks/useMatchLifecycle";
import { useNativeVoice } from "@/hooks/useNativeVoice";
import { useNativeAuthStore } from "@/store/authStore";
import { useAppearanceStore } from "@/store/appearanceStore";
import { useFriendsStore } from "@/store/friendsStore";
import { useNativeGameStore } from "@/store/gameStore";
import { getTableTheme } from "@/theme/gameAppearance";
import { colors, radius, touchTarget, type } from "@/theme/tokens";

export function MatchScreen() {
  useMatchLifecycle();
  const router = useRouter();
  const { practice } = useLocalSearchParams<{ practice?: string }>();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const roomState = useNativeGameStore((state) => state.roomState);
  const playerId = useNativeGameStore((state) => state.playerId);
  const hand = useNativeGameStore((state) => state.hand);
  const selectedCardId = useNativeGameStore((state) => state.selectedCardId);
  const connectionState = useNativeGameStore((state) => state.connectionState);
  const connectionMessage = useNativeGameStore((state) => state.connectionMessage);
  const lastThulla = useNativeGameStore((state) => state.lastThulla);
  const profile = useNativeAuthStore((state) => state.profile);
  const guest = useNativeAuthStore((state) => state.guest);
  const updateProfile = useNativeAuthStore((state) => state.updateProfile);
  const updateGuestPreferences = useNativeAuthStore((state) => state.updateGuestPreferences);
  const currentTheme = useAppearanceStore((state) => state.tableThemeId);
  const cardFaceTheme = useAppearanceStore((state) => state.cardFaceThemeId);
  const cardBackTheme = useAppearanceStore((state) => state.cardBackThemeId);
  const effectsQuality = useAppearanceStore((state) => state.effectsQuality);
  const setTableTheme = useAppearanceStore((state) => state.setTableTheme);
  const friends = useFriendsStore((state) => state.snapshot.friends);
  const selectCard = useNativeGameStore((state) => state.selectCard);
  const sortHand = useNativeGameStore((state) => state.sortHand);
  const playSelected = useNativeGameStore((state) => state.playSelected);
  const playCard = useNativeGameStore((state) => state.playCard);
  const quitMatch = useNativeGameStore((state) => state.quitMatch);
  const clearRoom = useNativeGameStore((state) => state.clearRoom);
  const sendChat = useNativeGameStore((state) => state.sendChat);
  const sendReaction = useNativeGameStore((state) => state.sendReaction);
  const takeNextPlayerCards = useNativeGameStore((state) => state.takeNextPlayerCards);
  const setAutoPlay = useNativeGameStore((state) => state.setAutoPlay);
  const takeControl = useNativeGameStore((state) => state.takeControl);
  const clearThulla = useNativeGameStore((state) => state.clearThulla);
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [socialOpen, setSocialOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [chatBody, setChatBody] = useState("");
  const [tutorialVisible, setTutorialVisible] = useState(practice === "1");
  const [visibleReaction, setVisibleReaction] = useState<ReactionMessage>();
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState<string>();
  const state = roomState;
  const voice = useNativeVoice(state?.roomCode, playerId, Boolean(state?.settings.voiceEnabled));

  useEffect(() => {
    if (state?.status === "game_over") router.replace("/results");
  }, [router, state?.status]);
  useEffect(() => {
    if (!menuOpen) return;
    const timer = setTimeout(() => setMenuOpen(false), 5_000);
    return () => clearTimeout(timer);
  }, [menuOpen]);
  useEffect(() => {
    if (!themeOpen) return;
    const timer = setTimeout(() => setThemeOpen(false), 10_000);
    return () => clearTimeout(timer);
  }, [currentTheme, themeOpen]);
  useEffect(() => {
    if (!lastThulla) return;
    const timer = setTimeout(clearThulla, 1_800);
    return () => clearTimeout(timer);
  }, [clearThulla, lastThulla]);
  useEffect(() => {
    const latest = [...(state?.reactions ?? [])].sort((left, right) => right.at - left.at)[0];
    if (!latest) {
      setVisibleReaction(undefined);
      return;
    }
    const remaining = 3_000 - (Date.now() - latest.at);
    if (remaining <= 0) {
      setVisibleReaction(undefined);
      return;
    }
    setVisibleReaction(latest);
    const timer = setTimeout(() => setVisibleReaction(undefined), remaining);
    return () => clearTimeout(timer);
  }, [state?.reactions]);

  if (!state) {
    return <View style={styles.screen}><View style={styles.emptyMatch}><Text style={styles.emptyTitle}>No active table</Text><Pressable onPress={() => router.replace("/(tabs)/play")} style={styles.emptyButton}><Text style={styles.emptyButtonText}>RETURN TO PLAY</Text></Pressable></View></View>;
  }

  const preferences = profile?.preferences ?? guest?.preferences;
  const activePlayer = state.players.find((candidate) => candidate.id === state.activePlayerId);
  const localPlayer = state.players.find((candidate) => candidate.isYou);
  const selectedCard = hand.find((card) => card.id === selectedCardId);
  const isYourTurn = state.activePlayerId === localPlayer?.id;
  const autoPlayActive = Boolean(localPlayer?.autoPlayEnabled || localPlayer?.controlState === "auto-play" || localPlayer?.controlState === "temporary-bot");
  const compact = height < 500 || width < 980;
  const showSidebar = width >= 1120 && height >= 620;
  const tableTop = insets.top + (compact ? 57 : 96);
  const tableBottom = insets.bottom + (compact ? 54 : 116);
  const tableLeft = insets.left + (showSidebar ? 194 : 12);
  const tableRight = insets.right + 12;
  const tableWidth = Math.max(320, width - tableLeft - tableRight);
  const tableHeight = Math.max(245, height - tableTop - tableBottom);
  const visualTheme = getTableTheme(currentTheme);
  const stats = profile?.stats ?? guest?.stats;
  const thullaReceiver = lastThulla
    ? state.players.find((player) => player.id === lastThulla.receiverPlayerId)
    : undefined;
  const firstPlayable = hand.find((card) => isYourTurn && isCardPlayableForState(state, hand, card));

  const exit = () => {
    setMenuOpen(false);
    setLeaveError(undefined);
    setLeaveOpen(true);
  };

  const confirmLeave = async (replaceWithBot: boolean) => {
    if (leaving) return;
    setLeaving(true);
    setLeaveError(undefined);
    const ok = await quitMatch(replaceWithBot);
    setLeaving(false);
    if (!ok) {
      setLeaveError(useNativeGameStore.getState().error ?? "The server did not confirm that you left the table.");
      return;
    }
    setLeaveOpen(false);
    router.replace("/(tabs)");
  };

  const leaveLocally = () => {
    clearRoom();
    setLeaveOpen(false);
    router.replace("/(tabs)");
  };

  const play = async () => {
    if (!selectedCard) return;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await playSelected();
  };

  const toggleVoice = () => {
    if (voice.status === "off" || voice.status === "error") void voice.start();
    else voice.toggleMute();
  };

  const shareTable = () => void NativeShare.share({
    title: "Join my Bhabhi Thulla table",
    message: `Join my Bhabhi Thulla table with room code ${state.roomCode}: https://bhabhi-thulla-alpha.vercel.app/join/${state.roomCode}`
  });

  const chooseTheme = (tableTheme: string) => {
    setTableTheme(tableTheme);
    if (profile) void updateProfile({ preferences: { tableTheme } });
    else updateGuestPreferences({ tableTheme });
  };

  return (
    <View style={styles.screen}>
      <LinearGradient colors={visualTheme.environment} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[styles.loungeGlow, styles.loungeGlowLeft]} />
      <View style={[styles.loungeGlow, styles.loungeGlowCenter]} />
      <View style={[styles.loungeGlow, styles.loungeGlowRight]} />
      <View style={styles.floorShade} />
      {preferences && <MatchAudio state={state} preferences={preferences} ducked={Boolean(lastThulla) || voice.status === "connected"} />}
      {preferences && <MatchSoundEffects state={state} localPlayerId={localPlayer?.id} lastThulla={lastThulla} preferences={preferences} />}

      <View style={[styles.tablePosition, { left: tableLeft, top: tableTop, width: tableWidth, height: tableHeight }]}>
        <LandscapeGameTable
          state={state}
          hand={hand}
          width={tableWidth}
          height={tableHeight}
          selectedCardId={selectedCardId}
          themeId={currentTheme}
          cardFaceId={cardFaceTheme}
          cardBackId={cardBackTheme}
          effectsQuality={effectsQuality}
          onSelectCard={selectCard}
          onDoublePlayCard={(cardId) => void playCard(cardId)}
        />
      </View>

      <GameHUD
        roomCode={state.roomCode}
        round={state.round}
        rounds={Math.max(1, state.settings.targetScore)}
        trickCount={state.trick.length}
        playerCount={state.players.length}
        turnDeadline={state.turnDeadline}
        activeName={activePlayer?.username ?? "Player"}
        isYourTurn={isYourTurn}
        compact={compact}
        profileName={localPlayer?.username ?? profile?.displayName ?? guest?.displayName ?? "Player"}
        profileUrl={localPlayer?.avatarUrl ?? profile?.photoUrl}
        profileAvatarId={localPlayer?.avatar ?? profile?.selectedAvatarId ?? guest?.avatarId}
        voiceEnabled={state.settings.voiceEnabled}
        voiceActive={voice.status === "connected" || voice.status === "muted"}
        voiceMuted={voice.status === "muted"}
        chatUnread={state.chatMessages.length > 0}
        onMenu={() => setMenuOpen((open) => !open)}
        onRules={() => router.push("/rules" as never)}
        onShare={shareTable}
        onChat={() => setChatOpen(true)}
        onVoice={toggleVoice}
        onProfile={() => router.push("/(tabs)/profile" as never)}
      />

      {showSidebar && (
        <ProgressSidebar
          rank={profile?.rank ?? "Rookie"}
          xp={profile?.xp ?? (stats?.gamesPlayed ?? 0) * 35}
          coins={profile?.coins ?? guest?.coins ?? 0}
          wins={stats?.wins ?? 0}
          rewardProgress={(stats?.gamesPlayed ?? 0) % 4}
          friends={friends}
          onViewFriends={() => router.push({ pathname: "/(tabs)/social", params: { fromMatch: "1" } } as never)}
        />
      )}

      {themeOpen && <TableThemeSelector selected={currentTheme} onSelect={chooseTheme} onClose={() => setThemeOpen(false)} />}

      <LandscapeActionBar
        compact={compact}
        isYourTurn={isYourTurn}
        canPlay={Boolean(selectedCard && isYourTurn)}
        autoPlayActive={autoPlayActive}
        onSort={sortHand}
        onGroup={sortHand}
        onPlay={() => void play()}
        onAutoPlay={() => void setAutoPlay(true)}
        onHint={() => firstPlayable && selectCard(firstPlayable.id)}
        onTakeControl={() => void takeControl()}
        onMore={() => setMenuOpen((open) => !open)}
      />

      <ReactionTray compact={compact} onReact={(reaction) => void sendReaction(reaction)} />
      {!compact && (
        <VoiceDock status={voice.status} enabled={state.settings.voiceEnabled} onVoice={toggleVoice} onMuteAll={voice.muteAll} onChat={() => setChatOpen(true)} onSettings={() => router.push("/settings")} />
      )}

      {menuOpen && (
        <View style={[styles.quickMenu, { right: insets.right + 10, top: insets.top + (compact ? 54 : 72) }]}>
          {!compact && <QuickMenuRow icon="sort" label="Sort hand" onPress={sortHand} />}
          <QuickMenuRow icon="book-open-variant" label="Rules" onPress={() => { setMenuOpen(false); router.push("/rules" as never); }} />
          <QuickMenuRow icon="palette-outline" label="Table theme" onPress={() => { setThemeOpen((open) => !open); setMenuOpen(false); }} />
          {!showSidebar && <QuickMenuRow icon="account-group-outline" label="Social & progress" onPress={() => { setSocialOpen(true); setMenuOpen(false); }} />}
          <QuickMenuRow icon="cog-outline" label="Settings" onPress={() => { setMenuOpen(false); router.push("/settings"); }} />
          <QuickMenuRow icon="robot-outline" label="Auto play" onPress={() => void setAutoPlay(true)} />
          <QuickMenuRow icon="hand-back-left-outline" label="Take next cards" onPress={() => void takeNextPlayerCards()} />
          <QuickMenuRow danger icon="exit-to-app" label="Leave table" onPress={exit} />
        </View>
      )}

      {(connectionState === "reconnecting" || connectionState === "offline" || connectionState === "error") && (
        <View style={[styles.connectionBanner, { top: insets.top + (compact ? 57 : 76) }]}><MaterialCommunityIcons name={connectionState === "offline" ? "wifi-off" : "cloud-sync-outline"} size={18} color={connectionState === "error" ? colors.danger : colors.goldBright} /><Text style={styles.connectionText}>{connectionMessage ?? "Reconnecting..."}</Text></View>
      )}
      {voice.error && <View style={[styles.connectionBanner, { top: insets.top + (compact ? 99 : 118) }]}><MaterialCommunityIcons name="microphone-off" size={18} color={colors.danger} /><Text style={styles.connectionText}>{voice.error}</Text></View>}

      {lastThulla && thullaReceiver && <View style={styles.thullaMoment}><Text style={styles.thullaEyebrow}>THULLA!</Text><Text style={styles.thullaName}>{thullaReceiver.username} takes the trick</Text></View>}
      {visibleReaction && <View pointerEvents="none" style={styles.reactionBurst}><Text style={styles.reactionBurstEmoji}>{visibleReaction.emoji}</Text><Text numberOfLines={1} style={styles.reactionBurstName}>{visibleReaction.username}</Text></View>}

      {tutorialVisible && (
        <View style={[styles.tutorial, { left: insets.left + 14, bottom: insets.bottom + (compact ? 54 : 96) }]}>
          <View style={styles.tutorialIcon}><MaterialCommunityIcons name="school-outline" size={22} color={colors.ink} /></View>
          <View style={styles.tutorialCopy}><Text style={styles.tutorialLabel}>PRACTICE COACH</Text><Text style={styles.tutorialTitle}>{practiceHint(state, hand, isYourTurn)}</Text></View>
          <Pressable accessibilityLabel="Hide tutorial" onPress={() => setTutorialVisible(false)} style={styles.tutorialClose}><MaterialCommunityIcons name="close" size={18} color={colors.ivory} /></Pressable>
        </View>
      )}

      <Modal animationType="fade" transparent visible={socialOpen} onRequestClose={() => setSocialOpen(false)}>
        <Pressable style={styles.socialShade} onPress={() => setSocialOpen(false)}>
          <ProgressSidebar rank={profile?.rank ?? "Rookie"} xp={profile?.xp ?? (stats?.gamesPlayed ?? 0) * 35} coins={profile?.coins ?? guest?.coins ?? 0} wins={stats?.wins ?? 0} rewardProgress={(stats?.gamesPlayed ?? 0) % 4} friends={friends} onViewFriends={() => { setSocialOpen(false); router.push({ pathname: "/(tabs)/social", params: { fromMatch: "1" } } as never); }} />
        </Pressable>
      </Modal>

      <Modal animationType="slide" transparent visible={chatOpen} onRequestClose={() => setChatOpen(false)}>
        <Pressable style={styles.modalShade} onPress={() => setChatOpen(false)}>
          <Pressable style={[styles.chatPanel, { paddingBottom: insets.bottom + 12 }]} onPress={() => undefined}>
            <View style={styles.chatHeader}><View><Text style={styles.microLabel}>TABLE CHAT</Text><Text style={styles.chatTitle}>Friends at the table</Text></View><Pressable onPress={() => setChatOpen(false)} style={styles.closeButton}><MaterialCommunityIcons name="close" size={22} color={colors.ivory} /></Pressable></View>
            <View style={styles.reactions}>{["👍", "🔥", "😮", "😂", "🎯", "🎉"].map((emoji) => <Pressable key={emoji} onPress={() => void sendReaction(emoji)} style={styles.reaction}><Text style={styles.reactionText}>{emoji}</Text></Pressable>)}</View>
            {voice.status !== "off" && <View style={styles.voicePanel}><View style={styles.voicePanelHead}><View><Text style={styles.microLabel}>LIVE VOICE</Text><Text style={styles.voiceStatus}>{voice.status === "muted" ? "Your microphone is muted" : `${voice.participants.length} connected`}</Text></View><Pressable onPress={voice.muteAll} style={styles.voiceAll}><MaterialCommunityIcons name="volume-mute" size={18} color={colors.ivory} /><Text style={styles.voiceAllText}>MUTE ALL</Text></Pressable></View></View>}
            <ScrollView style={styles.messages} contentContainerStyle={styles.messageContent}>{state.chatMessages.length ? state.chatMessages.map((message) => <View key={message.id} style={styles.message}><Text style={styles.messageName}>{message.username}</Text><Text style={styles.messageBody}>{message.body}</Text></View>) : <Text style={styles.noMessages}>Chat is ready. Say hello.</Text>}</ScrollView>
            <View style={styles.composer}><TextInput maxLength={180} onChangeText={setChatBody} placeholder="Message the table" placeholderTextColor="#78857f" style={styles.composerInput} value={chatBody} /><Pressable onPress={() => { const body = chatBody.trim(); if (!body) return; setChatBody(""); void sendChat(body); }} style={styles.send}><MaterialCommunityIcons name="send" size={21} color={colors.ink} /></Pressable></View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal animationType="fade" transparent visible={leaveOpen} onRequestClose={() => !leaving && setLeaveOpen(false)}>
        <Pressable style={styles.confirmShade} onPress={() => !leaving && setLeaveOpen(false)}>
          <Pressable accessibilityRole="alert" style={styles.confirmCard} onPress={() => undefined}>
            <View style={styles.confirmIcon}><MaterialCommunityIcons name="exit-to-app" size={27} color={colors.danger} /></View>
            <Text style={styles.confirmEyebrow}>LEAVE TABLE</Text>
            <Text style={styles.confirmTitle}>What should happen to your seat?</Text>
            <Text style={styles.confirmBody}>A temporary bot can protect your cards, or you can leave the room completely.</Text>
            {leaveError && <Text style={styles.confirmError}>{leaveError}</Text>}
            <View style={styles.confirmActions}>
              <Pressable disabled={leaving} onPress={() => void confirmLeave(true)} style={[styles.confirmSecondary, leaving && styles.confirmDisabled]}><Text style={styles.confirmSecondaryText}>USE TEMPORARY BOT</Text></Pressable>
              <Pressable disabled={leaving} onPress={() => void confirmLeave(false)} style={[styles.confirmDanger, leaving && styles.confirmDisabled]}><Text style={styles.confirmDangerText}>{leaving ? "LEAVING..." : "LEAVE TABLE"}</Text></Pressable>
            </View>
            {leaveError && <Pressable onPress={leaveLocally} style={styles.leaveLocal}><Text style={styles.leaveLocalText}>EXIT THIS DEVICE ANYWAY</Text></Pressable>}
            <Pressable disabled={leaving} onPress={() => setLeaveOpen(false)} style={styles.confirmCancel}><Text style={styles.confirmCancelText}>STAY AT TABLE</Text></Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function QuickMenuRow({ icon, label, danger = false, onPress }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; danger?: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={styles.quickMenuRow}><MaterialCommunityIcons name={icon} size={20} color={danger ? colors.danger : colors.ivory} /><Text style={[styles.quickMenuText, danger && { color: colors.danger }]}>{label}</Text></Pressable>;
}

function practiceHint(state: PublicGameState, hand: Card[], isYourTurn: boolean): string {
  if (state.openingLeadRequired) return hand.some((card) => card.rank === "A" && card.suit === "spades") ? "Open with your Ace of Spades." : "The Ace of Spades holder opens.";
  if (!isYourTurn) return "Watch the led suit and plan your response.";
  if (!state.leadSuit) return "Lead from a short suit to improve your escape.";
  if (hand.some((card) => card.suit === state.leadSuit)) return `Follow ${state.leadSuit}.`;
  return `You are void in ${state.leadSuit}. Choose the Dhulla carefully.`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink, overflow: "hidden" },
  emptyMatch: { flex: 1, alignItems: "center", justifyContent: "center", gap: 18 },
  emptyTitle: { color: colors.ivory, fontSize: 25, fontWeight: "900" },
  emptyButton: { height: 50, paddingHorizontal: 24, borderRadius: 25, backgroundColor: colors.emerald, alignItems: "center", justifyContent: "center" },
  emptyButtonText: { color: colors.ink, fontWeight: "900" },
  loungeGlow: { position: "absolute", borderRadius: 999, opacity: 0.14 },
  loungeGlowLeft: { left: -120, top: -140, width: 430, height: 430, backgroundColor: "#d78b27" },
  loungeGlowCenter: { left: "39%", top: -260, width: 340, height: 460, backgroundColor: "#ffbf56", opacity: 0.1 },
  loungeGlowRight: { right: -150, bottom: -180, width: 480, height: 480, backgroundColor: "#b57327", opacity: 0.11 },
  floorShade: { position: "absolute", left: "12%", right: "12%", bottom: -130, height: 240, borderRadius: 999, backgroundColor: "rgba(0,0,0,0.58)" },
  tablePosition: { position: "absolute" },
  quickMenu: { position: "absolute", zIndex: 100, width: 190, padding: 7, borderRadius: radius.lg, backgroundColor: "rgba(2,10,7,0.98)", borderWidth: 1, borderColor: "rgba(232,196,90,0.3)", shadowColor: "#000", shadowOpacity: 0.55, shadowRadius: 16, elevation: 18 },
  quickMenuRow: { minHeight: touchTarget, borderRadius: radius.md, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  quickMenuText: { color: colors.ivory, fontSize: 12, fontWeight: "800" },
  connectionBanner: { position: "absolute", zIndex: 110, alignSelf: "center", minHeight: 38, maxWidth: "68%", borderRadius: radius.pill, backgroundColor: "rgba(8,12,10,0.97)", borderWidth: 1, borderColor: colors.line, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", gap: 9 },
  connectionText: { color: colors.ivory, fontSize: 11, fontWeight: "800" },
  thullaMoment: { position: "absolute", alignSelf: "center", top: "39%", zIndex: 120, minWidth: 210, paddingHorizontal: 24, paddingVertical: 12, borderRadius: radius.pill, backgroundColor: "rgba(2,8,6,0.96)", borderWidth: 2, borderColor: colors.gold, alignItems: "center", shadowColor: colors.gold, shadowOpacity: 0.7, shadowRadius: 18 },
  thullaEyebrow: { color: colors.goldBright, fontSize: 20, fontWeight: "900", letterSpacing: 2 },
  thullaName: { color: colors.ivory, fontSize: 12, fontWeight: "800" },
  reactionBurst: { position: "absolute", zIndex: 119, right: "22%", top: "24%", minWidth: 100, minHeight: 58, borderRadius: 21, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: "rgba(239,249,244,0.96)", borderWidth: 1, borderColor: "rgba(56,226,159,0.45)", alignItems: "center", justifyContent: "center", shadowColor: colors.emerald, shadowOpacity: 0.4, shadowRadius: 12, elevation: 12 },
  reactionBurstEmoji: { fontSize: 23 },
  reactionBurstName: { color: colors.ink, fontSize: 8, fontWeight: "900", marginTop: 2, maxWidth: 92 },
  tutorial: { position: "absolute", zIndex: 105, width: 330, minHeight: 66, borderRadius: 19, backgroundColor: "rgba(2,12,8,0.97)", borderWidth: 1, borderColor: colors.emerald, padding: 10, flexDirection: "row", alignItems: "center", gap: 10, shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 16, elevation: 16 },
  tutorialIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  tutorialCopy: { flex: 1 },
  tutorialLabel: { ...type.label, color: colors.goldBright, fontSize: 7 },
  tutorialTitle: { color: colors.ivory, fontSize: 11, fontWeight: "900", marginTop: 2 },
  tutorialClose: { width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.07)", alignItems: "center", justifyContent: "center" },
  socialShade: { flex: 1, backgroundColor: "rgba(0,0,0,0.58)" },
  modalShade: { flex: 1, backgroundColor: "rgba(0,0,0,0.58)", justifyContent: "flex-end" },
  confirmShade: { flex: 1, backgroundColor: "rgba(0,0,0,0.72)", alignItems: "center", justifyContent: "center", padding: 18 },
  confirmCard: { width: "100%", maxWidth: 520, borderRadius: 24, padding: 20, alignItems: "center", backgroundColor: "#06130f", borderWidth: 1, borderColor: "rgba(232,196,90,0.34)" },
  confirmIcon: { width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(244,100,121,0.1)", borderWidth: 1, borderColor: "rgba(244,100,121,0.28)" },
  confirmEyebrow: { ...type.label, color: colors.danger, fontSize: 8, marginTop: 11 },
  confirmTitle: { color: colors.ivory, fontSize: 20, fontWeight: "900", textAlign: "center", marginTop: 3 },
  confirmBody: { maxWidth: 390, color: colors.ivoryMuted, fontSize: 11, lineHeight: 16, textAlign: "center", marginTop: 6 },
  confirmError: { color: colors.danger, fontSize: 10, fontWeight: "800", textAlign: "center", marginTop: 10 },
  confirmActions: { width: "100%", flexDirection: "row", gap: 9, marginTop: 16 },
  confirmSecondary: { flex: 1, minHeight: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.gold, backgroundColor: "rgba(232,196,90,0.09)" },
  confirmSecondaryText: { color: colors.goldBright, fontSize: 9, fontWeight: "900" },
  confirmDanger: { flex: 1, minHeight: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.danger },
  confirmDangerText: { color: colors.ivory, fontSize: 9, fontWeight: "900" },
  confirmDisabled: { opacity: 0.55 },
  leaveLocal: { minHeight: 38, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", marginTop: 7 },
  leaveLocalText: { color: colors.danger, fontSize: 8, fontWeight: "900" },
  confirmCancel: { minHeight: 40, paddingHorizontal: 18, alignItems: "center", justifyContent: "center", marginTop: 2 },
  confirmCancelText: { color: colors.ivoryMuted, fontSize: 9, fontWeight: "900" },
  chatPanel: { width: "54%", maxWidth: 620, minWidth: 360, height: "88%", alignSelf: "flex-end", backgroundColor: "#06130f", borderTopLeftRadius: 28, borderWidth: 1, borderColor: colors.line, padding: 16 },
  chatHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  microLabel: { ...type.label, color: colors.goldBright, fontSize: 8 },
  chatTitle: { color: colors.ivory, fontSize: 19, fontWeight: "900" },
  closeButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(255,255,255,0.07)", alignItems: "center", justifyContent: "center" },
  reactions: { flexDirection: "row", gap: 8, marginVertical: 12 },
  reaction: { width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(255,255,255,0.07)", alignItems: "center", justifyContent: "center" },
  reactionText: { fontSize: 19 },
  voicePanel: { borderRadius: 15, backgroundColor: "rgba(56,226,159,0.07)", borderWidth: 1, borderColor: "rgba(56,226,159,0.18)", padding: 10 },
  voicePanelHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  voiceStatus: { color: colors.ivoryMuted, fontSize: 10, marginTop: 2 },
  voiceAll: { minHeight: 38, borderRadius: 19, paddingHorizontal: 11, backgroundColor: "rgba(255,255,255,0.07)", flexDirection: "row", alignItems: "center", gap: 6 },
  voiceAllText: { color: colors.ivory, fontSize: 8, fontWeight: "900" },
  messages: { flex: 1 },
  messageContent: { gap: 8, paddingVertical: 8 },
  message: { alignSelf: "flex-start", maxWidth: "84%", borderRadius: 15, paddingHorizontal: 13, paddingVertical: 9, backgroundColor: "rgba(255,255,255,0.06)" },
  messageName: { color: colors.emerald, fontSize: 9, fontWeight: "900" },
  messageBody: { color: colors.ivory, fontSize: 13, marginTop: 2 },
  noMessages: { color: colors.ivoryMuted, textAlign: "center", marginTop: 40 },
  composer: { height: 50, borderRadius: 25, backgroundColor: "rgba(255,255,255,0.065)", borderWidth: 1, borderColor: colors.whiteLine, flexDirection: "row", alignItems: "center", paddingLeft: 17, paddingRight: 4, marginTop: 8 },
  composerInput: { flex: 1, color: colors.ivory, fontWeight: "700" },
  send: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.emerald, alignItems: "center", justifyContent: "center" }
});
