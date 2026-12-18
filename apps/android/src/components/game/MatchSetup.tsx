import {useTableAccess} from "@/store/useTableAccess";
import {Phrase} from "@/store/language";
import {SalonInlay} from "./SalonInlay";
import { CardEffectPicker } from "./CardAura";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRef, useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LASERS, useAppearanceStore } from "@/store/appearanceStore";
import { getCardTheme, MOBILE_CARD_THEMES } from "@/theme/gameAppearance";
import { DEFAULT_ATMOSPHERE, TABLE_ATMOSPHERES, getTableAtmosphere } from "@/theme/tableAtmosphere";
import { tableArtwork } from "./ArenaBackdrop";
import { PlayingCard } from "./PlayingCard";
import { LaserPicker } from "./LaserPicker";
import { TablePreparation } from "./TablePreparation";

const pairings = [
  ["palace","royal"],["aurora","midnight"],["simple-jungle","jade"],
  ["deco-obsidian","black"],["embers","sunset"],["cosmos","galaxy"]
] as const;

function Stepper({label,name,step}:{label:string;name:string;step:(n:number)=>void}) {
  const arrow=(n:number)=><Pressable key={n} accessibilityRole="button" accessibilityLabel={(n<0?"Previous ":"Next ")+label}
      onPress={()=>step(n)} style={s.arrow}>
      <MaterialCommunityIcons name={n<0?"chevron-left":"chevron-right"} size={22} color="#FFE5AD"/>
    </Pressable>;
  return <View style={s.row}>{arrow(-1)}<View style={{flex:1,alignItems:"center"}}><Text style={s.label}>{label.toUpperCase()}</Text><Text numberOfLines={1} style={s.name}>{name}</Text></View>{arrow(1)}
  </View>;
}

export function MatchSetup({cancel,proceed}:{cancel:()=>void;proceed:()=>void}) {
  const {width,height}=useWindowDimensions();
  const wide=width>=660;
  const saved=useAppearanceStore.getState();
  const {member,id}=useTableAccess();
  const available=TABLE_ATMOSPHERES.filter(p=>member || !p.membersOnly);
  const [choice,setTable]=useState(id);
  const table=available.some(p=>p.id===choice)?choice:DEFAULT_ATMOSPHERE;
  const [deck,setDeck]=useState(getCardTheme(saved.cardFaceThemeId).id);
  const [cardEffect,setCardEffect]=useState(saved.cardEffect);
  const [laser,setLaser]=useState(saved.laser);
  const [loading,setLoading]=useState(false);
  const suggestion=useRef(0);
  const preset=getTableAtmosphere(table);
  const size=Math.min(94,Math.max(60,height*0.205));
  const suggest=()=>{
    let next=pairings[suggestion.current++ % pairings.length]!;
    if(next[0]===table) next=pairings[suggestion.current++ % pairings.length]!;
    setTable(next[0]);setDeck(next[1]);
  };
  const begin=()=>{
    if(loading)return;
    useAppearanceStore.setState({atmosphereId:table,tableThemeId:preset.tableThemeId??saved.tableThemeId,cardFaceThemeId:deck,laser,cardEffect});
    setLoading(true);
  };
  if(loading)return <View style={{flex:1}}><TablePreparation onReady={proceed}/></View>;
  return <SafeAreaView style={{flex:1,backgroundColor:"#061624"}}>
    <ScrollView contentContainerStyle={{flexGrow:1,justifyContent:"center",padding:12}}>
      <View style={[s.panel,wide && {flexDirection:"row"}]}>
        <View style={[s.preview,wide && {flex:1}]}>
          <Image source={tableArtwork(table)} resizeMode="cover" fadeDuration={0} style={[StyleSheet.absoluteFill,{width:"100%",height:"100%"}]}/>
          {preset.category==="deco" && <View style={{position:"absolute",left:"9%",right:"9%",top:"11%",bottom:"11%",borderRadius:500,overflow:"hidden",borderWidth:2,borderColor:preset.secondary}}><SalonInlay id={table} preview/></View>}
          <LinearGradient colors={["#04162599","#04162500","#041625CC"]} style={StyleSheet.absoluteFill}/>
          <Text style={[s.label,{position:"absolute",top:14}]}>{preset.caption.toUpperCase()}</Text>
          <View pointerEvents="none" style={{flexDirection:"row",alignItems:"center"}}>
            {(["Q","A","K"] as const).map((rank,i)=><View key={rank} style={{marginHorizontal:-size*.13,zIndex:i===1?2:1,marginTop:i===1?0:26}}>
              <PlayingCard width={size} card={{id:rank,rank,suit:i===0?"hearts":i===1?"spades":"clubs"}} disabled styleId={deck} rotation={(i-1)*14} effectPreview={i===1?cardEffect:undefined} highlight={i===1} laser={LASERS[laser]}/>
            </View>)}
          </View>
          <Pressable accessibilityRole="button" onPress={suggest} style={s.suggest}>
            <MaterialCommunityIcons name="shuffle-variant" size={18} color="#FFDE96"/><Text style={s.text}><Phrase label={"Suggest a pairing"}/></Text>
          </Pressable>
        </View>
        <View style={[s.controls,wide && {width:Math.min(405,width*.49)}]}>
          <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}>
            <Text style={{color:"#FFF6DC",fontSize:21,fontWeight:"900"}}>Your table</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Cancel setup" onPress={cancel} hitSlop={8}><MaterialCommunityIcons name="close" color="#B9DAD8" size={22}/></Pressable>
          </View>
          <Stepper label="Table" name={preset.name} step={n=>setTable(available[(available.indexOf(preset)+n+available.length)%available.length]!.id)}/>
          <Stepper label="Cards" name={getCardTheme(deck).name} step={n=>setDeck(MOBILE_CARD_THEMES[(MOBILE_CARD_THEMES.findIndex(c=>c.id===deck)+n+MOBILE_CARD_THEMES.length)%MOBILE_CARD_THEMES.length]!.id)}/>
          <CardEffectPicker value={cardEffect} onChange={setCardEffect}/>
          <LaserPicker value={laser} onChange={setLaser}/>
          <View style={{flexDirection:"row",gap:10}}>
            <Pressable accessibilityRole="button" onPress={()=>{setTable(DEFAULT_ATMOSPHERE);setDeck("vintage");setCardEffect("Off");setLaser("Mint");}} style={[s.action,{backgroundColor:"#21434F"}]}><Text style={s.text}><Phrase label={"Defaults"}/></Text></Pressable>
            <Pressable accessibilityRole="button" onPress={begin} style={[s.action,{flex:1.6,backgroundColor:"#FFD68A"}]}><Text style={[s.text,{color:"#0D2433"}]}>Continue  →</Text></Pressable>
          </View>
        </View>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

export function useMatchSetup(){
  const [pending,setPending]=useState<(()=>void | Promise<void>)|null>(null);
  const cancel=()=>setPending(null);
  return {ask:(action:()=>void | Promise<void>)=>setPending(()=>action), dialog:pending &&
    <Modal visible animationType="none" onRequestClose={cancel}>
      <MatchSetup cancel={cancel} proceed={async()=>{try{await pending();}finally{cancel();}}}/>
    </Modal>};
}
const s=StyleSheet.create({
  panel:{alignSelf:"center",width:"100%",maxWidth:930,borderRadius:22,borderWidth:1,borderColor:"#967B4F",overflow:"hidden",backgroundColor:"#102D39"},
  preview:{minHeight:232,alignItems:"center",justifyContent:"center",paddingBottom:16},
  controls:{padding:15,gap:9,justifyContent:"center"},
  row:{flexDirection:"row",alignItems:"center",backgroundColor:"#081F2C",borderRadius:13,padding:3,borderColor:"#36525A",borderWidth:1},
  arrow:{width:44,height:44,alignItems:"center",justifyContent:"center"},
  label:{color:"#FFDC9B",letterSpacing:1.7,fontSize:9,fontWeight:"800"},
  name:{color:"#FFF7E6",fontWeight:"800",fontSize:15,marginTop:2},
  suggest:{position:"absolute",bottom:12,flexDirection:"row",alignItems:"center",gap:8,borderRadius:24,paddingHorizontal:16,height:42,backgroundColor:"#071C2DEE",borderColor:"#D7AE66",borderWidth:1},
  action:{flex:1,height:46,borderRadius:13,alignItems:"center",justifyContent:"center"},
  text:{color:"#FFF6DD",fontWeight:"800",fontSize:14}
});
