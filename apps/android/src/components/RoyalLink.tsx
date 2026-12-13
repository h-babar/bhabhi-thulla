import {Text,Pressable,View} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {useRouter} from "expo-router";
import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import {useT} from "@/store/language";
export function RoyalLink({daily=false}:{daily?:boolean}){
 const t=useT(),router=useRouter();
 return <Pressable onPress={()=>router.push((daily?"/royal?daily=1":"/royal") as never)}>
 <LinearGradient colors={["#463262","#1b324c","#174649"]} start={{x:0,y:0}} end={{x:1,y:1}} style={{marginVertical:5,borderWidth:1,borderColor:"#927351",borderRadius:17,padding:13,flexDirection:"row",alignItems:"center",gap:12}}>
 <Icon name={daily?"treasure-chest":"crown"} size={30} color="#ffdb91"/>
 <View style={{flex:1}}><Text style={{color:"#ffe3a4",fontSize:17,fontWeight:"900"}}>{t(daily?"Daily challenges":"Royal Collection")}</Text><Text style={{color:"#d4e9fa"}}>{t(daily?"Royal Collection":"Daily challenges")}   ·   {t("Shop")}</Text></View><Icon name="chevron-right" size={24} color="#ffdb91"/>
 </LinearGradient></Pressable>;
}
