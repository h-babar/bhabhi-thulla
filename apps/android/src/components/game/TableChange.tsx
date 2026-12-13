import {inlays} from "./SalonInlay";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Animated, Platform, StyleSheet, Text, View } from "react-native";
import { tableArtwork } from "./ArenaBackdrop";
import { useAppearanceStore } from "@/store/appearanceStore";
import { type TableAtmosphereId } from "@/theme/tableAtmosphere";

interface ChangeProps {
  centerY: number;
  id: TableAtmosphereId;
  busy: boolean;
  playKey?: string;
  reduced: boolean;
  done: (id: undefined) => void;
}

// Keyed by target so a newer request cancels timers and the previous decode.
export function TableChange({centerY, id, busy, reduced, done, playKey}: ChangeProps) {
  const [seconds, tick] = useState(4);
  const [flying, inFlight] = useState(false);
  useEffect(() => {
    if (!playKey) { inFlight(false); return; }
    inFlight(true);
    const settle = setTimeout(() => inFlight(false), 350);
    return () => clearTimeout(settle);
  }, [playKey]);
  const [backdrop, loaded] = useState(false);
  const [printed,print]=useState(!inlays[id]);
  const ready=backdrop && printed;
  const [failed, fail] = useState(false);
  const [committed, commit] = useState(false);
  const opacity = useRef(new Animated.Value(0)).current;
  const apply = useAppearanceStore(s => s.setAtmosphere);
  useEffect(() => {
    if (failed || committed) {
      const close = setTimeout(() => done(undefined), failed ? 1800 : 320);
      return () => clearTimeout(close);
    }
    if (!seconds && ready) return;
    const timer = setTimeout(() => seconds ? tick(seconds - 1) : fail(true), seconds ? 1000 : 8000);
    return () => clearTimeout(timer);
  }, [seconds, ready, failed, committed, done]);

  useEffect(() => {
    if (failed || seconds || !ready || busy || flying || committed) return;
    const fade = Animated.timing(opacity, {toValue: 1, duration: reduced ? 0 : 240,
      isInteraction: false, useNativeDriver: Platform.OS !== "web"});
    fade.start(({finished}) => {
      if (finished) {
        apply(id);
        commit(true);
      }
    });
    return () => { fade.stop(); if (!committed) opacity.setValue(0); };
  }, [failed, seconds, ready, busy, flying, committed, reduced, apply, id, opacity]);

  return <>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {inlays[id] && <Animated.Image accessible={false} source={inlays[id]} onLoad={()=>print(true)} onError={()=>fail(true)} fadeDuration={0} style={[StyleSheet.absoluteFill,{opacity:0.001,width:"100%",height:"100%"}]}/>}
    <Animated.Image accessible={false} source={tableArtwork(id)}
      resizeMode="stretch" fadeDuration={0} onLoad={() => loaded(true)} onError={() => fail(true)}
      style={[StyleSheet.absoluteFill, {width:"100%",height:"100%", opacity: committed ? 1 : opacity}]} />
    </View>
    {!committed && <View pointerEvents="none" style={[styles.clock,{top:centerY-16}]}><View style={styles.badge}>
      <MaterialCommunityIcons name="clock-outline" size={15} color="#F9DC93" />
      <Text numberOfLines={1} style={styles.label}>{failed ? "Could not load table" : "Applying changes · Keep playing  " + (seconds ? seconds + "s" : !ready ? "Loading" : busy || flying ? "After play" : "Ready")}</Text>
    </View></View>}
  </>;
}
const styles = StyleSheet.create({
  clock: {position:"absolute",left:0,right:0,zIndex:85,alignItems:"center"},
  badge:{minHeight:32,flexDirection:"row",alignItems:"center",gap:5,
    paddingHorizontal:10,paddingVertical:6,borderRadius:16,backgroundColor:"#10232EF2",borderColor:"#B79D65",borderWidth:1},
  label:{fontSize:11,color:"#FFF3CE",fontWeight:"700"}
});
