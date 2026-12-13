import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { allowedEffect, CARD_EFFECTS, type CardEffect } from "@/game/cardEffects";
import { useAppearanceStore } from "@/store/appearanceStore";
import { useNativeAuthStore } from "@/store/authStore";

const themes={
  Smoke:["#d9f4ff","#879eb7","#7288aa"],
  Ember:["#fff489","#ff8628","#ff3614"],
  Aurora:["#b9fff5","#36ede0","#a776ff"]
} as const;
type Style = keyof typeof themes;
const icons={Off:"cancel",Smoke:"weather-fog",Ember:"fire",Aurora:"creation"} as const;

function useMember(){
  return useNativeAuthStore(s=>s.status==="registered" && !!s.profile && !!s.authToken);
}

export function CardEffectPicker({value,onChange}:{value?:CardEffect;onChange?:(effect:CardEffect)=>void}){
  const member=useMember();
  const saved=useAppearanceStore(s=>s.cardEffect);
  const active=allowedEffect(value??saved,member);
  return <View style={{gap:5}}>
    <Text style={s.caption}>{member?"Card effects":"Sign in to unlock card effects"}</Text>
    <View style={{flexDirection:"row",gap:4}}>{CARD_EFFECTS.map(effect=>{
      const locked=!member && effect!=="Off";
      const color=effect==="Off"?"#ffdc91":themes[effect][0];
      return <Pressable key={effect} disabled={locked} accessibilityRole="radio" accessibilityLabel={effect+" card effect"}
        accessibilityState={{checked:active===effect,disabled:locked}} style={[s.choice,active===effect && {borderColor:color,backgroundColor:"#204656"}]}
        onPress={()=>onChange?onChange(effect):useAppearanceStore.setState({cardEffect:effect})}>
        <MaterialCommunityIcons name={locked?"lock-outline":icons[effect]} size={17} color={locked?"#91a5b2":color}/>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{fontSize:11,fontWeight:"700",color:locked?"#a6b9c6":color}}>{effect}</Text>
      </Pressable>;
    })}</View>
  </View>;
}

export const CardAura=memo(function CardAura({preview,radius,width,animate}:{preview?:CardEffect;radius:number;width:number;animate:boolean}){
  const member=useMember();
  const saved=useAppearanceStore(s=>s.cardEffect);
  const quality=useAppearanceStore(s=>s.effectsQuality);
  const reduced=useNativeAuthStore(s=>s.profile?.preferences?.reducedMotion);
  const systemReduced=useReducedMotion();
  const effect=allowedEffect(preview??saved,member);
  if(effect==="Off" || quality==="off") return null;
  const palette=themes[effect];
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <View style={[StyleSheet.absoluteFill,{margin:-5,borderRadius:radius+5,borderWidth:4,borderColor:palette[2]+"55"}]}/>
    <LinearGradient colors={palette} start={{x:0,y:0}} end={{x:1,y:1}} style={[StyleSheet.absoluteFill,{margin:-2,borderRadius:radius+2}]}/>
    {animate && !reduced && !systemReduced && <Plume effect={effect} width={width} count={quality==="high"?12:6}/>}
  </View>;
});

function Plume({effect,width,count}:{effect:Style;width:number;count:number}){
  const clock=useSharedValue(0);
  useEffect(()=>{
    clock.value=0;
    clock.value=withRepeat(withTiming(1,{duration:effect==="Ember"?1100:2400,easing:Easing.linear}),-1,false);
    return ()=>cancelAnimation(clock);
  },[clock,effect]);
  return <>{Array.from({length:count},(_,index)=><Particle key={index} index={index} effect={effect} width={width} clock={clock}/>)}</>;
}

function Particle({clock,effect,index,width}:{clock:SharedValue<number>;effect:Style;index:number;width:number}){
  const smoke=effect==="Smoke",fire=effect==="Ember";
  const size=width*(smoke ? 0.22:fire ? 0.12:.075);
  const x=index%3===0?0:index%3===1?width:width*((index*.618)%1);
  const y=index%3===2?0:width*(.1+1.25*((index*.37)%1));
  const drift=useAnimatedStyle(()=>{
    const phase=(clock.value+index*.381966)%1;
    const wave=Math.sin(phase*Math.PI);
    return {opacity:wave*(smoke ? 0.46:.97),transform:[
      {translateX:Math.sin(phase*6.28+index)*width*(smoke ? 0.13:.055)},
      {translateY:-phase*width*(smoke ? 0.6:.39)},
      {rotate:(fire?45+18*Math.sin(phase*6.28):phase*160)+"deg"},
      {scale:smoke ? 0.5+phase*1.7:1.2-phase*.85}
    ]};
  });
  const palette=themes[effect];
  return <Animated.View style={[{position:"absolute",left:x-size/2,top:y-size/2,width:size,height:size,borderRadius:fire?size*.45:size,borderTopLeftRadius:fire?0:size,overflow:"hidden"},drift]}>
    <LinearGradient colors={smoke?["#e8f5ff00","#d7e7f5aa","#bccbe800"]:fire?[palette[2],palette[1],palette[0]]:[palette[0],palette[2]]} style={StyleSheet.absoluteFill}/>
  </Animated.View>;
}

const s=StyleSheet.create({
  choice:{flex:1,alignItems:"center",justifyContent:"center",height:46,borderRadius:11,borderWidth:1,borderColor:"#325161",backgroundColor:"#0b2232",gap:2},
  caption:{fontWeight:"800",fontSize:11,color:"#ffe2aa"}
});
