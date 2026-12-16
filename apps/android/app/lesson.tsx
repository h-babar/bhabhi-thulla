import {useState} from "react";
import {View,Text,Pressable} from "react-native";
import {useRouter} from "expo-router";
import {AppScreen} from "@/components/ui/AppScreen";
import {PlayingCard} from "@/components/game/PlayingCard";
import {useT} from "@/store/language";

const lessons=[
 {title:"Follow suit",question:"Hearts led. Play a heart if you have one.",lead:["9","hearts"],hand:[["A","clubs"],["4","hearts"],["K","spades"]],correct:1,why:"You followed hearts. The highest heart leads the next trick."},
 {title:"Give a Thulla",question:"No diamonds left. Give away your highest card.",lead:["7","diamonds"],hand:[["K","spades"],["3","clubs"]],correct:0,why:"With no diamond, either card was legal. The highest diamond takes the pile."},
 {title:"Escape",question:"Play your last club to clear your hand.",lead:["A","clubs"],hand:[["3","clubs"]],correct:0,why:"You escaped. The last player holding cards loses."}
] as const;
export default function Lesson(){
 const router=useRouter(),t=useT();
 const [step,set]=useState(0),[answer,select]=useState(-1);
 const l=lessons[step]!,ok=answer===l.correct;
 return <AppScreen title="Practice" eyebrow={"0"+(step+1)+" / 03"} back>
 <View style={{backgroundColor:"#0e3841",padding:20,borderRadius:20,borderWidth:1,borderColor:"#9b8153",alignItems:"center",gap:12}}>
 <Text style={{color:"#ffd895",fontWeight:"900",fontSize:22}}>{t(l.title)}</Text>
 <Text style={{color:"white",fontSize:16}}>{t(l.question)}</Text>
 <View style={{flexDirection:"row",gap:16,alignItems:"center",flexWrap:"wrap"}}>
 <PlayingCard card={{id:"lead",rank:l.lead[0],suit:l.lead[1]}} disabled width={62}/>
 <Text style={{color:"#ffd895",fontSize:25}}>→</Text>
 {l.hand.map(([rank,suit],i)=><PlayingCard key={suit} width={66} card={{id:suit,rank,suit}} selected={answer===i} onPress={()=>select(i)} disabled={ok}/>)}
 </View>
 <Text accessibilityLiveRegion="polite" style={{color:ok?"#87ffd1":"#ffcc87"}}>{t(ok?l.why:answer===-1?"Choose a card to play":"Try another card")}</Text>
 {ok && <Pressable style={{padding:14,borderRadius:14,backgroundColor:"#ffd993"}} onPress={()=>{if(step===2)router.replace("/prepare?practice=1&tutorial=1&players=2&difficulty=easy" as never);else{set(step+1);select(-1);}}}><Text style={{fontWeight:"900"}}>{t(step===2?"Practice":"Next")}</Text></Pressable>}
 </View></AppScreen>;
}
