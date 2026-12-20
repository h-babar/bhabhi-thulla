import {useContext as useAgeContext} from "react";
import {Teen} from "@/components/PlayerAccess";
import {TableBudget} from "@/hooks/tableBudget";
import {useSignal} from "@/hooks/useSignal";
import {useWalletData,Returns} from "@/components/StakePicker";
import {stakeReturn} from "@getaway-cards/shared";
import {useTableAccess} from "@/store/useTableAccess";
import {Phrase} from "@/store/language";
import {useT} from "@/store/language";
import {useEquipped} from "@/store/club";
import { useTableQuality } from "@/hooks/useTableQuality";
import { TableChat } from "@/components/game/TableChat";
import { useVoiceOptions } from "@/store/voiceOptions";
import { retryTable, mountOfflineDeal } from "@/store/gameStore";
import { useLayoutEffect } from "react";
import { useOfflineWallet } from "@/store/offlineWallet";
import { TableChange } from "@/components/game/TableChange";
import type { TableAtmosphereId } from "@/theme/tableAtmosphere";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { isCardPlayableForState, TRICK_REVEAL_MS, type Card, type PublicGameState, type ReactionMessage } from "@getaway-cards/shared";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, usePathname, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  AppState,
  BackHandler,
  Platform,
  Modal,
  Pressable,
  ScrollView,
  Share as NativeShare,
  StyleSheet,
  Text,
  useWindowDimensions,
  View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GameHUD } from "@/components/game/GameHUD";
import { ArenaBackdrop } from "@/components/game/ArenaBackdrop";
import { ArenaControl, ArenaPlate } from "@/components/game/ArenaControl";
import { SceneControlsProvider, useSceneControls } from "@/components/game/SceneControls";
import { LandscapeActionBar } from "@/components/game/LandscapeActionBar";
import { LandscapeGameTable } from "@/components/game/LandscapeGameTable";
import { MatchAudio } from "@/components/game/MatchAudio";
import { MatchSoundEffects } from "@/components/game/MatchSoundEffects";
import { ProgressSidebar } from "@/components/game/ProgressSidebar";
import { ReactionTray } from "@/components/game/ReactionTray";
import { ReactionBubble } from "@/components/game/ReactionBubble";
import { TableThemeSelector } from "@/components/game/TableThemeSelector";
import { THULLA_MOMENT_MS } from "@/game/tableMoments";
import { TableMoments } from "@/components/game/TableMoments";
import { VoiceDock } from "@/components/game/VoiceDock";
import { TurnPrompt } from "@/components/game/TurnPrompt";
import { isLocalHumanTurn } from "@/game/turnAttention";
import { useMatchLifecycle } from "@/hooks/useMatchLifecycle";
import { usePlayerEventProgress } from "@/hooks/useEventsProgress";
import { useTablePhase } from "@/hooks/useTablePhase";
import { useNativeVoice } from "@/hooks/useNativeVoice";
import { useNativeAuthStore } from "@/store/authStore";
import { useAppearanceStore } from "@/store/appearanceStore";
import { useFriendsStore } from "@/store/friendsStore";
import { useNativeGameStore } from "@/store/gameStore";
import { useOnlineMatchStore } from "@/store/onlineMatchStore";
import { colors, radius, touchTarget, type } from "@/theme/tokens";
import { getSceneControlTheme, getTableAtmosphere } from "@/theme/tableAtmosphere";

export function MatchScreen() {
  const t=useT();
  const wallet = useOfflineWallet();
  useMatchLifecycle();
  const router = useRouter();
  const eventProgress = usePlayerEventProgress();
  const teen=useAgeContext(Teen);
  const pathname = usePathname();
  const { practice } = useLocalSearchParams<{ practice?: string }>();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const roomState = useNativeGameStore((state) => state.roomState);
  const playerId = useNativeGameStore((state) => state.playerId);
  const hand = useNativeGameStore((state) => state.hand);
  const selectedCardId = useNativeGameStore((state) => state.selectedCardId);
  const retry=useNativeGameStore(s=>s.retryNumber??0);
  const connectionState = useNativeGameStore((state) => state.connectionState);
  const localMatch = useNativeGameStore((state) => state.localMatch);
  const connectionMessage = useNativeGameStore((state) => state.connectionMessage);
  const actionError = useNativeGameStore((state) => state.error);
  const notice = useNativeGameStore((state) => state.notice);
  const clearMessage = useNativeGameStore((state) => state.clearMessage);
  const lastThulla = useNativeGameStore((state) => state.lastThulla);
  const profile = useNativeAuthStore((state) => state.profile);
  const guest = useNativeAuthStore((state) => state.guest);
  const currentTheme = useAppearanceStore((state) => state.tableThemeId);
  const playTaps = useAppearanceStore(state => state.playTaps);
  const cardFaceTheme = useAppearanceStore((state) => state.cardFaceThemeId);
  const savedBack = useAppearanceStore((state) => state.cardBackThemeId);
  const inlay=useEquipped("table");
  const cardBackTheme=useEquipped("back")?.id??savedBack;
  const requestedQuality = useAppearanceStore((state) => state.effectsQuality);
  const latency=useSignal(!localMatch && pathname==="/match" && connectionState==="connected" && roomState?.status==="playing");
  const effectsQuality=useTableQuality(requestedQuality,pathname==="/match" && roomState?.status==="playing");
  const atmosphereId = useTableAccess().id;
  const sceneControls = getSceneControlTheme(atmosphereId);
  const scenic = getTableAtmosphere(atmosphereId).surfaceMode === "scene";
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
  const [pendingTable, requestTable] = useState<TableAtmosphereId>();
  const [themeOpen, setThemeOpen] = useState<"table" | "cards" | false>(false);
  const state = roomState;
  const {wallet:account}=useWalletData(state && state.roomCode!=="OFFLINE"?state.matchId:"");
  const slip=account?.slips.find(x=>x.matchId===state?.matchId && x.status==="active");
  const [showStake,openStake]=useState(false);
  const [lastRead,setLastRead]=useState<string>();
  const latestIncoming=state?.chatMessages.reduce<PublicGameState["chatMessages"][number] | undefined>(
    (latest,m)=>m.playerId!==playerId && (!latest || latest.at<=m.at) ? m : latest,undefined)?.id;
  useEffect(()=>{if(chatOpen) setLastRead(latestIncoming);},[chatOpen,latestIncoming]);
  const [tutorialVisible, setTutorialVisible] = useState(practice === "1");
  const [visibleReaction, setVisibleReaction] = useState<ReactionMessage>();
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState<string>();
  useLayoutEffect(()=>{
    if(localMatch && pathname==="/match" && roomState?.matchId) mountOfflineDeal(roomState.matchId,roomState.round);
  },[localMatch,pathname,roomState?.matchId,roomState?.round]);
  const activeEvent = eventProgress.run?.status === "playing" && eventProgress.run.matchId === state?.matchId ? eventProgress.run : undefined;
  useEffect(() => {
    if (Platform.OS !== "android" || pathname !== "/match") return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      setMenuOpen(false);
      if (themeOpen) setThemeOpen(false);
      else setLeaveOpen(true);
      return true;
    });
    return () => back.remove();
  }, [pathname, themeOpen]);

  const tablePhase = useTablePhase(state);
  const preferences = profile?.preferences ?? guest?.preferences;
  const muted=useVoiceOptions(s=>s.muteOthers);
  const pushToTalk=useVoiceOptions(s=>s.pushToTalk);
  const voiceAllowed=Boolean(state?.settings.voiceEnabled && preferences?.voiceEnabled!==false);
  const voice = useNativeVoice(state?.roomCode, playerId, voiceAllowed,preferences?.voiceVolume);

  useEffect(() => {
    if (state?.roomMode === "online_quick_match") void useOnlineMatchStore.getState().prepareRecovery();
  }, [state?.roomMode]);
  useEffect(() => {
    if (state?.status !== "game_over") return;
    const completeAt = Math.max(
      state.lastTrick ? state.lastTrick.resolvedAt + TRICK_REVEAL_MS : 0,
      state.winCelebration?.endsAt ?? 0
    );
    const timer = setTimeout(() => router.replace("/results"), Math.max(0, completeAt - Date.now()));
    return () => clearTimeout(timer);
  }, [router, state?.status, state?.lastTrick?.resolvedAt, state?.winCelebration?.endsAt]);
  useEffect(() => {
    if (!lastThulla) return;
    const timer = setTimeout(clearThulla, THULLA_MOMENT_MS);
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

  const interruptedMatch=pathname==="/match" && !localMatch && state?.status==="playing" &&
    ["reconnecting","error","offline"].includes(connectionState) ? state.matchId : undefined;
  useEffect(()=>{
    if(!interruptedMatch) return;
    let cancelled=false, delay=1200;
    let timer:ReturnType<typeof setTimeout>;
    const recover=async()=>{
      if(AppState.currentState==="active")try{await retryTable(interruptedMatch);}catch{/* keep the next retry scheduled */}
      if(cancelled) return;
      delay=Math.min(delay*2,30000);
      timer=setTimeout(recover,delay);
    };
    timer=setTimeout(recover,delay);
    const sub=AppState.addEventListener("change",next=>{
      if(next==="active") void retryTable(interruptedMatch);
    });
    return ()=>{cancelled=true;clearTimeout(timer);sub.remove();};
  },[interruptedMatch]);
  if (!state) {
    const savedEvent = eventProgress.run && ["ready", "stage_complete"].includes(eventProgress.run.status);
    return <View style={styles.screen}><View style={styles.emptyMatch}><Text style={styles.emptyTitle}>{savedEvent ? "Your event stage is saved" : "No active table"}</Text>{savedEvent ? <Text style={styles.emptyCopy}>Resume your journey from Events with a fresh hand.</Text> : (notice || actionError) && <Text accessibilityRole="alert" style={styles.emptyCopy}>{notice ?? actionError}</Text>}<Pressable accessibilityRole="button" onPress={() => { clearMessage(); router.replace(savedEvent ? "/(tabs)/events" : "/(tabs)/play"); }} style={styles.emptyButton}><Text style={styles.emptyButtonText}>{savedEvent ? "RETURN TO EVENTS" : "RETURN TO PLAY"}</Text></Pressable></View></View>;
  }


  const activePlayer = state.players.find((candidate) => candidate.id === state.activePlayerId);
  const localPlayer = state.players.find((candidate) => candidate.isYou);
  const finishRank=localPlayer?state.escapeOrder.indexOf(localPlayer.id)+1:0;
  const payout=slip && finishRank?stakeReturn(slip.amount,slip.seats,finishRank):undefined;
  const selectedCard = hand.find((card) => card.id === selectedCardId);
  const selectedPlayable = Boolean(selectedCard && isCardPlayableForState(state, hand, selectedCard));
  const isYourTurn = state.activePlayerId === localPlayer?.id;

  const temporaryBotActive = localPlayer?.controlState === "temporary-bot";
  const autoPlayActive = Boolean(localPlayer?.autoPlayEnabled || localPlayer?.controlState === "auto-play" || localPlayer?.controlState === "temporary-bot");
  const yourTurnReady = pathname === "/match" && (localMatch || connectionState === "connected") && isLocalHumanTurn(state, tablePhase);
  const turnKey = `${state.matchId}:${state.turnId ?? state.turnDeadline ?? state.turnStartedAt ?? state.activePlayerId}`;
  // Use logical height, including high-density phones, for the compact HUD.
  const phoneLandscape = height <= 600;
  const compact = phoneLandscape || width < 980;
  const atmosphereGutter = Math.min(54, Math.max(24, width * 0.041));
  const tableTop = insets.top + (compact ? 54 : 88);
  const tableBottom = insets.bottom + (compact ? 12 : 116);
  const tableLeft = insets.left + (phoneLandscape ? 8 : 12) + atmosphereGutter;
  const tableRight = insets.right + (phoneLandscape ? 8 : 12) + atmosphereGutter;
  const tableWidth = Math.max(320, width - tableLeft - tableRight);
  const tableHeight = Math.max(180, height - tableTop - tableBottom);
  const stats = profile?.stats ?? guest?.stats;
  const firstPlayable = hand.find((card) => isYourTurn && isCardPlayableForState(state, hand, card));
  const connectionInterrupted = !localMatch && state.status !== "game_over" && ["reconnecting", "offline", "error"].includes(connectionState);
  const tableFeedback = actionError ?? (connectionInterrupted ? connectionMessage ?? (connectionState === "offline" ? "You are offline. Reconnect to return to your table." : connectionState === "error" ? "Your online session ended. Rejoin the table to continue." : "Connection lost. Reconnecting to your table...") : undefined);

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
    router.replace(teen?"/":activeEvent ? "/(tabs)/events" : "/(tabs)");
  };

  const leaveLocally = () => {
    clearRoom();
    setLeaveOpen(false);
    router.replace(teen?"/":"/(tabs)");
  };

  const play = async () => {
    if (!selectedCard) return;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await playSelected();
  };

  const toggleVoice = () => {
    if (voice.status === "off" || voice.status === "error") void voice.start();
    else if(!pushToTalk) voice.toggleMute();
  };

  const shareTable = () => void NativeShare.share({
    title: "Join my Bhabhi Thulla table",
    message: `Join my Bhabhi Thulla table with room code ${state.roomCode}: https://bhabhi-thulla-alpha.vercel.app/join/${state.roomCode}`
  });

  return (
    <TableBudget.Provider value={effectsQuality}><SceneControlsProvider id={atmosphereId}><View style={styles.screen}>
      <ArenaBackdrop id={atmosphereId} quality={effectsQuality} reducedMotion={preferences?.reducedMotion} active={pathname === "/match"} width={width} height={height} />
      {pendingTable && <TableChange centerY={tableTop + tableHeight / 2} key={pendingTable} id={pendingTable} playKey={state.trick.at(-1)?.card.id} busy={!!tablePhase || !!lastThulla || pathname !== "/match" || state.status !== "playing"} reduced={!!preferences?.reducedMotion} done={requestTable} />}
      {!scenic && <View style={styles.floorShade} />}
      {preferences && <MatchAudio state={state} preferences={preferences} ducked={Boolean(lastThulla) || voice.status === "connected"} />}
      {preferences && <MatchSoundEffects state={state} localPlayerId={localPlayer?.id} lastThulla={lastThulla} preferences={preferences} />}

      <View style={[styles.tablePosition, { left: tableLeft, top: tableTop, width: tableWidth, height: tableHeight }]}>
        {inlay&&<View pointerEvents="none" style={{position:"absolute",left:"3%",right:"3%",top:"6%",bottom:"6%",borderRadius:tableHeight*.43,borderWidth:2,borderColor:"#83ffdfaa",backgroundColor:"#00695c33",padding:6}}>
          <View style={{flex:1,borderRadius:tableHeight*.42,borderWidth:1,borderColor:"#ffdf9b99",alignItems:"center",justifyContent:"center"}}>
           <MaterialCommunityIcons name="diamond-stone" color="#a6ffe440" size={tableHeight*.23}/>
          </View>
        </View>}
        <LandscapeGameTable
          state={state}
          hand={hand}
          viewportWidth={width - insets.left - insets.right}
          width={tableWidth}
          height={tableHeight}
          compact={compact}
          selectedCardId={selectedCardId}
          themeId={currentTheme}
          cardFaceId={cardFaceTheme}
          cardBackId={cardBackTheme}
          effectsQuality={effectsQuality}
          atmosphereId={atmosphereId}
          yourTurnReady={yourTurnReady}
          reducedMotion={preferences?.reducedMotion}
          active={pathname === "/match"}
          onSelectCard={id => {
            const card = hand.find(candidate => candidate.id === id);
            if (!yourTurnReady || autoPlayActive || !card || !isCardPlayableForState(state, hand, card)) return;
            if (playTaps === 1) void playCard(id);
            else selectCard(id);
          }}
          onDoublePlayCard={yourTurnReady && !autoPlayActive && playTaps === 2 ? id => void playCard(id) : undefined}
        />
      </View>

      {slip && <Modal transparent visible={showStake} animationType="fade" onRequestClose={()=>openStake(false)}><Pressable style={styles.confirmShade} onPress={()=>openStake(false)}><View style={[styles.confirmCard,{alignItems:"stretch"}]}><Text style={styles.confirmTitle}>{slip.amount} coins · Total returns</Text><Returns seats={slip.seats} amount={slip.amount}/><Text style={styles.confirmBody}>Tap to close · Play continues</Text></View></Pressable></Modal>}
      <GameHUD
        onStake={slip?()=>openStake(true):undefined}
        roomCode={state.roomCode}
        tableLabel={slip ? (payout!==undefined ? "RETURN "+payout:"STAKE "+slip.amount) :activeEvent ? `EVENT · ${activeEvent.stageIndex + 1}/${activeEvent.event.stages.length}` : undefined}
        tableName={activeEvent ? activeEvent.event.stages[activeEvent.stageIndex]?.goal === "first" ? "FIRST OUT" : "ESCAPE" : undefined}
        round={state.round}
        rounds={Math.max(1, state.settings.targetScore)}
        trickCount={state.trick.length}
        playerCount={state.players.length}
        turnDeadline={state.turnDeadline}
        turnStartedAt={state.turnStartedAt}
        turnSeconds={state.settings.turnSeconds}
        activeName={activePlayer?.username ?? "Player"}
        isYourTurn={yourTurnReady}
        reducedMotion={preferences?.reducedMotion}
        turnKey={turnKey}
        tablePhase={tablePhase}
        compact={compact}
        profileName={localPlayer?.username ?? profile?.displayName ?? guest?.displayName ?? "Player"}
        profileUrl={localPlayer?.avatarUrl ?? profile?.photoUrl}
        profileAvatarId={localPlayer?.avatar ?? profile?.selectedAvatarId ?? guest?.avatarId}
        voiceEnabled={voiceAllowed}
        voiceActive={voice.speaking || (pushToTalk && voice.status==="connected")}
        voiceMuted={voice.status === "muted"}
        speakerMuted={muted} onSpeaker={voice.muteAll}
        chatUnread={!chatOpen && !!latestIncoming && latestIncoming!==lastRead}
        signal={localMatch?undefined:connectionInterrupted?-1:latency}
        onMenu={() => setMenuOpen((open) => !open)}
        onRules={() => router.push("/rules" as never)}
        onShare={shareTable}
        onChat={() => setChatOpen(true)}
        onTalk={pushToTalk && ["muted","connected"].includes(voice.status)?voice.toggleMute:undefined}
        onVoice={toggleVoice}
        onProfile={() => !teen && router.push("/(tabs)/profile" as never)}
      />


      {themeOpen && <>
        <Pressable accessibilityLabel="Dismiss appearance" onPress={() => setThemeOpen(false)} style={[StyleSheet.absoluteFill, {zIndex: 97}]} />
        <TableThemeSelector onChoose={id => { setThemeOpen(false); requestTable(id === atmosphereId ? undefined : id); }} cards={themeOpen === "cards"} onClose={() => setThemeOpen(false)} />
      </>}

      <LandscapeActionBar
        compact={compact}
        isYourTurn={yourTurnReady}
        canPlay={selectedPlayable && yourTurnReady}
        autoPlayActive={autoPlayActive}
        playTaps={playTaps}
        onPlay={() => void play()}
        onAutoPlay={() => void setAutoPlay(true)}
        onHint={() => firstPlayable && selectCard(firstPlayable.id)}
        onTakeControl={() => void takeControl()}
        onMore={() => setMenuOpen((open) => !open)}
      />

      <TurnPrompt playTaps={playTaps} active={yourTurnReady && !menuOpen && !chatOpen && !leaveOpen && !socialOpen && !themeOpen} turnKey={turnKey} compact={compact && width - insets.left - insets.right >= 660} selected={selectedPlayable} vibrationEnabled={preferences?.vibrationEnabled === true} left={insets.left + 58} bottom={insets.bottom + 6} />

      <ReactionTray compact={compact || width < 1320} onReact={(reaction) => void sendReaction(reaction)} />
      {!compact && (
        <VoiceDock status={voice.status} enabled={voiceAllowed} speaking={voice.speaking} onTalk={pushToTalk && ["muted","connected"].includes(voice.status)?voice.toggleMute:undefined} onVoice={toggleVoice} onMuteAll={voice.muteAll} onChat={() => setChatOpen(true)} onSettings={() => router.push("/settings")} />
      )}

      {menuOpen && <Pressable accessibilityRole="button" accessibilityLabel="Close game menu" onPress={() => setMenuOpen(false)} style={[StyleSheet.absoluteFill, { zIndex: 99 }]} />}
      {menuOpen && (
        <View style={[styles.quickMenu, { backgroundColor: sceneControls.base[2], borderColor: sceneControls.border, right: insets.right + 10, top: insets.top + (compact ? 54 : 72), maxHeight: height - insets.top - insets.bottom - (compact ? 66 : 84) }]}>
          <View style={styles.menuHeading}><MaterialCommunityIcons name="crown-outline" size={15} color={colors.goldBright} /><Text style={styles.menuHeadingText}><Phrase label={"TABLE COMMANDS"}/></Text>
            {!localMatch && <View style={{flex:1,flexDirection:"row",justifyContent:"flex-end",alignItems:"center",gap:4}}>
              <MaterialCommunityIcons name={connectionInterrupted?"wifi-off":latency===undefined?"wifi":latency<0?"wifi-alert":latency<180?"wifi-strength-4":latency<400?"wifi-strength-3":"wifi-strength-1"} size={14} color={connectionInterrupted || latency===-1 || (latency??0)>=400?"#ff967a":(latency??0)>=180?"#ffda83":"#83e5c4"}/>
              <Text style={{color:colors.ivory,fontSize:10}}>{connectionInterrupted?(connectionState==="reconnecting"?"Retry "+(retry||"…"):"Offline"):latency===-1?"Weak":latency?latency+" ms":"Online"}</Text>
            </View>}
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 4 }}>
          <QuickMenuRow icon="book-open-variant" label={t("Rules")} onPress={() => { setMenuOpen(false); router.push("/rules" as never); }} />
          <QuickMenuRow icon={autoPlayActive ? "account-reactivate-outline" : "robot-outline"} label={autoPlayActive ? "Take Control" : "Auto play"} onPress={() => { setMenuOpen(false); void (autoPlayActive ? takeControl() : setAutoPlay(true)); }} />
          {!autoPlayActive && <QuickMenuRow icon="hand-back-left-outline" label="Take cards" onPress={() => {setMenuOpen(false);void takeNextPlayerCards();}} />}
          {voiceAllowed && !localMatch && <QuickMenuRow icon={muted?"volume-high":"volume-off"} label={muted?"Restore voices":"Mute other players"} onPress={voice.muteAll}/>}
          {voice.participants.filter(p=>p.playerId!==playerId && !muted).map(p=><QuickMenuRow key={p.playerId} icon={voice.mutedRemoteIds.includes(p.playerId)?"volume-off":"volume-high"} label={(voice.mutedRemoteIds.includes(p.playerId)?"Unmute ":"Mute ")+p.displayName} onPress={()=>voice.muteParticipant(p.playerId)}/>)}
          {activeEvent && <QuickMenuRow icon="flag-checkered" label="Event journey" onPress={() => { setMenuOpen(false); router.push(`/event/${activeEvent.eventId}` as never); }} />}
          <QuickMenuRow icon="palette-outline" label="Table experience" onPress={() => { setThemeOpen("table"); setMenuOpen(false); }} />
          <QuickMenuRow icon="cards-playing-outline" label="Cards" onPress={() => { setThemeOpen("cards"); setMenuOpen(false); }} />
          <QuickMenuRow icon="sort" label="Sort hand" onPress={() => { sortHand(); setMenuOpen(false); }} />
          <QuickMenuRow icon="account-group-outline" label="Social & progress" onPress={() => { setSocialOpen(true); setMenuOpen(false); }} />
          <QuickMenuRow icon="cog-outline" label="Settings" onPress={() => { setMenuOpen(false); router.push("/settings"); }} />
          <QuickMenuRow danger icon="exit-to-app" label={t("Leave table")} onPress={exit} />
          </ScrollView>
        </View>
      )}

      {tableFeedback && !leaveOpen && (
        <View accessibilityRole="alert" style={[styles.connectionBanner, actionError && styles.actionErrorBanner, { top: insets.top + (compact ? 57 : 76) }]}><MaterialCommunityIcons name={actionError ? "alert-circle-outline" : connectionState === "offline" ? "wifi-off" : "cloud-sync-outline"} size={18} color={actionError || connectionState === "error" ? colors.danger : colors.goldBright} /><Text style={styles.connectionText}>{tableFeedback}{connectionState==="reconnecting" && retry>0?" · Attempt "+retry:""}</Text>{interruptedMatch && <Pressable accessibilityRole="button" onPress={()=>void retryTable(interruptedMatch)} style={{padding:9}}><Text style={{color:colors.goldBright,fontWeight:"900"}}><Phrase label={"Retry"}/></Text></Pressable>}{actionError && <Pressable accessibilityRole="button" accessibilityLabel="Dismiss table message" onPress={clearMessage} style={styles.feedbackClose}><MaterialCommunityIcons name="close" size={17} color={colors.ivoryMuted} /></Pressable>}</View>
      )}
      {voice.error && <View style={[styles.connectionBanner, { top: insets.top + (compact ? 57 : 76) + (tableFeedback ? 42 : 0) }]}><MaterialCommunityIcons name="microphone-off" size={18} color={colors.danger} /><Text style={styles.connectionText}>{voice.error}</Text></View>}

      {temporaryBotActive && (
        <View accessibilityRole="alert" style={[styles.botControlBanner, { bottom: insets.bottom + (compact ? 58 : 112) }]}>
          <MaterialCommunityIcons name="robot-outline" size={21} color={colors.goldBright} />
          <View style={styles.botControlCopy}><Text style={styles.botControlTitle}><Phrase label={"BOT IS PLAYING FOR YOU"}/></Text><Text style={styles.botControlText}>Your seat and cards are protected.</Text></View>
          <Pressable accessibilityRole="button" onPress={() => void takeControl()} style={styles.botControlButton}><Text style={styles.botControlButtonText}><Phrase label={"TAKE CONTROL"}/></Text></Pressable>
        </View>
      )}

      {(localMatch || connectionState === "connected") && <View pointerEvents="none" style={{position:"absolute", top:tableTop, left:tableLeft, width:tableWidth, height:tableHeight, zIndex:92}}>
        <TableMoments stakeNote={slip && payout!==undefined?(payout===slip.amount?"Stake safe":"+"+(payout-slip.amount)+" coins"):undefined} state={state} lastThulla={lastThulla} localPlayerId={localPlayer?.id} reducedMotion={preferences?.reducedMotion} effectsQuality={effectsQuality} compact={compact} />
      </View>}
      {visibleReaction && <ReactionBubble key={visibleReaction.id} reaction={visibleReaction} compact={compact} />}

      {tutorialVisible && (
        <View style={[styles.tutorial, { left: insets.left + 14, bottom: insets.bottom + (compact ? 54 : 96) }]}>
          <View style={styles.tutorialIcon}><MaterialCommunityIcons name="school-outline" size={22} color={colors.ink} /></View>
          <View style={styles.tutorialCopy}><Text style={styles.tutorialLabel}><Phrase label={"PRACTICE COACH"}/></Text><Text style={styles.tutorialTitle}>{practiceHint(state, hand, isYourTurn)}</Text></View>
          <Pressable accessibilityLabel="Hide tutorial" onPress={() => setTutorialVisible(false)} style={styles.tutorialClose}><MaterialCommunityIcons name="close" size={18} color={colors.ivory} /></Pressable>
        </View>
      )}

      <Modal animationType="fade" transparent visible={socialOpen} onRequestClose={() => setSocialOpen(false)}>
        <Pressable style={styles.socialShade} onPress={() => setSocialOpen(false)}>
          <ProgressSidebar rank={profile?.rank ?? "Rookie"} xp={profile?.xp ?? (stats?.gamesPlayed ?? 0) * 35} coins={(profile?.coins ?? guest?.coins ?? 0) + (wallet?.coins ?? 0)} wins={stats?.wins ?? 0} rewardProgress={(stats?.gamesPlayed ?? 0) % 4} friends={friends} onViewFriends={() => { setSocialOpen(false); router.push({ pathname: "/(tabs)/social", params: { fromMatch: "1" } } as never); }} />
        </Pressable>
      </Modal>

      <TableChat key={state.matchId} open={chatOpen} close={()=>setChatOpen(false)}
        messages={state.chatMessages} playerId={playerId} send={sendChat} react={sendReaction}
        muted={muted} onSpeaker={voice.muteAll} voice={voiceAllowed && !localMatch}
        players={state.players.length} offline={localMatch}/>

      <Modal animationType="fade" transparent visible={leaveOpen} onRequestClose={() => !leaving && setLeaveOpen(false)}>
        <Pressable style={styles.confirmShade} onPress={() => !leaving && setLeaveOpen(false)}>
          <Pressable accessibilityRole="alert" style={[styles.confirmCard,{backgroundColor:sceneControls.base[2],borderColor:sceneControls.border}]} onPress={() => undefined}>
            <View style={styles.confirmIcon}><MaterialCommunityIcons name="exit-to-app" size={27} color={colors.danger} /></View>
            <Text style={styles.confirmEyebrow}><Phrase label={"LEAVE TABLE"}/></Text>
            <Text style={styles.confirmTitle}>{localMatch ? "Leave this hand?" : "Return home?"}</Text>
            <Text style={styles.confirmBody}>{activeEvent ? "Your stage progress stays saved. Resume this stage from Events with a fresh hand." : localMatch ? "This offline hand will end. You can start a fresh hand whenever you are ready." : "A bot will play for you. Your stake stays in the match and the final result counts. Rejoin from Home."}</Text>
            {leaveError && <Text style={styles.confirmError}>{leaveError}</Text>}
            <View style={styles.confirmActions}>
              <ArenaControl disabled={leaving} icon="exit-to-app" label={leaving ? "Leaving…" : t("Leave table")}
                style={{flex:1}} onPress={() => void confirmLeave(!localMatch && !activeEvent && state.status !== "game_over")} />
              <ArenaControl disabled={leaving} icon="cards-playing-outline" tone="gold" label="Stay at table"
                style={{flex:1}} onPress={() => setLeaveOpen(false)} />
            </View>
            {leaveError && <Pressable onPress={leaveLocally} style={styles.leaveLocal}><Text style={styles.leaveLocalText}>EXIT THIS DEVICE ANYWAY</Text></Pressable>}
          </Pressable>
        </Pressable>
      </Modal>
    </View></SceneControlsProvider></TableBudget.Provider>
  );
}

function QuickMenuRow({ icon, label, danger = false, onPress }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; danger?: boolean; onPress: () => void }) {
  const scene = useSceneControls();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.quickMenuTouch, pressed && { opacity: 0.85, transform: [{ translateY: 1 }] }]}><ArenaPlate style={styles.quickMenuRow}><View style={[styles.menuIcon, danger && { borderColor: "rgba(240,112,102,0.4)" }]}><MaterialCommunityIcons name={icon} size={18} color={danger ? colors.danger : scene?.foreground ?? "#B4E6E9"} /></View><Text style={[styles.quickMenuText, { color: scene?.foreground ?? colors.ivory }, danger && { color: colors.danger }]}>{label}</Text><MaterialCommunityIcons name="chevron-right" size={14} color={danger ? colors.danger : scene?.accent ?? "#A98E63"} /></ArenaPlate></Pressable>;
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
  emptyTitle: { color: colors.ivory, fontSize: 25, fontWeight: "700" },
  emptyCopy: { color: colors.ivoryMuted, fontSize: 13, lineHeight: 20, textAlign: "center", maxWidth: 420, paddingHorizontal: 20 },
  emptyButton: { height: 50, paddingHorizontal: 24, borderRadius: 25, backgroundColor: colors.emerald, alignItems: "center", justifyContent: "center" },
  emptyButtonText: { color: colors.ink, fontWeight: "700" },
  floorShade: { position: "absolute", left: "12%", right: "12%", bottom: 0, height: 100, borderRadius: 999, backgroundColor: "rgba(0,0,0,0.25)" },
  tablePosition: { position: "absolute" },
  quickMenu: { position: "absolute", zIndex: 100, width: 220, padding: 7, gap: 4, borderTopLeftRadius: 5, borderTopRightRadius: 17, borderBottomLeftRadius: 17, borderBottomRightRadius: 5, backgroundColor: "#08131E", borderWidth: 1, borderColor: "#8C7857", shadowColor: "#000", shadowOpacity: 0.7, shadowRadius: 18, elevation: 18 },
  menuHeading: { height: 24, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 6 },
  menuHeadingText: { color: "#D9C49C", fontSize: 8, fontWeight: "900", letterSpacing: 1.4 },
  quickMenuTouch: { minHeight: touchTarget },
  quickMenuRow: { minHeight: touchTarget, paddingHorizontal: 9, flexDirection: "row", alignItems: "center", gap: 9 },
  menuIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(131,207,218,0.22)", backgroundColor: "rgba(2,13,21,0.65)" },
  quickMenuText: { flex: 1, color: colors.ivory, fontSize: 11, fontWeight: "800" },
  connectionBanner: { position: "absolute", zIndex: 110, alignSelf: "center", minHeight: 38, maxWidth: "68%", borderRadius: radius.pill, backgroundColor: colors.inkRaised, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", gap: 9 },
  connectionText: { color: colors.ivory, fontSize: 11, fontWeight: "800", flexShrink: 1 },
  actionErrorBanner: { borderColor: colors.danger },
  feedbackClose: { minWidth: 36, minHeight: 38, alignItems: "center", justifyContent: "center", marginRight: -10 },
  botControlBanner: { position: "absolute", zIndex: 112, alignSelf: "center", maxWidth: "88%", minHeight: 54, borderRadius: radius.pill, backgroundColor: colors.inkRaised, borderWidth: 1, borderColor: colors.gold, paddingLeft: 15, paddingRight: 6, flexDirection: "row", alignItems: "center", gap: 10, shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 12, elevation: 15 },
  botControlCopy: { flexShrink: 1 },
  botControlTitle: { color: colors.goldBright, fontSize: 10, fontWeight: "700", letterSpacing: 0.7 },
  botControlText: { color: colors.ivoryMuted, fontSize: 10, marginTop: 1 },
  botControlButton: { minHeight: 40, borderRadius: radius.pill, paddingHorizontal: 13, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  botControlButtonText: { color: colors.ink, fontSize: 10, fontWeight: "700" },
  tutorial: { position: "absolute", zIndex: 105, width: 330, minHeight: 66, borderRadius: 19, backgroundColor: colors.inkRaised, borderWidth: 1, borderColor: colors.emerald, padding: 10, flexDirection: "row", alignItems: "center", gap: 10, shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 16, elevation: 16 },
  tutorialIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  tutorialCopy: { flex: 1 },
  tutorialLabel: { ...type.label, color: colors.goldBright, fontSize: 9 },
  tutorialTitle: { color: colors.ivory, fontSize: 11, fontWeight: "700", marginTop: 2 },
  tutorialClose: { width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.07)", alignItems: "center", justifyContent: "center" },
  socialShade: { flex: 1, backgroundColor: "rgba(0,0,0,0.58)" },
  confirmShade: { flex: 1, backgroundColor: "rgba(0,0,0,0.72)", alignItems: "center", justifyContent: "center", padding: 18 },
  confirmCard: { width: "100%", maxWidth: 520, borderRadius: 24, padding: 20, alignItems: "center", backgroundColor: colors.panel, borderWidth: 1, borderColor: "rgba(232,196,90,0.34)" },
  confirmIcon: { width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(244,100,121,0.1)", borderWidth: 1, borderColor: "rgba(244,100,121,0.28)" },
  confirmEyebrow: { ...type.label, color: colors.danger, fontSize: 10, marginTop: 11 },
  confirmTitle: { color: colors.ivory, fontSize: 20, fontWeight: "700", textAlign: "center", marginTop: 3 },
  confirmBody: { maxWidth: 390, color: colors.ivoryMuted, fontSize: 11, lineHeight: 16, textAlign: "center", marginTop: 6 },
  confirmError: { color: colors.danger, fontSize: 10, fontWeight: "800", textAlign: "center", marginTop: 10 },
  confirmActions: { width: "100%", flexDirection: "row", gap: 9, marginTop: 16 },
  leaveLocal: { minHeight: 38, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", marginTop: 7 },
  leaveLocalText: { color: colors.danger, fontSize: 10, fontWeight: "700" },
});
