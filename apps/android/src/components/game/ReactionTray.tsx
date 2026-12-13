import {useEquipped} from "@/store/club";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ArenaControl } from "./ArenaControl";
import { useSceneControls } from "./SceneControls";

export const WORDS=["Well played!","Nice move!","Oops!","What a hand!","Thulla!","Good luck!"];
export const EMOJIS=["😂","🔥","👏","😮","👍","🎉","😎","🤝","😅","💔","👑","🎯"];

export function ReactionTray({compact,onReact}:{compact:boolean;onReact:(value:string)=>void}) {
  const pack=useEquipped("reactions");
  const scene=useSceneControls();
  const {width}=useWindowDimensions();
  const insets=useSafeAreaInsets();
  const edge={marginLeft:insets.left,marginBottom:insets.bottom};
  const reduced=useReducedMotion();
  const [open,setOpen]=useState(!compact);
  const [words,setWords]=useState(false);
  useEffect(()=>setOpen(!compact),[compact]);
  useEffect(()=>{
    if(!compact || !open) return;
    const timeout=setTimeout(()=>setOpen(false),6500);
    return ()=>clearTimeout(timeout);
  },[compact,open,words]);
  if(!open) return <ArenaControl accessibilityLabel="Open reactions" icon="emoticon-happy-outline" compact tone="gold" onPress={()=>setOpen(true)} style={[s.trigger,edge]}/>;
  const accent=scene?.accent ?? "#ffda91";
  const choices=words?WORDS:pack?.kind==="reactions"?[...pack.icons,...EMOJIS.slice(0,6)]:EMOJIS;
  const count=choices.length/2;
  return <Animated.View entering={reduced?undefined:FadeInDown.duration(160)} style={[s.panel,edge,{width:Math.min(width-insets.left-insets.right-16,324),borderColor:accent}]}>
    <LinearGradient colors={scene?.base ?? ["#28404d","#132735","#081926"]} style={StyleSheet.absoluteFill}/>
    <View style={s.row}>
      {["Emoji","Quick replies"].map((title,i)=><Pressable accessibilityRole="tab" accessibilityState={{selected:words===!!i}} key={title}
        onPress={()=>setWords(!!i)} style={[s.tab,words===!!i && {borderBottomColor:accent}]}>
        <Text style={[s.label,{color:words===!!i?accent:scene?.foreground??"#d9e7ed"}]}>{title}</Text>
      </Pressable>)}
      <Pressable accessibilityLabel="Close reactions" accessibilityRole="button" onPress={()=>setOpen(false)} style={s.close}>
        <MaterialCommunityIcons name="close" size={20} color={scene?.foreground??"#fff"}/>
      </Pressable>
    </View>
    {[0,1].map(row=><View key={row} style={s.row}>{choices.slice(row*count,(row+1)*count).map(value=>
      <Pressable key={value} accessibilityLabel={"Send "+value} accessibilityRole="button"
        onPress={()=>{onReact(value);if(compact)setOpen(false);}}
        style={({pressed})=>[s.tile,pressed && {transform:[{scale:.9}],backgroundColor:"#ffffff35"}]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={words?[s.label,{color:scene?.foreground??"#fff"}]:s.emoji}>{value}</Text>
      </Pressable>)}</View>)}
  </Animated.View>;
}
const s=StyleSheet.create({
  trigger:{position:"absolute",left:6,bottom:4,width:44,height:44,zIndex:74},
  panel:{position:"absolute",left:8,bottom:6,zIndex:74,elevation:12,borderRadius:19,borderWidth:1,padding:8,paddingTop:2,gap:5,overflow:"hidden",backgroundColor:"#081724"},
  row:{flexDirection:"row",gap:5,alignItems:"center"},
  tab:{flex:1,height:44,justifyContent:"center",alignItems:"center",borderBottomWidth:2,borderBottomColor:"transparent"},
  close:{width:44,height:44,alignItems:"center",justifyContent:"center"},
  tile:{flex:1,minHeight:44,borderRadius:12,backgroundColor:"#ffffff12",alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"#ffffff1f"},
  label:{fontSize:12,fontWeight:"800"},emoji:{fontSize:23}
});
