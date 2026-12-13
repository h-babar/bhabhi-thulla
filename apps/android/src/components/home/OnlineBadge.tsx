import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { View } from "react-native";

export function OnlineBadge({size=34}:{size?:number}) {
  return <View style={{width:size,height:size,borderRadius:size/2,backgroundColor:"#138350",padding:size*.055}}>
    <LinearGradient colors={["#ffdf88","#d89521","#b6710e"]} style={{flex:1,borderRadius:size/2,borderWidth:1.3,borderColor:"#fff1ba",alignItems:"center",justifyContent:"center"}}>
      <MaterialCommunityIcons name="cards-spade" size={size*.53} color="#003920"/>
    </LinearGradient>
  </View>;
}
