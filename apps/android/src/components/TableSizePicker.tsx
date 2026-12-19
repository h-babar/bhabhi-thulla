import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import {LinearGradient} from "expo-linear-gradient";
import {Pressable,ScrollView,StyleSheet,Text,useWindowDimensions,View} from "react-native";
import {AppScreen} from "./ui/AppScreen";
import {ClubArtwork} from "./ui/ClubArtwork";

const rooms=[
 {count:4,scene:"garden",name:"Jade Garden",accent:"#87f4c9",felt:"#086054",hands:"13 cards each"},
 {count:5,scene:"city",name:"Sapphire City",accent:"#9ddaff",felt:"#194b88",hands:"10–11 cards each"},
 {count:6,scene:"palace",name:"Royal Palace",accent:"#ffdc8e",felt:"#802d50",hands:"8–9 cards each"}
] as const;

export function TableSizePicker({back,choose}:{back:()=>void;choose:(n:number)=>void}){
 const {width,height}=useWindowDimensions();
 const row=width>=550,small=row&&height<390;
 const scale=small?0.76:row&&width<710?0.88:1;
 return <AppScreen title="How many players?" eyebrow="ONLINE MATCH" back onBack={back} scroll={false}
 right={<Text style={s.step}>NEXT  ·  STAKES</Text>}>
 <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{flexGrow:1,justifyContent:"center",gap:small?7:14}}>
  <View style={{flexDirection:row?"row":"column",gap:row&&width<710?8:14,justifyContent:"center"}}>
   {rooms.map(({count,scene,name,accent,felt,hands})=>
    <Pressable key={count} accessibilityRole="button" accessibilityLabel={count+" players, "+hands+", first place earns "+(count*10-10)+" base rank points"} onPress={()=>choose(count)}
     style={({pressed})=>[s.room,row&&{flex:1,maxWidth:370},pressed&&{transform:[{scale:0.97}]},{borderColor:accent+"99",paddingVertical:small?8:14}]}>
     <ClubArtwork scene={scene} vertical/>
     <LinearGradient colors={["#05132490","#05132418","#041529f7"]} style={StyleSheet.absoluteFill}/>
     <Text style={[s.step,{color:accent}]}>{name.toUpperCase()}</Text>
     <View style={{width:146*scale,height:99*scale,justifyContent:"center",alignItems:"center"}}>
      <LinearGradient colors={[felt,"#081e30"]} style={[s.felt,{width:124*scale,height:68*scale,borderColor:accent}]}>
       <View style={[s.felt,{width:"90%",height:"81%",borderWidth:1,borderColor:accent+"70"}]}>
        <Icon name="cards-spade" color={accent} size={24*scale}/>
       </View>
      </LinearGradient>
      {Array.from({length:count},(_,i)=>{
       const theta=i*2*Math.PI/count;
       return <View key={i} style={[s.seat,{borderColor:accent,backgroundColor:i?"#102234":accent,transform:[{translateX:61*scale*Math.sin(theta)},{translateY:34*scale*Math.cos(theta)}]}]}>
        <Icon name="account" size={14} color={i?accent:"#102234"}/>
       </View>
      })}
     </View>
     <Text style={[s.title,small&&{fontSize:19}]}>{count} players</Text>
     <Text style={s.note}>{hands}</Text>
     <View style={[s.cta,{backgroundColor:accent,marginTop:small?5:10}]}>
      <Icon name="trophy" color="#091f30" size={16}/>
      <Text style={{fontWeight:"900",color:"#091f30",fontSize:12}}>1st +{count*10-10} RP</Text>
      <Icon name="arrow-right" color="#091f30" size={17}/>
     </View>
    </Pressable>)}
  </View>
  <Text style={s.note}>Choose a seat count to continue. Bots fill empty seats. Rank points require another human.</Text>
 </ScrollView>
 </AppScreen>
}
const s=StyleSheet.create({
 room:{alignItems:"center",overflow:"hidden",borderRadius:20,borderWidth:1,backgroundColor:"#0b2639",gap:2},
 step:{fontSize:10,fontWeight:"900",letterSpacing:1.5,color:"#ffda8a"},
 title:{color:"#fff8eb",fontSize:23,fontWeight:"900"},
 note:{color:"#cee3ed",fontSize:12,textAlign:"center",lineHeight:16},
 felt:{alignItems:"center",justifyContent:"center",borderWidth:2,borderRadius:50},
 seat:{position:"absolute",width:21,height:21,borderRadius:11,borderWidth:1.5,alignItems:"center",justifyContent:"center"},
 cta:{flexDirection:"row",alignItems:"center",justifyContent:"space-evenly",width:"88%",borderRadius:12,minHeight:35}
})
