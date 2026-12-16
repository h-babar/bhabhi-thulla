import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import {useEffect} from "react";
import {StyleSheet,View} from "react-native";
import Animated,{useSharedValue,useAnimatedStyle,withTiming,withRepeat,cancelAnimation,useReducedMotion,Easing} from "react-native-reanimated";
import {useAppearanceStore} from "@/store/appearanceStore";

export const seals={phoenix:"fire",dragon:"snake",storm:"lightning-bolt",nebula:"creation",reef:"fish",imperial:"crown"} as const;
export function Legendary({id,width,color}:{id:keyof typeof seals;width:number;color:string}){
 const still=useReducedMotion(),quality=useAppearanceStore(s=>s.effectsQuality);
 const turn=useSharedValue(0);
 useEffect(()=>{
   if(!still && quality==="high" && width>=36)
     turn.value=withRepeat(withTiming(1,{duration:4800,easing:Easing.linear}),-1);
   return ()=>cancelAnimation(turn);
 },[quality,still,width,turn]);
 const spin=useAnimatedStyle(()=>({transform:[{rotate:turn.value*360+"deg"}]}));
 return <View style={{width:width*.68,height:width*.68,alignItems:"center",justifyContent:"center"}}>
   <Animated.View style={[StyleSheet.absoluteFill,{borderWidth:1,borderRadius:width*.34,borderColor:color},spin]}>
    {[0,60,120].map(angle=><View key={angle} style={[StyleSheet.absoluteFill,{borderWidth:.7,borderColor:color,borderRadius:width*.08,transform:[{rotate:angle+"deg" as `${number}deg`}]}]}/>)}
   </Animated.View>
   <Icon name={seals[id]} color={color} size={width*.43}/>
 </View>;
}
