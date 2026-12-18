import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import { LASERS, type Laser, useAppearanceStore } from "@/store/appearanceStore";

export function LaserPicker({value,onChange,height}:{height?:number;value?:Laser;onChange?:(v:Laser)=>void}) {
  const saved = useAppearanceStore(s=>s.laser);
  const apply = useAppearanceStore(s=>s.setLaser);
  const current = value ?? saved;
  return <View style={{flexDirection:"row",height,flexWrap:height?"nowrap":"wrap",alignItems:"center",justifyContent:"space-between"}}>
    <Text numberOfLines={1} adjustsFontSizeToFit style={{flexShrink:1,color:"#FFE2AA",fontWeight:"800",fontSize:11}}>{height?"Laser":"Card laser"} · {current}</Text>
    <View style={{flexDirection:"row",...(height?{width:"69%"}:{})}}>{(Object.keys(LASERS) as Laser[]).map(key =>
      <Pressable key={key} accessibilityRole="radio" accessibilityLabel={key+" card laser"} accessibilityState={{checked:current===key}}
        onPress={()=> (onChange ?? apply)(key)} style={{...(height?{flex:1,height}:{width:36,height:44}),alignItems:"center",justifyContent:"center"}}>
        <View style={{backgroundColor:LASERS[key],height:height?Math.min(24,height*.72):25,width:height?Math.min(24,height*.72):25,borderRadius:13,borderWidth:current===key?2:0,borderColor:"#fff",justifyContent:"center",alignItems:"center"}}>
          {current===key && <MaterialCommunityIcons name="check-bold" color="#061F2C" size={15}/>}
        </View>
      </Pressable>)}</View>
  </View>;
}
