import {useTableAccess} from "@/store/useTableAccess";
import { memo } from "react";
import { Animated, Image, StyleSheet, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { PlayingCard } from "@/components/game/PlayingCard";
import { tableArtwork } from "@/components/game/ArenaBackdrop";
import { useClubMotion } from "@/components/ui/ClubMotion";
import { useAppearanceStore } from "@/store/appearanceStore";

const hand = [
  {id:"club-q",rank:"Q",suit:"hearts",side:-1},
  {id:"club-k",rank:"K",suit:"clubs",side:1},
  {id:"club-a",rank:"A",suit:"spades",side:0}
] as const;

export const HomeTableArt = memo(function HomeTableArt({compact,portrait,welcome=false}:{compact:boolean;portrait:boolean;welcome?:boolean}) {
  const hour=new Date().getHours();
  const id = useTableAccess().id;
  const deck = useAppearanceStore(s=>s.cardFaceThemeId);
  const {entrance,drift} = useClubMotion(true);
  const {width,height} = useWindowDimensions();
  const welcomeFan = welcome && width>height && width>=630;
  const size = welcome ? Math.min(130,height*0.212,width*0.12) : portrait ? 88 : Math.min(width * 0.135, compact ? height < 430 ? 99 : 109 : 157);
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Image source={tableArtwork(id) ?? require("../../../assets/arena-sanctum-v6.png")} resizeMethod="resize"
      fadeDuration={0} resizeMode="cover" style={[StyleSheet.absoluteFill,{width:"100%",height:"100%"}]} />
    <LinearGradient colors={["#061920","#071F28ED","#071E2866","#00162122"]} locations={[0,0.32,0.62,1]}
      start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill}/>
    <LinearGradient colors={hour<6||hour>=18?["#28105066","#00151C00","#020D23AA"]:["#FFCC6A33","#00151C00","#02161E77"]} style={StyleSheet.absoluteFill}/>
    {!welcome&&<Animated.View style={{position:"absolute",top:"-25%",height:"150%",width:"30%",opacity:.16,transform:[{translateX:drift.interpolate({inputRange:[0,1],outputRange:[width*.05,width*.65]})},{rotate:"24deg"}]}}>
      <LinearGradient colors={["#ffdb9200","#ffedaf","#ffdb9200"]} start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill}/>
    </Animated.View>}
    {(!welcome || welcomeFan) && <Animated.View style={{position:"absolute",left:welcome?(width-Math.min(width-24,1160))/2+(Math.min(width-24,1160)-26)*0.25:portrait?"50%":"76%",top:welcome?"48%":portrait?"62%":"49%",
      transform:[{translateY:drift.interpolate({inputRange:[0,1],outputRange:[3,-4]})}]}}>
      {hand.map(({side,...card})=><Animated.View key={card.id} style={{
        position:"absolute",left:-size/2,top:-size*.74,width:size,height:size*1.4,
        borderRadius:size*.07,backgroundColor:"#F8E8C2",shadowColor:"#001018",shadowRadius:14,shadowOpacity:.55,
        shadowOffset:{width:0,height:9},elevation:5,
        transform:[{perspective:540},{translateY:drift.interpolate({inputRange:[0,.5,1],outputRange:side?[side*4,0,side*-4]:[0,-6,0]})},{rotateY:drift.interpolate({inputRange:[0,1],outputRange:side<0?["-6deg","5deg"]:["5deg","-6deg"]})},{translateX:entrance.interpolate({inputRange:[0,1],outputRange:[0,side*size*.66]})},
          {translateY:entrance.interpolate({inputRange:[0,1],outputRange:[22,side ? size*.14 : -size*.04]})},
          {rotate:entrance.interpolate({inputRange:[0,1],outputRange:["0deg",String(side*23-4)+"deg"]})}]}}>
        <PlayingCard card={card} width={size} styleId={deck} disabled flat />
      </Animated.View>)}
    </Animated.View>}
  </View>;
});
