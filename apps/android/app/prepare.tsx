import {markPractice} from "@/store/offlineWallet";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";
import { MatchSetup } from "@/components/game/MatchSetup";
import { DEFAULT_SETTINGS } from "@/game/defaultSettings";
import { useNativeGameStore } from "@/store/gameStore";

export default function Prepare() {
  const router = useRouter();
  const params = useLocalSearchParams<{ practice?: string; difficulty?: string; players?: string; bots?:string; tutorial?:string;pace?:string;reverse?:string }>();
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));
  const start = async () => {
    if (!focused.current) return;
    const game = useNativeGameStore.getState();
    const difficulty = params.difficulty === "easy" || params.difficulty === "normal" ? params.difficulty : "hard";
    const maxPlayers = Math.max(2, Math.min(6, Number.parseInt(params.players ?? "",10) || 4));
    const practice = params.practice === "1";
    const ok = practice || params.bots === "1"
      ? await game.playWithBots(difficulty, maxPlayers - 1, {...DEFAULT_SETTINGS, maxPlayers, funMode:params.reverse==="1"?"reverse":params.pace==="10"?"turbo":"classic",turnSeconds:params.tutorial==="1"?30:Number(params.pace)||DEFAULT_SETTINGS.turnSeconds})
      : await game.quickPlay(difficulty, DEFAULT_SETTINGS);
    if(ok && practice)markPractice(useNativeGameStore.getState().roomState?.matchId);
    if (focused.current) router.replace(!ok ? "/(tabs)" : practice ? {pathname:"/match",params:{practice:"1"}} : "/match");
  };
  return <MatchSetup cancel={()=>router.back()} proceed={() => void start()} />;
}
