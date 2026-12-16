import { useEffect, useRef, useState } from "react";
import { Animated, AppState, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { CelebrationFireworks } from "@/components/game/CelebrationFireworks";
import { useAppearanceStore } from "@/store/appearanceStore";
import { useNativeAuthStore } from "@/store/authStore";

const celebrated = new Set<string>();

/** A fresh earned result gets one short burst, never a historical replay. */
export function ResultCelebration({ resultId, earnedAt, won, champion, streak=0 }: { champion?:boolean;streak?:number;resultId: string; earnedAt: number; won: boolean }) {
  const progress = useRef(new Animated.Value(0)).current;
  const [visible, setVisible] = useState(false);
  const quality = useAppearanceStore(state => state.effectsQuality);
  const appReducedMotion = useNativeAuthStore(state => (state.profile?.preferences ?? state.guest?.preferences)?.reducedMotion);
  const systemReducedMotion = useReducedMotion();
  useEffect(() => {
    const age = Date.now() - earnedAt;
    if (!won || age < -2_000 || age > 20_000 || quality === "off" || appReducedMotion || systemReducedMotion || celebrated.has(resultId)) return;
    celebrated.add(resultId);
    if (celebrated.size > 32) celebrated.delete(celebrated.values().next().value!);
    progress.setValue(0);
    setVisible(true);
    const animation = Animated.timing(progress, { toValue: 1, duration: champion ? 3_200 : 2_600, useNativeDriver: true,isInteraction:false });
    animation.start(() => setVisible(false));
    const background = AppState.addEventListener("change", state => { if (state !== "active") { animation.stop(); setVisible(false); } });
    return () => { animation.stop(); background.remove(); };
  }, [appReducedMotion, champion, earnedAt, progress, quality, resultId, systemReducedMotion, won]);
  if (!visible) return null;
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={styles.layer}>
    {champion && ["♠","♥","♣","♦","♠","♥","♣","♦"].slice(0,quality==="high"?8:4).map((suit,index)=>{
      const side=index%2===0?-1:1;
      const offset=index*.033;
      return <Animated.View key={index} style={{position:"absolute",left:"50%",top:60,width:22,height:31,alignItems:"center",justifyContent:"center",borderRadius:4,borderWidth:1,borderColor:"#fff3a7",backgroundColor:streak>=10?"#a1f8ff":streak>=5?"#ead4ff":streak>=3?"#ffd46a":"#ffefc3",
        opacity:progress.interpolate({inputRange:[0,offset+.04,offset+.13,.78,1],outputRange:[0,0,1,.86,0]}),
        transform:[
          {translateX:progress.interpolate({inputRange:[0,offset+.04,.66,1],outputRange:[-11,-11,-11+side*(55+index*10),-11+side*(76+index*13)]})},
          {translateY:progress.interpolate({inputRange:[0,offset+.04,.39+offset*.5,1],outputRange:[10,10,-82+index*7,138]})},
          {rotate:progress.interpolate({inputRange:[0,1],outputRange:["0deg",side*240+"deg"]})}
        ]}}>
        <Text style={{fontSize:17,color:index%2===0?"#14283b":"#ad2731"}}>{index%3===0?"🪙":suit}</Text>
      </Animated.View>;
    })}
    {champion && <Animated.Text style={{position:"absolute",alignSelf:"center",fontSize:52,opacity:progress.interpolate({inputRange:[0,.1,.75,1],outputRange:[0,1,1,0]}),transform:[{scale:progress.interpolate({inputRange:[0,.18,.3,1],outputRange:[.2,1.2,1,.85]})},{translateY:progress.interpolate({inputRange:[0,1],outputRange:[35,-24]})}]}}>🏆</Animated.Text>}
    <CelebrationFireworks progress={progress} escape dense={quality === "high"} />
  </View>;
}

const styles = StyleSheet.create({ layer: { position: "absolute", left: "5%", right: "5%", top: 30, height: 150, zIndex: 5 } });
