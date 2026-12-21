import {RewardVideo} from "./RewardVideo";
import {useState,useEffect,useRef} from "react";
import {Animated,KeyboardAvoidingView,Pressable,ScrollView,StyleSheet,Text,TextInput,useWindowDimensions,View} from "react-native";
import {useReducedMotion} from "react-native-reanimated";
import {LinearGradient} from "expo-linear-gradient";
import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {stakeRates,stakeReturn,validStake,type CoinWallet} from "@getaway-cards/shared";
import {walletRequest} from "@/services/api";
import {useNativeAuthStore} from "@/store/authStore";

export function useWalletData(key:string):{wallet?:CoinWallet;error?:string}{
 const token=useNativeAuthStore(s=>s.authToken);
 const user=useNativeAuthStore(s=>s.profile?.id);
 const [data,setData]=useState<{user:string;key:string;wallet?:CoinWallet;error?:string}>();
 useEffect(()=>{
  let live=true;
  if(token && user && key)void walletRequest(token).then(wallet=>{
   if(!live || useNativeAuthStore.getState().profile?.id!==user)return;
   setData({user,key,wallet});
   useNativeAuthStore.setState(s=>s.profile?.id===user?{profile:{...s.profile,coins:wallet.coins}}:{});
  }).catch(()=>{if(live)setData({user,key,error:"Wallet unavailable. Free play is still available."})});
  return ()=>{live=false};
 },[token,user,key]);
 return token && user?(data?.user===user && data.key===key?data:{}):{error:"Sign in to use online coins."};
}
const tiers=[[10000,"Royal","#FFD072"],[5000,"Diamond","#DDACFF"],[1000,"Platinum","#ACDFFF"],[500,"Gold","#FFCF65"],[100,"Silver","#D4E1EF"],[10,"Bronze","#FFB184"],[0,"Casual","#7FE4C7"]] as const;
const label=(place:number,n:number)=>place===n?"Bhabhi":["First escape","Second escape","Third escape","Fourth escape","Fifth escape"][place-1];
export function Returns({amount,seats}:{amount:number;seats:number}){
 return <>{stakeRates[seats]?.map((rate,i)=>{
  const returned=stakeReturn(amount,seats,i+1);
  return <View key={i} style={[s.row,{minHeight:31,borderBottomWidth:1,borderColor:"#ffffff16"}]}>
   <Icon name={rate<0?"cards-outline":rate===0?"shield-check-outline":"medal"} color={rate<0?"#FF9A95":"#EAC17E"} size={17}/>
   <Text style={[s.body,{flex:1}]}>{label(i+1,seats)}</Text>
   <Text style={{fontSize:12,color:rate<0?"#FF9A95":rate===0?"#BDCCCE":"#87E6BC"}}>{rate>0?"+":""}{rate}%</Text>
   <Text style={[s.gold,{minWidth:57,textAlign:"right"}]}>{returned.toLocaleString()}</Text>
  </View>
 })}</>
}
export function StakePicker({seats,cancel,confirm,casualOnly=false}:{seats:number;cancel:()=>void;confirm:(amount:number)=>void;casualOnly?:boolean}){
 const {width}=useWindowDimensions();
 const [revision,refresh]=useState(0);
 const {wallet,error}=useWalletData("entry"+revision);
 const balance=casualOnly?0:wallet?.coins??0;
 const [input,setInput]=useState("0");
 const amount=Number(input);
 const ok=input!=="" && validStake(amount) && amount<=balance;
 const shown=ok?amount:0;
 const [,tier,accent]=tiers.find(t=>shown>=t[0])!;
 const [rail,setRail]=useState(1);
 const pulse=useRef(new Animated.Value(1)).current;
 const reduced=useReducedMotion();
 const vibration=useNativeAuthStore(s=>s.profile?.preferences?.vibrationEnabled);
 useEffect(()=>{
  if(reduced)return;
  pulse.setValue(.86);
  const spring=Animated.spring(pulse,{toValue:1,useNativeDriver:true,speed:20,bounciness:8});
  spring.start();return ()=>spring.stop();
 },[shown,reduced,pulse]);
 const choose=(n:number)=>{setInput(String(n));if(vibration)void Haptics.selectionAsync()};
 const move=(x:number)=>{if(balance>=10)setInput(String(Math.min(balance,Math.max(10,Math.round(balance*x/rail)))))};
 const percent=balance?shown/balance*100:0;
 return <LinearGradient colors={["#061720","#123C3D","#061722"]} style={{flex:1}}>
 <KeyboardAvoidingView behavior="height" style={{flex:1}}>
 <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:width>650?36:16,paddingVertical:14,gap:12,flexGrow:1,justifyContent:"center"}}>
  <View style={s.row}>
   <Pressable onPress={cancel} accessibilityLabel="Back" hitSlop={10}><Icon name="arrow-left" size={24} color="#FFDB93"/></Pressable>
   <Text style={[s.title,{flex:1}]}>Choose your stake</Text>
   <Icon name="circle-multiple" size={20} color="#FFDC83"/><Text style={s.gold}>{wallet?wallet.coins.toLocaleString():error?"Free":"…"}</Text>
  </View>
  <View style={{flexDirection:width>=610?"row":"column",gap:12}}>
   <View style={[s.panel,{borderColor:accent,flexGrow:1,flexBasis:width>=610?"49%":"auto"}]}>
    <View style={s.row}>
     <Animated.View style={{transform:[{scale:pulse}],width:44,height:50,justifyContent:"center"}}>
      {Array.from({length:tiers.length-tiers.findIndex(t=>t[1]===tier)},(_,i)=><View key={i} style={{position:"absolute",bottom:5+i*4,width:37,height:17,borderRadius:16,borderWidth:2,borderColor:accent,backgroundColor:"#73522D"}}/>)}
     </Animated.View>
     <View style={{flex:1}}><Text style={[s.gold,{color:accent}]}>{tier.toUpperCase()} · {seats} SEATS</Text>
     <TextInput accessibilityLabel="Enter stake" selectTextOnFocus keyboardType="number-pad" editable={balance>=10} value={input} onChangeText={t=>{if(/^\d*$/.test(t))setInput(t)}} maxLength={14} style={{color:"#FFF1C5",fontWeight:"900",fontSize:26,padding:0}}/></View>
     <Icon name="pencil-outline" color={accent} size={18}/>
    </View>
    <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:5}} style={{flexGrow:0,maxHeight:38}}>
     {[0,10,50,100,250,500,1000,2500,5000].map(n=><Pressable disabled={n>balance} key={n} onPress={()=>choose(n)} style={[s.chip,{opacity:n>balance ? .4 : 1,borderColor:amount===n?accent:"#45616A"}]}><Text style={s.body}>{n||"Free"}</Text></Pressable>)}
    </ScrollView>
    <View accessible accessibilityRole="adjustable" accessibilityLabel="Stake" accessibilityValue={{min:0,max:balance,now:shown}} accessibilityActions={[{name:"increment"},{name:"decrement"}]} onAccessibilityAction={e=>choose(balance<10?0:e.nativeEvent.actionName==="increment"?Math.min(balance,shown+10):shown<20?0:shown-10)}
      onLayout={e=>setRail(e.nativeEvent.layout.width)} onStartShouldSetResponder={()=>true} onResponderGrant={e=>move(e.nativeEvent.locationX)} onResponderMove={e=>move(e.nativeEvent.locationX)} style={{height:27,justifyContent:"center",marginHorizontal:10}}>
      <View pointerEvents="none" style={{height:5,backgroundColor:"#45616A",borderRadius:4}}><View style={{width:`${percent}%`,height:5,backgroundColor:accent}}/><View style={{position:"absolute",left:`${percent}%`,top:-7,marginLeft:-9,width:19,height:19,borderRadius:10,backgroundColor:accent,borderWidth:3,borderColor:"#FFF8CE"}}/></View>
    </View>
    <View style={s.row}>{[10,Math.floor(balance/2),balance].map((n,i)=><Pressable key={i} style={[s.chip,{flex:1,opacity:n<10||n>balance ? .4 : 1}]} disabled={n<10||n>balance} onPress={()=>choose(n)}><Text style={s.body}>{["Min","Half","Max"][i]}</Text></Pressable>)}</View>
    <Text style={[s.body,!ok && {color:"#FFA79C"}]}>{casualOnly?"Free only · Stakes need two humans in a single hand.":error??(!wallet?"Checking balance…":!ok?amount>balance?"Insufficient coins. Available "+balance:"Enter 10 or more whole coins, or choose Free.":"Available after entry  ·  "+(balance-shown).toLocaleString())}</Text>
   </View>
   <View style={[s.panel,{flexGrow:1,flexBasis:width>=610?"46%":"auto"}]}>
    <Text style={s.gold}>TOTAL RETURN · STAKE INCLUDED</Text>
    {shown?<Returns amount={shown} seats={seats}/>:<Text style={[s.body,{fontSize:16,lineHeight:23}]}>Play for free or select coins to see your returns. Finish first to double your stake. Bhabhi loses the full stake.</Text>}
    {shown>0 && <Text style={[s.gold,{color:accent}]}>Maximum profit  +{shown.toLocaleString()}</Text>}
    <Text style={s.body}>Virtual coins only · No cash value. A bot continues if you leave. A human opponent is required for stakes.</Text>
   </View>
  </View>
  {!casualOnly&&wallet&&(amount>balance||balance===0)&&<RewardVideo show={()=>refresh(n=>n+1)}/>}
  <Pressable disabled={!ok} onPress={()=>{if(vibration)void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);confirm(shown)}} style={{opacity:ok?1:.45}}>
    <LinearGradient colors={[accent,"#F3C883"]} style={{borderRadius:14,minHeight:46,alignItems:"center",justifyContent:"center"}}><Text style={{fontSize:16,color:"#10272A",fontWeight:"900"}}>{shown?"Confirm "+shown.toLocaleString()+" coins":"Play free"}  →</Text></LinearGradient>
  </Pressable>
 </ScrollView></KeyboardAvoidingView></LinearGradient>
}
const s=StyleSheet.create({
 row:{flexDirection:"row",alignItems:"center",gap:8},title:{fontSize:22,fontFamily:"serif",fontWeight:"bold",color:"#FFF1D5"},
 panel:{backgroundColor:"#0A232CF2",padding:14,gap:8,borderRadius:17,borderWidth:1,borderColor:"#517374"},
 gold:{color:"#FFE1A2",fontSize:12,fontWeight:"900",letterSpacing:.5},body:{fontSize:12,lineHeight:17,color:"#D4E7E7"},
 chip:{paddingHorizontal:11,paddingVertical:8,borderWidth:1,borderColor:"#45616A",borderRadius:11,backgroundColor:"#173942",alignItems:"center"}
});
