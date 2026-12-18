import {useEffect,useRef} from "react";
import {Animated,View,StyleSheet} from "react-native";
import {useReducedMotion} from "react-native-reanimated";
import {MaterialCommunityIcons} from "@expo/vector-icons";
import {useNativeAuthStore} from "@/store/authStore";
import {useAppearanceStore} from "@/store/appearanceStore";

export function PayoutBurst(){
 const progress=useRef(new Animated.Value(0)).current;
 const system=useReducedMotion();
 const reduced=useNativeAuthStore(s=>s.profile?.preferences.reducedMotion);
 const quality=useAppearanceStore(s=>s.effectsQuality);
 const animate=!reduced && !system && quality!=="off";
 useEffect(()=>{
  if(!animate)return;
  const move=Animated.timing(progress,{toValue:1,duration:1400,useNativeDriver:true,isInteraction:false});
  move.start();return ()=>move.stop();
 },[animate,progress]);
 return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{alignItems:"flex-end",padding:15}]}>
   <MaterialCommunityIcons name="wallet" size={24} color="#FFCF70"/>
   {animate && Array.from({length:quality==="high"?8:4},(_,i)=>{
    const start=i*.05;
    return <Animated.View key={i} style={{position:"absolute",top:17,right:17,opacity:progress.interpolate({inputRange:[start,start+.1,start+.47,start+.56],outputRange:[0,1,1,0],extrapolate:"clamp"}),transform:[
      {translateX:progress.interpolate({inputRange:[start,start+.54],outputRange:[-88-i*3,0],extrapolate:"clamp"})},
      {translateY:progress.interpolate({inputRange:[start,start+.25,start+.54],outputRange:[34,-12-i,0],extrapolate:"clamp"})}
    ]}}><MaterialCommunityIcons name="circle-multiple" color="#FFE594" size={17}/></Animated.View>
   })}
 </View>;
}
