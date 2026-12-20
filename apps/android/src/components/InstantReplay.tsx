import {MaterialCommunityIcons} from "@expo/vector-icons";
import {LinearGradient} from "expo-linear-gradient";
import {useEffect,useState} from "react";
import {View,Pressable,Text,ScrollView,Modal} from "react-native";
import type {ResolvedTrick} from "@getaway-cards/shared";
import {PlayingCard} from "./game/PlayingCard";
import {useAppearanceStore} from "@/store/appearanceStore";

export function InstantReplay({big,final,fastest,recovery,resolution}:{fastest?:ResolvedTrick;recovery?:ResolvedTrick;resolution?:ResolvedTrick;big?:ResolvedTrick;final?:ResolvedTrick}){
 const [clip,open]=useState<ResolvedTrick>(),[count,set]=useState(1),[paused,pause]=useState(false);
 const [title,label]=useState(""),[next,follow]=useState<ResolvedTrick>();
 const deck=useAppearanceStore(s=>s.cardFaceThemeId);
 useEffect(()=>{
   if(!clip || paused || count>=clip.plays.length)return;
   const timer=setTimeout(()=>set(n=>n+1),850);
   return ()=>clearTimeout(timer);
 },[clip,count,paused]);
 const button=(name:string,fn:()=>void)=><Pressable key={name} onPress={fn} style={{backgroundColor:"#214355",padding:12,borderRadius:14}}><Text style={{color:"#ffdd96",fontWeight:"800"}}>{name}</Text></Pressable>;
 const play=(trick:ResolvedTrick,name="",second?:ResolvedTrick)=>{label(name);follow(second);set(1);pause(false);open(trick);};

 const highlight=(name:string,detail:string,icon:React.ComponentProps<typeof MaterialCommunityIcons>["name"],accent:string,tint:string,fn:()=>void)=>(
   <Pressable accessibilityRole="button" accessibilityLabel={"Replay "+name+", "+detail} onPress={fn}
     style={({pressed})=>({flexBasis:164,flexGrow:1,flexShrink:1,opacity:pressed ? 0.78:1,transform:[{scale:pressed ? 0.98:1}]})}>
     <LinearGradient colors={[tint,"#0B2030"]} start={{x:0,y:0}} end={{x:1,y:1}}
       style={{flex:1,flexDirection:"row",alignItems:"center",gap:8,minHeight:62,padding:10,borderRadius:15,borderWidth:1,borderColor:accent+"70"}}>
       <View style={{backgroundColor:accent+"18",padding:6,borderRadius:12}}>
         <MaterialCommunityIcons name={icon} color={accent} size={20}/>
       </View>
       <View style={{flex:1,gap:3}}>
         <Text style={{color:"#FFFAEE",fontWeight:"800",fontSize:13}}>{name}</Text>
         <Text style={{color:accent,fontSize:11,fontWeight:"600"}}>{detail}</Text>
       </View>
       <MaterialCommunityIcons name="play-circle" size={22} color={accent}/>
     </LinearGradient>
   </Pressable>
 );
 if(!big && !final && !fastest && !(recovery&&resolution))return null;
 return <View style={{flexDirection:"row",flexWrap:"wrap",gap:8,width:"100%"}}>
 {fastest&&highlight("Fastest escape","First out","lightning-bolt","#88D9FF","#193E59",()=>play(fastest,"First escape"))}
 {recovery&&resolution&&highlight("Comeback","Pickup to escape","trending-up","#81EDD2","#124843",()=>play(recovery,"Comeback · Pickup",resolution))}
 {big&&highlight("Biggest Thulla",big.cardCount+" cards taken","cards-playing-outline","#FFAF90","#5C3034",()=>play(big,"Biggest Thulla"))}
 {final&&final.id!==big?.id&&highlight("Final trick","Last play","trophy-outline","#FFDA88","#503D22",()=>play(final,"Final trick"))}
 {clip && <Modal transparent animationType="fade" onRequestClose={()=>open(undefined)}>
 <ScrollView style={{backgroundColor:"#031621f8"}} contentContainerStyle={{flexGrow:1,alignItems:"center",justifyContent:"center",padding:20,gap:14}}>
 <Text style={{fontSize:22,color:"#ffdd96",fontWeight:"900"}}>{title||(clip.hasThulla?"Thulla":"Final trick")} · {count}/{clip.plays.length}</Text>
 <View style={{flexDirection:"row",flexWrap:"wrap",justifyContent:"center",gap:8}}>{clip.plays.map((p,i)=><View key={p.playerId+i} style={{width:78,alignItems:"center",gap:5,opacity:i<count?1:0}}>
 <PlayingCard card={p.card} width={62} disabled styleId={deck} winning={count===clip.plays.length && clip.winnerId===p.playerId}/>
 <Text numberOfLines={1} style={{color:p.offSuit?"#ffad88":"white"}}>{p.username}</Text>
 </View>)}</View>
 <Text style={{color:"white"}}>{count===clip.plays.length?(clip.hasThulla?clip.pickedUpByName+" picks up "+clip.cardCount+" cards":clip.winnerName+" clears the table"):"Lead suit · "+clip.leadSuit}</Text>
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:10}}>{next&&button("See escape →",()=>play(next,"Comeback · Escape"))}{button("Replay",()=>play(clip,title,next))}{button(paused?"Resume":"Pause",()=>pause(!paused))}{button("Close",()=>open(undefined))}</View>
 </ScrollView></Modal>}
 </View>;
}
