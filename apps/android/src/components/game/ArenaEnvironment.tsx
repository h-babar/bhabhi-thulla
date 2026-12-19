import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, StyleSheet, useWindowDimensions, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import type { TableEffectsQuality } from "@/theme/gameAppearance";
import { atmosphereTint, DEFAULT_ATMOSPHERE, getAtmosphereRenderProfile, getTableAtmosphere } from "@/theme/tableAtmosphere";

export interface ArenaEnvironmentProps {
  id?: string;
  quality?: TableEffectsQuality;
  reducedMotion?: boolean;
  active?: boolean;
  width?: number;
  height?: number;
  preview?: boolean;
}

/** Effects are clipped to the outer fifths: no particle can cross the card area. */
function ArenaEnvironmentComponent({ id = DEFAULT_ATMOSPHERE, quality = "high", reducedMotion = false, active = true, width: suppliedWidth, height: suppliedHeight, preview = false }: ArenaEnvironmentProps) {
  const window = useWindowDimensions();
  const width = suppliedWidth ?? window.width;
  const height = suppliedHeight ?? window.height;
  const systemReducedMotion = useReducedMotion();
  const preset = getTableAtmosphere(id);
  const profile = getAtmosphereRenderProfile(id, quality, reducedMotion || systemReducedMotion);
  const cycle = useRef(new Animated.Value(0)).current;
  const [foreground, setForeground] = useState(AppState.currentState !== "background" && AppState.currentState !== "inactive");

  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => setForeground(state === "active"));
    return () => subscription.remove();
  }, []);

  // Kept mounted by navigation: release native work on blur, background or opt-out.
  useFocusEffect(useCallback(() => {
    cycle.setValue(0);
    if (!profile.animated || !foreground || !active) return;
    const duration = { none: 0, lights: 22_000, mist: 24_000, aurora: 32_000, embers: 17_000, glints: 28_000, waves: 21_000, dust: 26_000, leaves: 12_000, clouds: 36_000, rain: 3_800, stars: 34_000 }[preset.kind];
    const motion = Animated.loop(Animated.timing(cycle, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true, isInteraction: false }));
    motion.start();
    return () => { motion.stop(); cycle.stopAnimation(); };
  }, [cycle, profile.animated, preset.kind, foreground, active]));

  if (!profile.enabled) return null;
  const scale = preview ? 0.4 : 1;
  const drift = (distance: number) => profile.animated ? cycle.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-distance, distance, -distance] }) : 0;
  const breathe = (alternate = false) => profile.animated ? cycle.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: alternate ? [0.7, 0.32, 0.7, 0.4, 0.7] : [0.35, 0.7, 0.4, 0.8, 0.35] }) : 0.55;
  const count = preview ? Math.min(4, profile.particleCount) : profile.particleCount;

  // Offset each particle within one native clock. Wrapped positions are hidden
  // at the seam so the whole table never fades out at the same instant.
  const phase=(index:number)=>{
    const split=.08+((index*37)%84)/100;
    return cycle.interpolate({inputRange:[0,split-.001,split,1],outputRange:[1-split,.999,0,1-split]});
  };

  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" testID={`arena-environment-${preset.id}`} style={styles.room}>
    {profile.animated && preset.surfaceMode==="scene" && !preview && quality==="high" && <>
      <Animated.View style={[StyleSheet.absoluteFill,{backgroundColor:"#476CA8",opacity:cycle.interpolate({inputRange:[0,.36,.72,1],outputRange:[0,.085,.03,0]})}]}/>
      <Animated.View style={{position:"absolute",top:"-15%",height:"130%",width:"38%",opacity:.08,transform:[{translateX:drift(150*scale)},{rotate:"-18deg"}]}}>
        <LinearGradient colors={["#FFF0BE00","#FFF0BE","#FFF0BE00"]} start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill}/>
      </Animated.View>
    </>}
    {preset.kind === "lights" && [false, true].map(right => <View key={String(right)} style={[styles.lightCorner, right ? { right: 0 } : { left: 0 }, { width: width * 0.22, height: height * 0.44 }]}>
      <Animated.View style={[styles.spotlight, { width: width * 0.12, height: height * 0.64, left: width * 0.03, top: -height * 0.12, opacity: breathe(right), transform: [{ rotate: right ? "22deg" : "-22deg" }, { translateX: drift(8 * scale) }] }]}>
        <LinearGradient colors={[atmosphereTint(right ? preset.secondary : preset.primary, 0), atmosphereTint(right ? preset.secondary : preset.primary, 0.18), atmosphereTint(right ? preset.secondary : preset.primary, 0)]} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>)}

    {(preset.kind === "aurora" || preset.kind === "clouds") && Array.from({ length: profile.ribbonCount }, (_, index) => <View key={`ribbon-${index}`} testID={`arena-sky-${index}`} style={[styles.skyClip, index === 2 ? { bottom: 0 } : { top: 0 }, { height: height * (index === 2 ? 0.1 : 0.18) }]}>
      <Animated.View style={[styles.ribbon, { left: index % 2 ? width * 0.45 : -width * 0.12, width: width * 0.66, height: height * 0.2, top: -height * 0.08 + index * 5, borderRadius: width * 0.45, opacity: breathe(index % 2 === 1), transform: [{ rotate: index % 2 ? "11deg" : "-12deg" }, { translateY: drift(8 * scale) }, { scaleY: profile.animated ? cycle.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.88, 1.12, 0.88] }) : 1 }] }]}>
        <LinearGradient colors={[atmosphereTint(preset.secondary, 0), atmosphereTint(index % 2 ? preset.secondary : preset.primary, 0.16), atmosphereTint(preset.primary, 0)]} locations={[0, 0.52, 1]} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>)}

    {[false, true].map(right => <View key={String(right)} testID={`arena-edge-${right ? "right" : "left"}`} style={[styles.edgeClip, right ? { right: 0 } : { left: 0 }]}>
      {profile.animated&&!preview&&quality==="high"&&<>
        {preset.kind==="clouds"&&[0,1].map(i=><Animated.View key={i} style={{position:"absolute",top:height*(.06+i*.13),left:-width*.05,width:width*.24,height:height*.06,opacity:.23,transform:[{translateX:drift((i?-1:1)*width*.085)}]}}>
          {[0,1,2,3].map(j=><View key={j} style={{position:"absolute",bottom:0,left:j*width*.045,width:width*.1,height:height*[.027,.055,.04,.019][j]!,borderRadius:70,backgroundColor:"#fff4e4"}}/>)}
        </Animated.View>)}
        {preset.kind==="embers"&&<View style={{position:"absolute",top:0,left:right?"72%":"24%",alignItems:"center"}}>
          <View style={{width:1,height:height*.16,backgroundColor:"#794615"}}/>
          <View style={{width:23,height:32,borderRadius:9,backgroundColor:"#bf5115aa",borderWidth:2,borderColor:"#ffcf78",alignItems:"center",justifyContent:"flex-end",paddingBottom:3}}>
           <Animated.View style={{width:11,height:19,borderTopLeftRadius:10,borderBottomRightRadius:12,backgroundColor:"#ffed98",transform:[{rotate:"-21deg"},{scaleY:cycle.interpolate({inputRange:Array.from({length:63},(_,i)=>i/62),outputRange:Array.from({length:63},(_,i)=>i===62?1:.77+.23*Math.cos(i*2.7))})}]}}/>
          </View>
        </View>}
        {(preset.kind==="waves"||preset.kind==="rain")&&Array.from({length:6},(_,i)=>{
          const ripple=phase(i+2);
          return <Animated.View key={i} style={{position:"absolute",top:height*(.72+i*.043),left:width*(.01+i%3*.033),width:width*.067,height:preset.kind==="rain"?6:2,borderRadius:30,borderWidth:1,borderColor:"#d0fcff",opacity:ripple.interpolate({inputRange:[0,.32,1],outputRange:[0,.52,0]}),transform:[{translateX:drift(i%2?9:-9)},{scaleX:ripple.interpolate({inputRange:[0,1],outputRange:[.12,1.75]})}]}}/>
        })}
      </>}
      {profile.animated && !preview && preset.kind==="leaves" &&
        <Animated.View testID="bamboo-sprig" style={{position:"absolute",top:height*.08,left:right?"98%":"2%",opacity:.68,
          transform:[{rotate:cycle.interpolate({inputRange:[0,.32,.62,1],outputRange:right?["17deg","10deg","22deg","17deg"]:["-17deg","-10deg","-22deg","-17deg"]})}]}}>
          {Array.from({length:5},(_,n)=><View key={n} style={{position:"absolute",width:width*.058,height:7,top:n*10,
            left:right?-width*.047:-width*.011,borderTopLeftRadius:9,borderBottomRightRadius:9,overflow:"hidden",
            transform:[{rotate:((right?-1:1)*(12+n*11))+"deg"}]}}>
            <LinearGradient colors={["#183b25","#8eb956","#d2d78b"]} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFill}/>
          </View>)}
        </Animated.View>}
      {profile.animated && !preview && ["embers","mist","dust","lights"].includes(preset.kind) &&
        <Animated.View testID="edge-bloom" style={{position:"absolute",top:"5%",left:"16%",width:width*.12,height:width*.12,
          opacity:cycle.interpolate({inputRange:[0,.14,.18,.26,.49,.55,.72,.85,1],outputRange:right?[.36,.6,.49,.72,.43,.6,.72,.56,.36]:[.54,.4,.6,.52,.63,.8,.32,.57,.54]}),
          transform:[{scale:cycle.interpolate({inputRange:[0,.5,1],outputRange:[.86,1.2,.86]})}]}}>
          {[0,1,2,3].map(n=><View key={n} style={[StyleSheet.absoluteFill,{margin:width*n*.013,borderRadius:width*.1,backgroundColor:atmosphereTint(preset.kind==="embers"?"#ffae41":preset.primary,.056+n*.026)}]}/>)}
        </Animated.View>}
      {profile.animated && !preview && preset.category==="deco" &&
        <Animated.View testID="deco-inlay" style={{position:"absolute",top:"44%",left:right?"80%":"10%",opacity:breathe(right),transform:[{translateY:drift(12)}]}}>
          {[0,1,2].map(n=><View key={n} style={{width:12,height:12,marginTop:6,transform:[{rotate:"45deg"}],borderWidth:1,borderColor:preset.primary,backgroundColor:n===1?preset.secondary:"transparent"}}/>)}
        </Animated.View>}
      {Array.from({ length: Math.ceil(count / 2) }, (_, localIndex) => {
        const index = localIndex * 2 + (right ? 1 : 0);
        if (index >= count) return null;
        const petal = preset.kind === "mist" && index % 3 === 0 || preset.kind === "leaves";
        const star = preset.kind === "aurora" && index % 2 === 0 || preset.kind === "stars" || preset.kind === "glints";
        const lantern = preset.kind === "embers" && index % 4 === 0;
        const rain = preset.kind === "rain";
        const wave = preset.kind === "waves";
        const feather = preset.kind === "clouds";
        const size = (petal ? 6+index%4 : lantern ? 8 : star ? 2 : 2.5) * scale;
        const x = 0.1 + ((index * 29) % 68) / 100;
        const y = 0.08 + ((index * 17) % 84) / 100;
        const progress=profile.animated ? phase(index) : null;
        const falling=rain || preset.kind==="leaves";
        const vertical = falling ? [-height*.08,height*1.08] : preset.kind === "embers" ? [-height * 0.04, -height * 0.36] : preset.kind === "dust" ? [height * 0.02, -height * 0.18] : rain || preset.kind === "aurora" && !star ? [-height * 0.12, height * 0.18] : wave ? [-3 * scale, 3 * scale] : [0, (petal ? 22 : -12) * scale];
        const color = petal ? preset.kind === "leaves" ? preset.primary : "#EADFC9" : star ? preset.kind === "glints" ? preset.primary : "#E2F5FF" : preset.kind === "aurora" ? "#C9E1EA" : preset.primary;
        const shape = preset.kind === "leaves" ? "leaf" : petal ? "petal" : lantern ? "lantern" : preset.kind === "glints" ? "glint" : star ? "star" : rain ? "rain" : wave ? "wave" : feather ? "feather" : preset.kind === "dust" ? "dust" : preset.kind === "mist" ? "firefly" : preset.kind === "aurora" ? "snow" : "fleck";
        return <Animated.View key={index} testID={`arena-${shape}-${index}`} style={[styles.particle, {
          left: `${x * 100}%`, top: `${(falling && progress ? 0 : wave ? 0.72 + y * 0.23 : y) * 100}%`, width: rain ? size * 0.4 : wave ? size * 3 : size, height: rain ? size * (5+index%5) : wave ? size * 0.5 : petal || feather ? size * 1.7 : lantern ? size * 1.35 : size,
          borderRadius: petal ? size : lantern ? 1 : size / 2,
          borderTopLeftRadius: petal || feather ? 0 : lantern ? 1 : size / 2,
          backgroundColor: color,
          opacity: progress ? progress.interpolate({inputRange:[0,.12,.5,.8,1],outputRange:star?[.08,.35,.95,.45,.08]:wave?[.23,.56,.22,.63,.23]:[0,rain ? .38:.72,.6,.54,0]}) : .45,
          transform: [
            {translateX:progress && petal ? progress.interpolate({inputRange:[0,.23,.5,.72,1],outputRange:[0,17,-9,12,0]}) : drift((index%2?6:-6)*scale)},
            {translateY:progress && !star ? progress.interpolate({inputRange:[0,1],outputRange:vertical}) : 0},
            {rotate:petal && progress ? progress.interpolate({inputRange:[0,.45,1],outputRange:["-30deg","92deg","226deg"]}) : lantern?"-5deg":rain?"12deg":wave?"0deg":"25deg"},
            {scaleY:progress && petal?progress.interpolate({inputRange:[0,.28,.48,.69,1],outputRange:[1,.24,1,.32,1]}):1},
            {scaleX:progress && wave ? progress.interpolate({inputRange:[0,.5,1],outputRange:[.4,3,.4]}) : 1}
          ]
        }]}>
          {petal && <View style={{position:"absolute",left:"48%",height:"100%",width:1,backgroundColor:"#fff7b577"}}/>}
          {lantern && <View style={[styles.lanternCore, { backgroundColor: "#FFF0C5" }]} />}
          {star && <View style={[styles.starRay, { backgroundColor: color, height: size * 3, left: size * 0.4, top: -size }]} />}
        </Animated.View>;
      })}
    </View>)}
  </View>;
}

export const ArenaEnvironment = memo(ArenaEnvironmentComponent);
const styles = StyleSheet.create({
  room: { ...StyleSheet.absoluteFill, overflow: "hidden" },
  edgeClip: { position: "absolute", top: 0, bottom: 0, width: "18%", overflow: "hidden" },
  lightCorner: { position: "absolute", top: 0, overflow: "hidden" },
  spotlight: { position: "absolute", overflow: "hidden", borderRadius: 999 },
  skyClip: { position: "absolute", left: 0, right: 0, overflow: "hidden" },
  ribbon: { position: "absolute", overflow: "hidden" },
  particle: { position: "absolute" },
  lanternCore: { position: "absolute", left: "34%", right: "34%", top: "22%", bottom: "18%", borderRadius: 1 },
  starRay: { position: "absolute", width: 0.6, opacity: 0.6 }
});
