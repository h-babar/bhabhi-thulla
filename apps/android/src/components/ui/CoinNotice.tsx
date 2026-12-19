import {RoyalReward,type Award} from "@/components/ui/RoyalReward";
import {useNativeAuthStore} from "@/store/authStore";
import {Phrase} from "@/store/language";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { colors } from "@/theme/tokens";

export function useCoinNotice() {
  const [amount, setAmount] = useState<number>();
  const [award,celebrate]=useState<Award>();
  const day=useNativeAuthStore(s=>s.dailyReward?.nextRewardDay??1);
  function show(value:number){
   if(!value){setAmount(0);return}
   const auth=useNativeAuthStore.getState();
   celebrate({amount:value,label:day===7?"Legendary chest":"Daily streak · Day "+day,source:"chest",balance:auth.profile?.coins??auth.guest?.coins});
  }
  useEffect(() => {
    if (amount === undefined) return;
    const timer = setTimeout(() => setAmount(undefined), 3000);
    return () => clearTimeout(timer);
  }, [amount]);
  const dismiss = () => setAmount(undefined);
  const notice = award?<RoyalReward award={award} close={()=>celebrate(undefined)}/>:amount === undefined ? null : <Modal transparent visible animationType="fade" onRequestClose={dismiss}>
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss daily reward" onPress={dismiss}
      style={{flex:1,justifyContent:"center",alignItems:"center",backgroundColor:"#03131DA8"}}>
      <LinearGradient colors={["#21555B","#102C3A","#091E2B"]} style={{width:310,maxWidth:"92%",padding:22,alignItems:"center",gap:8,borderColor:"#EAC379",borderWidth:1.5,borderRadius:22}}>
        <View style={{flexDirection:"row",alignItems:"center",gap:16}}>
          <View style={{width:52,height:1,backgroundColor:"#DCB86E"}}/>
          <LinearGradient colors={["#FFEDAF","#DC9635"]} style={{padding:12,borderRadius:32}}>
            <MaterialCommunityIcons name={amount ? "gift-open-outline" : "alert-circle-outline"} size={30} color="#553717"/>
          </LinearGradient>
          <View style={{width:52,height:1,backgroundColor:"#DCB86E"}}/>
        </View>
        <Text style={{color:colors.goldBright,fontWeight:"800",fontSize:10,letterSpacing:2}}><Phrase label={"DAILY REWARD"}/></Text>
        <Text accessibilityLiveRegion="polite" style={{color:colors.ivory,fontWeight:"900",fontSize:26}}>{amount ? "+" + amount + " coins" : "No coins added"}</Text>
        <Text style={{color:colors.ivoryMuted,fontSize:12}}>{amount ? "Added to your balance" : "Check your reward status and try again."}</Text>
      </LinearGradient>
    </Pressable>
  </Modal>;
  return { show, notice };
}
