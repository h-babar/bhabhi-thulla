import {useBudget} from "@/hooks/tableBudget";
import {useEquipped} from "@/store/club";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { allowedEffect, CARD_EFFECTS, type CardEffect } from "@/game/cardEffects";
import { useAppearanceStore } from "@/store/appearanceStore";
import { useNativeAuthStore } from "@/store/authStore";

const themes={
  Smoke:["#d9f4ff","#879eb7","#7288aa"],
  Ember:["#fff489","#ff8628","#ff3614"],
  Volt:["#fff9ae","#ef8cff","#995aff"],
  Frost:["#edffff","#67dfff","#358cff"],
  Aurora:["#b9fff5","#36ede0","#a776ff"]
} as const;
type Style = keyof typeof themes;
const icons={Off:"cancel",Smoke:"weather-fog",Ember:"fire",Aurora:"creation",Volt:"lightning-bolt",Frost:"snowflake"} as const;

function useMember(){
  return useNativeAuthStore(s=>s.status==="registered" && !!s.profile && !!s.authToken);
}

export function CardEffectPicker({value,onChange,height}:{height?:number;value?:CardEffect;onChange?:(effect:CardEffect)=>void}){
  const member=useMember();
  const saved=useAppearanceStore(s=>s.cardEffect);
  const active=allowedEffect(value??saved,member);
  const track=useRef<ScrollView>(null);
  const [span,setSpan]=useState(0);
  const [position,setPosition]=useState(0);
  const step=Math.max(78,span/CARD_EFFECTS.length);
  const full=step*CARD_EFFECTS.length;
  const end=Math.max(0,full-span);
  const slide=(x:number)=>track.current?.scrollTo({x:Math.max(0,Math.min(end,x)),animated:true});
  useEffect(()=>{if(span)slide((CARD_EFFECTS.indexOf(active)+.5)*step-span/2)},[active,span]);
  const rowHeight=height?height-21:46;
  return <View style={height?{height,gap:2}:{gap:5}}>
    {height ? <View style={{flexDirection:"row",alignItems:"center",height:16,gap:6}}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[s.caption,{flex:1}]}>{member?"Card effects":"Sign in for effects"}</Text>
      <Pressable accessibilityLabel="Previous effects" hitSlop={6} onPress={()=>slide(position-step*2)}><MaterialCommunityIcons name="chevron-left" size={17} color="#ffdc91"/></Pressable>
      <Pressable accessibilityLabel="Scroll effects" hitSlop={5} onPress={e=>slide(e.nativeEvent.locationX/60*full-span/2)} style={{width:60,height:16,justifyContent:"center"}}>
        <View pointerEvents="none" style={{height:4,borderRadius:2,backgroundColor:"#34505b"}}><View style={{height:4,borderRadius:2,width:60*span/full,left:60*Math.min(end,Math.max(0,position))/full,backgroundColor:"#ffdc91"}}/></View>
      </Pressable>
      <Pressable accessibilityLabel="Next effects" hitSlop={6} onPress={()=>slide(position+step*2)}><MaterialCommunityIcons name="chevron-right" size={17} color="#ffdc91"/></Pressable>
    </View> :
    <Text style={s.caption}>{member?"Card effects":"Sign in to unlock card effects"}</Text>}
    <ScrollView ref={track} horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} bounces={false} onLayout={e=>setSpan(e.nativeEvent.layout.width)} onScroll={e=>setPosition(e.nativeEvent.contentOffset.x)} scrollEventThrottle={32} snapToInterval={step} decelerationRate="fast" style={{height:rowHeight,flexGrow:0}}>{CARD_EFFECTS.map(effect=>{
      const locked=!member && effect!=="Off";
      const color=effect==="Off"?"#ffdc91":themes[effect][0];
      return <Pressable key={effect} disabled={locked} accessibilityRole="radio" accessibilityLabel={effect+" card effect"}
        accessibilityState={{checked:active===effect,disabled:locked}} style={[s.choice,{height:rowHeight,flexDirection:rowHeight<38?"row":"column",width:step-4,marginHorizontal:2},active===effect && {borderColor:color,backgroundColor:"#204656"}]}
        onPress={()=>onChange?onChange(effect):useAppearanceStore.setState({cardEffect:effect})}>
        <MaterialCommunityIcons name={locked?"lock-outline":icons[effect]} size={17} color={locked?"#91a5b2":color}/>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{fontSize:11,fontWeight:"700",color:locked?"#a6b9c6":color}}>{effect}</Text>
      </Pressable>;
    })}</ScrollView>
    {!height && end>1 && span>0 && <View style={{flexDirection:"row",alignItems:"center",gap:8}}>
      <Pressable accessibilityRole="button" accessibilityLabel="Previous effects" hitSlop={8} onPress={()=>slide(position-step*2)}><MaterialCommunityIcons name="chevron-left" size={20} color={position>1?"#ffdc91":"#64808c"}/></Pressable>
      <Pressable accessibilityLabel="Scroll effects" onPress={e=>slide(e.nativeEvent.locationX/Math.max(1,span-56)*full-span/2)} style={{flex:1,height:18,justifyContent:"center"}}>
        <View pointerEvents="none" style={{height:4,borderRadius:2,backgroundColor:"#34505b"}}>
          <View style={{height:4,borderRadius:2,backgroundColor:"#ffdc91",width:(span-56)*span/full,left:(span-56)*Math.min(end,Math.max(0,position))/full}}/>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Next effects" hitSlop={8} onPress={()=>slide(position+step*2)}><MaterialCommunityIcons name="chevron-right" size={20} color={position<end-1?"#ffdc91":"#64808c"}/></Pressable>
    </View>}
  </View>;
}

export const CardAura=memo(function CardAura({preview,radius,width,animate}:{preview?:CardEffect;radius:number;width:number;animate:boolean}){
  const member=useMember();
  const saved=useAppearanceStore(s=>s.cardEffect);
  const quality=useBudget();
  const reduced=useNativeAuthStore(s=>s.profile?.preferences?.reducedMotion);
  const systemReduced=useReducedMotion();
  const special=useEquipped("aura");
  const effect=allowedEffect(preview??(special?"Volt":saved),member);
  if(effect==="Off" || quality==="off") return null;
  const palette=special&&!preview?["#fff5a1","#ff52ad","#a743ff"] as const:themes[effect];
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
    clock.value=withRepeat(withTiming(1,{duration:effect==="Volt"?890:effect==="Ember"?1100:2400,easing:Easing.linear}),-1,false);
    return ()=>cancelAnimation(clock);
  },[clock,effect]);
  return <>{Array.from({length:count},(_,index)=><Particle key={index} index={index} effect={effect} width={width} clock={clock}/>)}</>;
}

function Particle({clock,effect,index,width}:{clock:SharedValue<number>;effect:Style;index:number;width:number}){
  const smoke=effect==="Smoke",fire=effect==="Ember";
  const frost=effect==="Frost",volt=effect==="Volt";
  const size=width*(volt ? .25:frost ? .21:smoke ? 0.22:fire ? 0.12:.075);
  const x=index%3===0?0:index%3===1?width:width*((index*.618)%1);
  const y=index%3===2?0:width*(.1+1.25*((index*.37)%1));
  const drift=useAnimatedStyle(()=>{
    const phase=(clock.value+index*.381966)%1;
    const wave=Math.sin(phase*Math.PI);
    return {opacity:volt?wave*(.45+.55*Math.abs(Math.cos(phase*15))):wave*(smoke ? 0.46:.97),transform:[
      {translateX:Math.sin(phase*6.28+index)*width*(smoke ? 0.13:.055)},
      {translateY:volt?-Math.floor(phase*4)*width*.07:frost?(phase-.5)*width*.55:-phase*width*(smoke ? 0.6:.39)},
      {rotate:(volt?(index%2?18:-18):fire?45+18*Math.sin(phase*6.28):phase*160)+"deg"},
      {scale:smoke ? 0.5+phase*1.7:1.2-phase*.85}
    ]};
  });
  const palette=themes[effect];
  if(frost || volt)return <Animated.View style={[{position:"absolute",left:x-size/2,top:y-size/2},drift]}><MaterialCommunityIcons name={volt?"lightning-bolt":"snowflake"} size={size} color={palette[index%2]!} style={{textShadowColor:palette[2],textShadowRadius:5}}/></Animated.View>;
  return <Animated.View style={[{position:"absolute",left:x-size/2,top:y-size/2,width:size,height:size,borderRadius:fire?size*.45:size,borderTopLeftRadius:fire?0:size,overflow:"hidden"},drift]}>
    <LinearGradient colors={smoke?["#e8f5ff00","#d7e7f5aa","#bccbe800"]:fire?[palette[2],palette[1],palette[0]]:[palette[0],palette[2]]} style={StyleSheet.absoluteFill}/>
  </Animated.View>;
}

const s=StyleSheet.create({
  choice:{alignItems:"center",justifyContent:"center",height:46,borderRadius:11,borderWidth:1,borderColor:"#325161",backgroundColor:"#0b2232",gap:2},
  caption:{fontWeight:"800",fontSize:11,color:"#ffe2aa"}
});
