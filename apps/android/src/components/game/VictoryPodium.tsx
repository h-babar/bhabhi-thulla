import {useEffect,useRef} from "react";
import {Animated,Easing,StyleSheet,Text,View} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import {useReducedMotion} from "react-native-reanimated";
import type {PublicPlayerState} from "@getaway-cards/shared";
import {PlayerAvatar} from "@/components/ui/PlayerAvatar";
import {useNativeAuthStore} from "@/store/authStore";
import {useAppearanceStore} from "@/store/appearanceStore";

const medals=["#ffdc85","#d6efff","#ffb485"];
export function VictoryPodium({players,compact,sharing}:{players:PublicPlayerState[];compact:boolean;sharing:boolean}){
 const quality=useAppearanceStore(s=>s.effectsQuality);
 const reduced=useNativeAuthStore(s=>(s.profile??s.guest)?.preferences.reducedMotion);
 const still=useReducedMotion()||reduced||quality==="off"||sharing;
 const clock=useRef(new Animated.Value(0)).current;
 useEffect(()=>{
  if(still){clock.setValue(1);return}
  const rise=Animated.timing(clock,{toValue:1,duration:2350,easing:Easing.linear,isInteraction:false,useNativeDriver:true});
  rise.start();return ()=>rise.stop();
 },[clock,still]);
 const order=players.length>2?[1,0,2]:players.length===2?[1,0]:[0];
 return <View style={{flexDirection:"row",alignItems:"flex-end",justifyContent:"center",gap:4,paddingTop:5,overflow:"hidden"}}>
 {order.map(i=>{
  const p=players[i];if(!p)return null;
  const tint=medals[i]!,delay=i===0?.19:i===1?.1:0;
  return <Animated.View key={p.id} style={{flex:1,maxWidth:185,alignItems:"center",transform:[{translateY:still?0:clock.interpolate({inputRange:[0,delay+.01,delay+.17,delay+.22,1],outputRange:[120,120,-4,0,0]})}]}}>
   <Icon name={i===0?"crown":"medal"} size={i?16:23} color={tint}/>
   <PlayerAvatar name={p.username} avatarId={p.avatar} url={p.avatarUrl} size={(compact?23:32)+(i?0:8)}/>
   <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.75} style={{fontSize:compact?11:13,fontWeight:"900",color:"#fff7de",marginVertical:3}}>{p.username}</Text>
   <LinearGradient colors={[tint,i===0?"#ac6b21":i===1?"#6586a0":"#ab5c3b"]} style={{width:"100%",height:(compact?21:28)+[12,6,0][i]!,borderTopLeftRadius:7,borderTopRightRadius:7,alignItems:"center",justifyContent:"center"}}>
    <Text style={{fontWeight:"900",color:"#221a20",fontSize:12}}>{["1st","2nd","3rd"][i]}</Text>
   </LinearGradient>
  </Animated.View>
 })}
 {!still&&<View pointerEvents="none" style={StyleSheet.absoluteFill}>
 {Array.from({length:quality==="high"?34:12},(_,i)=>{
  const start=.2+(i%9)*.033;
  return <Animated.View key={i} style={{position:"absolute",left:((i*37)%99)+"%" as `${number}%`,width:4,height:8,backgroundColor:[...medals,"#7cf9e1","#ff84b7"][i%5],
   opacity:clock.interpolate({inputRange:[0,start,start+.03,.88,1],outputRange:[0,0,.96,.8,0]}),
   transform:[{translateY:clock.interpolate({inputRange:[0,start,start+.48,1],outputRange:[-14,-14,150,190]})},
    {translateX:clock.interpolate({inputRange:[0,.45,.7,1],outputRange:[0,i%2?13:-11,i%2?-5:8,0]})},
    {rotate:clock.interpolate({inputRange:[0,1],outputRange:["0deg",i%2?"740deg":"-580deg"]})}]}}/>
 })}
 </View>}
 </View>
}
