import {useEffect,useRef,useState} from "react";
import {Animated,Easing,Modal,Pressable,ScrollView,StyleSheet,Text,useWindowDimensions,View} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import {useReducedMotion} from "react-native-reanimated";
import {useAudioPlayer} from "expo-audio";
import * as Haptics from "expo-haptics";
import {useNativeAuthStore} from "@/store/authStore";
import {wheelAwards} from "@getaway-cards/shared";

export type Award={label:string;amount:number;balance?:number;item?:string;extraSpin?:boolean;wheel?:readonly number[];source?:"spin"|"chest"|"match"|"rank"|"goal"};
const gold="#ffdc87";
const sectors=["#384968","#702b72","#226468","#7e3654","#194784","#9f5415","#086350","#492680"];
const tiers=[[2000,"Jackpot","#ffce44"],[750,"Legendary","#ffad43"],[300,"Epic","#db9bff"],[150,"Rare","#77caff"],[75,"Uncommon","#69ffd6"],[0,"Common","#deedff"]] as const;

export function Wheel({values=wheelAwards,angle,win,size=190}:{values?:readonly number[];angle?:Animated.AnimatedInterpolation<string>;win?:number;size?:number}){
 const radius=(size-12)/2,step=360/values.length;
 return <View style={{width:size,height:size}}>
 <Animated.View style={[s.wheel,{width:size,height:size,transform:[{rotate:angle??"0deg"}]}]}>
 {values.map((n,i)=><View key={i} style={[StyleSheet.absoluteFill,{alignItems:"center",transform:[{rotate:i*step+"deg"}]}]}>
 <View style={{position:"absolute",top:0,borderTopWidth:radius,borderTopColor:win===n?"#ffdf78":sectors[i%8],borderLeftWidth:radius*Math.tan(Math.PI/values.length)+.4,borderRightWidth:radius*Math.tan(Math.PI/values.length)+.4,borderLeftColor:"transparent",borderRightColor:"transparent"}}/>
 <Text style={{marginTop:radius*.16,fontSize:size*.071,fontWeight:"900",color:win===n?"#35200e":"#fff9e4"}}>{n}</Text>
 </View>)}
 <View style={[s.hub,{width:size*.22,height:size*.22}]}><Icon name="crown" size={size*.14} color={gold}/></View>
 </Animated.View>
 <View style={s.pointer}/>
 </View>
}

export function Chest({motion,glow}:{motion?:Animated.Value;glow?:Animated.Value}){
 const slide=motion?.interpolate({inputRange:[0,.15,.25,.35,.45,.55,1],outputRange:[0,-4,5,-4,4,0,0]})??0;
 const lift=motion?.interpolate({inputRange:[0,.54,.88,1],outputRange:[0,0,-28,-24]})??0;
 return <Animated.View style={{width:136,height:116,alignItems:"center",justifyContent:"flex-end",transform:[{translateX:slide}]}}>
 {glow&&[0,1,2,3,4].map(i=><Animated.View key={i} style={{position:"absolute",top:12+i%2*18,left:8+i*28,opacity:glow.interpolate({inputRange:[0,1],outputRange:i%2?[.95,.3]:[.3,.95]}),transform:[{translateY:Animated.multiply(glow,-12-i)}]}}><Icon name="star-four-points" size={i%2?12:17} color={gold}/></Animated.View>)}
 <View style={{width:136,height:17,backgroundColor:"#291626",borderRadius:40,borderWidth:2,borderColor:"#a97543"}}/>
 <LinearGradient colors={["#ffca58","#742637","#31172a"]} style={s.box}/>
 <Animated.View style={[s.lid,{transform:[{translateY:lift}]}]}>
 <LinearGradient colors={["#ffeda3","#b6621d","#6a1e26"]} style={StyleSheet.absoluteFill}/>
 <Icon name="crown" size={23} color="#ffea98"/>
 </Animated.View>
 {[14,103].map(left=><View key={left} style={{position:"absolute",bottom:14,left,width:12,height:44,backgroundColor:"#e5a038",borderWidth:2,borderColor:"#ffdc87"}}/>)}
 <View style={[s.hub,{position:"absolute",bottom:37,width:34,height:34}]}><Icon name="key-variant" color={gold} size={21}/></View>
 </Animated.View>
}

export function RoyalReward({award,close}:{award:Award;close:()=>void}){
 const prefs=useNativeAuthStore(s=>s.profile?.preferences??s.guest?.preferences);
 const still=useReducedMotion()||prefs?.reducedMotion;
 const sound=prefs?.soundEnabled&&prefs.uiSoundsEnabled;
 const spin=award.source==="spin",chest=award.source==="chest";
 const wheel=award.wheel??wheelAwards;
 const [,rarity,color]=tiers.find(([min])=>award.amount>=min)??tiers[5];
 const tick=useAudioPlayer(require("../../../assets/sfx/card-play.wav"));
 const chime=useAudioPlayer(award.amount>=300?require("../../../assets/sfx/match-win.wav"):require("../../../assets/sfx/escape.wav"));
 const motion=useRef(new Animated.Value(0)).current,burst=useRef(new Animated.Value(0)).current,fly=useRef(new Animated.Value(0)).current;
 const [ready,setReady]=useState(!!still),[collecting,collect]=useState(false);
 const [count,update]=useState(0);
 const turns=1440-(360/wheel.length)*Math.max(0,wheel.indexOf(award.amount));
 const {width,height}=useWindowDimensions(),wide=width>height&&width>520;
 const size=Math.max(130,Math.min(218,height*.57,width*.51));
 const seed=useRef(Math.random()*Math.PI).current;
 useEffect(()=>{
  if(ready||still){motion.setValue(1);setReady(true);return}
  let last=0;
  const listener=motion.addListener(({value})=>{
    const step=spin?Math.floor(value*turns*wheel.length/360+.5):Number(value>.5);
    if(step>last&&sound){last=step;tick.volume=.18;void tick.seekTo(0).catch(()=>{});tick.play()}
  });
  const anim=Animated.timing(motion,{toValue:1,duration:spin?3500:chest?1400:600,easing:spin?Easing.bezier(.18,.03,.12,1):Easing.linear,useNativeDriver:true});
  anim.start(({finished})=>{if(finished)setReady(true)});
  return ()=>{motion.removeListener(listener);anim.stop()};
 },[ready,still,motion,spin,chest,turns,sound,tick,wheel.length]);
 useEffect(()=>{
  if(!ready)return;
  if(sound){chime.volume=.55;chime.setPlaybackRate(.9+(.055*(5-tiers.findIndex(t=>t[1]===rarity))));chime.play()}
  if(prefs?.vibrationEnabled)void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});
  if(still){burst.setValue(1);return}
  const anim=Animated.timing(burst,{toValue:1,duration:920,easing:Easing.out(Easing.quad),useNativeDriver:true});
  anim.start();return ()=>anim.stop();
 },[ready,still,burst,chime,sound,prefs?.vibrationEnabled]);
 function finish(){
  if(!ready){motion.stopAnimation();motion.setValue(1);setReady(true);return}
  if(collecting)return;
  if(still){close();return}
  collect(true);
  const listener=fly.addListener(({value})=>update(Math.round(value*award.amount)));
  Animated.timing(fly,{toValue:1,duration:620,useNativeDriver:true}).start(({finished})=>{fly.removeListener(listener);if(finished)close()});
 }
 return <Modal transparent visible animationType={still?"none":"fade"} onRequestClose={finish} statusBarTranslucent>
 <ScrollView style={{backgroundColor:"#010813e8"}} contentContainerStyle={{flexGrow:1,alignItems:"center",justifyContent:"center",padding:14}}>
 <LinearGradient colors={["#30213e","#102b40","#051925"]} style={[s.card,{borderColor:color,flexDirection:wide?"row":"column",maxWidth:wide?610:358}]}>
 <View style={{alignItems:"center",justifyContent:"center",width:wide?"44%":"100%",minHeight:size}}>
 <View style={{position:"absolute",width:size,height:size,borderRadius:size,borderColor:color+"5a",borderWidth:1,backgroundColor:color+"12"}}/>
 {spin?<Wheel size={size} values={wheel} win={ready?award.amount:undefined} angle={motion.interpolate({inputRange:[0,1],outputRange:["0deg",turns+"deg"]})}/>:chest?<Chest motion={motion}/>:<Animated.View style={{transform:[{scale:motion.interpolate({inputRange:[0,.7,1],outputRange:[.4,1.12,1]})}]}}><Icon name={award.source==="rank"?"podium":award.source==="match"?"trophy":"medal"} size={86} color={color}/></Animated.View>}
 {ready&&!still&&Array.from({length:22},(_,i)=>{
 const a=seed+i*Math.PI/11,r=size*(.35+.28*(i%3)/2);
 return <Animated.View pointerEvents="none" key={i} style={{position:"absolute",opacity:burst.interpolate({inputRange:[0,.22,.75,1],outputRange:[0,1,1,0]}),transform:[{translateX:Animated.multiply(burst,r*Math.cos(a))},{translateY:Animated.multiply(burst,r*Math.sin(a))}]}}><Icon name={i%3?(seed<1?"cards-spade":seed<2?"star-four-points":"diamond-stone"):"circle-multiple"} size={i%2?14:21} color={i%2?color:gold}/></Animated.View>})}
 </View>
 <View style={{alignItems:"center",gap:8,...(wide?{flex:1}:{width:"100%" as const})}}>
 <Text style={s.label}>{award.label.toUpperCase()}</Text>
 {ready?<Animated.View style={{alignItems:"center",gap:5,opacity:burst.interpolate({inputRange:[0,.3,1],outputRange:[0,1,1]})}}>
 <Text style={{fontWeight:"900",color,fontSize:17}}>{rarity} reward</Text>
 <Text accessibilityLiveRegion="polite" style={{color:gold,fontSize:32,fontWeight:"900"}}>+{award.amount.toLocaleString()} coins</Text>
 {!!award.item&&<Text style={s.body}>Unlocked · {award.item}</Text>}
 {award.extraSpin&&<Text style={s.body}>Bonus spin unlocked until midnight UTC</Text>}
 {award.balance!==undefined&&<Text style={s.body}>Wallet   {collecting?(award.balance-award.amount+count).toLocaleString():(award.balance-award.amount).toLocaleString()+" → "+award.balance.toLocaleString()}</Text>}
 {collecting&&Array.from({length:7},(_,i)=><Animated.View key={i} style={{position:"absolute",top:40,opacity:fly.interpolate({inputRange:[0,.7,1],outputRange:[1,1,0]}),transform:[{translateX:Animated.multiply(fly,65+(i-3)*7)},{translateY:fly.interpolate({inputRange:[0,.45,1],outputRange:[0,-25-i*6,38]})}]}}><Icon name="circle-multiple" color={gold} size={19}/></Animated.View>)}
 </Animated.View>:<Text style={s.body}>{spin?"The wheel is spinning…":chest?"Unlocking your treasure…":"Revealing your prize…"}</Text>}
 <Pressable accessibilityRole="button" disabled={collecting} onPress={finish} style={[s.button,{backgroundColor:ready?gold:"#264759"}]}><Text style={{color:ready?"#112033":"#ffffff",fontWeight:"900"}}>{ready?collecting?"Collected":"Collect reward":"Skip animation"}</Text></Pressable>
 </View></LinearGradient></ScrollView></Modal>
}

const s=StyleSheet.create({
 card:{width:"100%",alignItems:"center",borderWidth:1.5,borderRadius:25,padding:19,gap:15,overflow:"hidden"},
 wheel:{alignItems:"center",justifyContent:"center",overflow:"hidden",borderRadius:200,borderWidth:6,borderColor:gold,backgroundColor:"#513358"},
 pointer:{position:"absolute",alignSelf:"center",top:-6,borderTopWidth:23,borderTopColor:gold,borderLeftWidth:10,borderRightWidth:10,borderLeftColor:"transparent",borderRightColor:"transparent"},
 hub:{borderRadius:50,alignItems:"center",justifyContent:"center",backgroundColor:"#301e37",borderWidth:2,borderColor:gold},
 box:{position:"absolute",bottom:10,width:122,height:50,borderWidth:4,borderColor:gold,borderRadius:8},
 lid:{position:"absolute",bottom:56,width:122,height:37,borderTopLeftRadius:24,borderTopRightRadius:24,borderWidth:3,borderColor:gold,overflow:"hidden",alignItems:"center",justifyContent:"center"},
 label:{fontSize:13,letterSpacing:1.6,fontWeight:"900",color:"#ffebbd",textAlign:"center"},
 body:{fontSize:14,color:"#d8eeff",textAlign:"center"},
 button:{paddingVertical:13,paddingHorizontal:22,borderRadius:14,marginTop:6}
})
