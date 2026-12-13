import { useFocusEffect } from "expo-router";
import { useCallback, useRef, type PropsWithChildren } from "react";
import { Animated, AppState, Easing, Platform, type StyleProp, type ViewStyle } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useNativeAuthStore } from "@/store/authStore";
import { useAppearanceStore } from "@/store/appearanceStore";

export function useClubMotion(loop = false) {
  const system = useReducedMotion();
  const reduce = useNativeAuthStore(s => s.profile?.preferences.reducedMotion ?? s.guest?.preferences.reducedMotion);
  const quality = useAppearanceStore(s => s.effectsQuality);
  const still = system || reduce || quality === "off";
  const entrance = useRef(new Animated.Value(still ? 1 : 0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  useFocusEffect(useCallback(() => {
    const native = { useNativeDriver: Platform.OS !== "web", isInteraction: false };
    const reveal = Animated.timing(entrance,{...native,toValue:1,duration:500,easing:Easing.out(Easing.cubic)});
    const wave = (toValue:number) => Animated.timing(drift,{...native,toValue,duration:4400,easing:Easing.inOut(Easing.sin)});
    const breath = Animated.loop(Animated.sequence([wave(1),wave(0)]));
    const activate = () => {
      if (still) { entrance.setValue(1); return; }
      entrance.setValue(0);
      reveal.start();
      if (loop && quality === "high") { breath.reset(); breath.start(); }
    };
    const stop = () => { reveal.stop(); breath.stop(); entrance.setValue(1); drift.setValue(0); };
    if (AppState.currentState !== "background") activate();
    const sub = AppState.addEventListener("change", next => next === "active" ? activate() : stop());
    return () => { sub.remove(); stop(); };
  }, [entrance, drift, still, loop, quality]));
  return {entrance, drift};
}

export function ClubEntrance({children,style}:PropsWithChildren<{style?:StyleProp<ViewStyle>}>) {
  const {entrance} = useClubMotion();
  return <Animated.View style={[style,{opacity:entrance.interpolate({inputRange:[0,1],outputRange:[0.55,1]}),
    transform:[{translateY:entrance.interpolate({inputRange:[0,1],outputRange:[12,0]})}]}]}>{children}</Animated.View>;
}
