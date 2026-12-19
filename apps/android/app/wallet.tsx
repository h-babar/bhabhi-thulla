import {useState} from "react";
import {View,Text,Pressable,StyleSheet} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {AppScreen} from "@/components/ui/AppScreen";
import {useOfflineWallet} from "@/store/offlineWallet";
import {useWalletData} from "@/components/StakePicker";
import {useNativeAuthStore} from "@/store/authStore";

export default function Wallet(){
 const [refresh,update]=useState(0);
 const {wallet,error}=useWalletData("wallet"+refresh);
 const local=useOfflineWallet();
 const guest=useNativeAuthStore(s=>s.guest);
 const [filter,set]=useState("All");
 const entries=[...(wallet?.transactions??[]),...(local?.history??[]).map(x=>({...x,kind:"Offline",room:"Offline"}))].sort((a,b)=>b.at-a.at);
 const rows=entries.filter(e=>filter==="All" || (filter==="Earnings" && (e.kind==="Payout" || e.kind==="Offline" && e.delta>0)) || (filter==="Losses" && (e.kind==="Loss" || e.kind==="Offline" && e.delta<0)) || (filter==="Purchase"&&e.kind.startsWith("Purchase")) || (filter==="Reward"&&e.delta>0&&!["Payout","Refund","Offline"].includes(e.kind)) || filter===e.kind);
 return <AppScreen title="Royal Wallet" eyebrow="COINS · NO CASH VALUE" back right={<Pressable onPress={()=>update(x=>x+1)} style={s.tap}><Text style={s.gold}>Refresh</Text></Pressable>}>
  <LinearGradient colors={["#19544F","#0D2333"]} style={s.card}>
   <Text style={s.gold}>AVAILABLE ONLINE</Text>
   <Text style={{fontSize:32,fontWeight:"900",color:"#FFE2A7"}}>{wallet?wallet.coins.toLocaleString():"—"}</Text>
   <Text style={s.body}>Reserved  {wallet?.reserved??0}      •      Offline  {local?.coins??0} {guest && !wallet?"   •   Guest  "+guest.coins:""}</Text>
   <Text style={s.body}>{error??"Offline coins stay on this device. Only your verified online balance can be staked."}</Text>
   {wallet?.slips.filter(x=>x.status==="active").map(x=><Text key={x.matchId} style={s.gold}>Table {x.room}   ·   {x.amount} held</Text>)}
  </LinearGradient>
  <View style={{flexDirection:"row",gap:6,flexWrap:"wrap"}}>{["All","Earnings","Losses","Reward","Purchase","Refund","Offline"].map(k=><Pressable key={k} style={[s.tap,filter===k && {backgroundColor:"#366159"}]} onPress={()=>set(k)}><Text style={s.gold}>{k}</Text></Pressable>)}</View>
  {!rows.length && <Text style={s.body}>No recent transactions in this category.</Text>}
  {rows.map((e,i)=>{
   const slip=wallet?.slips.find(x=>x.matchId===e.matchId);
   const net=slip && slip.returned!==null && ["Payout","Loss","Break even"].includes(e.kind)?slip.returned-slip.amount:undefined;
   return <View key={i} style={[s.card,{flexDirection:"row",alignItems:"center"}]}>
    <View style={{flex:1,gap:5}}><Text style={s.gold}>{e.kind} {e.room} {net!==undefined?" · Net "+(net>0?"+":"")+net:""}</Text>
    <Text style={s.body}>{new Date(e.at).toLocaleString()} {e.matchId?" · "+e.matchId:""}</Text></View>
    <View style={{alignItems:"flex-end"}}><Text style={[s.gold,{color:e.delta<0?"#FFA79D":"#8CE4BC"}]}>{e.delta>0?"+":""}{e.delta}</Text><Text style={s.body}>Balance {e.balance}</Text></View>
   </View>
  })}
 </AppScreen>
}
const s=StyleSheet.create({card:{padding:15,borderRadius:16,backgroundColor:"#102C39",borderWidth:1,borderColor:"#486269",gap:7},tap:{padding:12,backgroundColor:"#173446",borderRadius:12},body:{color:"#CDDCDF",fontSize:12},gold:{color:"#FFDB95",fontWeight:"800",fontSize:14}});
