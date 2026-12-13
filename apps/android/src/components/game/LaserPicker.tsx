import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import { LASERS, type Laser, useAppearanceStore } from "@/store/appearanceStore";

export function LaserPicker({value,onChange}:{value?:Laser;onChange?:(v:Laser)=>void}) {
  const saved = useAppearanceStore(s=>s.laser);
  const apply = useAppearanceStore(s=>s.setLaser);
  const current = value ?? saved;
  return <View style={{flexDirection:"row",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between"}}>
    <Text style={{color:"#FFE2AA",fontWeight:"800",fontSize:11}}>Card laser · {current}</Text>
    <View style={{flexDirection:"row"}}>{(Object.keys(LASERS) as Laser[]).map(key =>
      <Pressable key={key} accessibilityRole="radio" accessibilityLabel={key+" card laser"} accessibilityState={{checked:current===key}}
        onPress={()=> (onChange ?? apply)(key)} style={{width:36,height:44,alignItems:"center",justifyContent:"center"}}>
        <View style={{backgroundColor:LASERS[key],height:25,width:25,borderRadius:13,borderWidth:current===key?2:0,borderColor:"#fff",justifyContent:"center",alignItems:"center"}}>
          {current===key && <MaterialCommunityIcons name="check-bold" color="#061F2C" size={15}/>}
        </View>
      </Pressable>)}</View>
  </View>;
}
