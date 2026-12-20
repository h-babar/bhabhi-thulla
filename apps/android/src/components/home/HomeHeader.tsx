import {useState} from "react";
import {useRouter} from "expo-router";
import {MaterialCommunityIcons as Icon} from "@expo/vector-icons";
import {LinearGradient} from "expo-linear-gradient";
import {Animated,Pressable,StyleSheet,Text,View,useWindowDimensions} from "react-native";
import {journeyLevels,rankTier,type WorldPlayer} from "@getaway-cards/shared";
import {PlayerAvatar} from "@/components/ui/PlayerAvatar";
import {useClubMotion} from "@/components/ui/ClubMotion";
import {useEquipped} from "@/store/club";

interface HomeHeaderProps {
 compact:boolean; portrait?:boolean; name:string; rank:string; level:number; xp:number;
 currentLevelXp:number; nextLevelXp:number; coins:number; avatarUrl?:string; avatarId?:string;
 guest:boolean; socialBadge:number; notificationBadge:number; world?:WorldPlayer;
 onProfile:()=>void; onSaveProgress:()=>void; onSocial:()=>void;
 onNotifications:()=>void; onSettings:()=>void;
}
const gold="#ffe4a2",mint="#85ebd1";
const press=({pressed}:{pressed:boolean})=>pressed&&s.down;

export function HomeHeader(p:HomeHeaderProps){
 const router=useRouter();
 const {entrance,drift}=useClubMotion(true);
 const frame=useEquipped("frame");
 const {width}=useWindowDimensions();
 const [span,measure]=useState(0);
 // Measure after the tab rail and safe area have taken their share.
 const available=span||width-90;
 const narrow=available<695,small=available<445;
 const level=Math.min(10,Math.max(1,p.level));
 const prestige=level===10?1+Math.max(0,Math.floor((p.xp-11340)/5000)):0;
 const needed=prestige?5000:Math.max(1,p.nextLevelXp);
 const earned=prestige?Math.max(0,p.xp-11340)%5000:p.currentLevelXp;
 const progress=Math.max(0,Math.min(1,earned/needed));
 const title=p.guest?"Guest":journeyLevels[level-1]??p.rank;
 const accent=frame?.color??(prestige?gold:mint);
 const size=small?37:p.compact?46:60;
 const league=p.world&&rankTier(p.world.career);
 const xp=earned.toLocaleString()+" / "+needed.toLocaleString()+" XP";
 return <View onLayout={e=>measure(e.nativeEvent.layout.width)} style={[s.root,{paddingHorizontal:narrow?8:p.compact?15:25,minHeight:p.compact?66:88,gap:narrow?5:12}]}>
  <LinearGradient colors={["#114944","#0c2a38","#081b2c"]} start={{x:0,y:0}} end={{x:1,y:.6}} style={StyleSheet.absoluteFill}/>
  <LinearGradient pointerEvents="none" colors={["#ecc17b00","#f1d18f","#66bea6","#ecc17b00"]} start={{x:0,y:0}} end={{x:1,y:0}} style={s.rule}/>
  <Pressable accessibilityRole="button" accessibilityLabel={"Open Profile, "+p.name+", "+title+", level "+level+", "+xp}
   onPress={p.onProfile} style={state=>[s.identity,press(state)]}>
   <View style={{alignItems:"center",justifyContent:"center",marginBottom:4}}>
    <LinearGradient colors={[accent,"#204a4e","#e3b66c"]} style={s.rim}>
     <Animated.View pointerEvents="none" style={{position:"absolute",width:size+6,height:size+6,borderRadius:size,borderWidth:2,borderColor:prestige?"#db97ff":level>=5?"#ffcf77":"#74e9da",opacity:drift.interpolate({inputRange:[0,1],outputRange:[.52,1]}),transform:[{rotate:drift.interpolate({inputRange:[0,1],outputRange:["-50deg","230deg"]})}]}}>
       <View style={{alignSelf:"center",width:7,height:7,marginTop:-4,backgroundColor:"#fff1bb",transform:[{rotate:"45deg"}]}}/>
     </Animated.View>
     <PlayerAvatar name={p.name} avatarId={p.avatarId} url={p.avatarUrl} size={size}/>
    </LinearGradient>
    {!!frame&&<Icon name="crown" size={19} color={gold} style={s.crown}/>}
    <View style={s.level}><Text style={s.levelText}>LV {level}</Text></View>
   </View>
   <View style={s.copy}>
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.78} style={[s.name,{fontSize:p.compact?18:23}]}>{p.name}</Text>
    <View style={s.meta}>
     <Text style={[s.title,{color:accent}]} numberOfLines={1}>{title}{prestige?"  ✦ "+prestige:""}</Text>
     {available>=740&&!p.guest&&<Text style={s.xp} numberOfLines={1}>{xp}</Text>}
    </View>
    {!p.guest&&<View style={s.track} accessibilityRole="progressbar" accessibilityValue={{min:0,max:needed,now:Math.min(needed,earned)}}>
     <Animated.View style={{width:(100*progress)+"%" as `${number}%`,height:5,transformOrigin:"left",transform:[{scaleX:entrance}]}}>
      <LinearGradient colors={["#25b59c",mint,gold]} start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill}/>
      <Animated.View style={{position:"absolute",right:0,width:6,height:5,backgroundColor:"white",opacity:drift}}/>
     </Animated.View>
    </View>}
   </View>
  </Pressable>
 {p.guest&&!small&&<Pressable accessibilityLabel="Save progress" accessibilityRole="button" onPress={p.onSaveProgress} style={st=>[s.tool,s.save,press(st)]}>
  <Icon name="cloud-upload-outline" size={20} color={mint}/>{!narrow&&<Text style={s.small}>Save progress</Text>}
 </Pressable>}
 {!p.guest&&available>=550&&<Pressable accessibilityRole="button" accessibilityLabel={p.world?"World rank "+p.world.world+", open rankings":"Open world rankings"} onPress={()=>router.push("/rankings" as never)} style={st=>[s.standing,narrow&&{width:46,paddingHorizontal:8},press(st)]}>
  <Icon name="trophy" size={22} color={league?.color??gold}/>
  {!narrow&&<View style={{flexShrink:1}}><Text style={s.small} numberOfLines={1}>{p.world?"World #"+p.world.world:"Rankings"}</Text>
  {p.world&&<Text style={[s.xp,{color:league?.color}]} numberOfLines={1}>{league?.name} · {p.world.career.toLocaleString()} RP</Text>}</View>}
 </Pressable>}
 <Pressable accessibilityRole="button" accessibilityLabel={p.coins+" coins, open wallet"} onPress={()=>router.push("/wallet" as never)} style={st=>[s.wallet,{width:small?82:narrow?102:available>810?151:125},press(st)]}>
  <LinearGradient colors={["#69472b","#392c27","#211f27"]} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFill}/>
  <LinearGradient colors={["#fff1b0","#e7a63d","#a1611c"]} style={[s.coin,small&&{width:20,height:20}]}><Icon name="cards-spade" size={small?13:17} color="#463213"/></LinearGradient>
  <View style={{flex:1}}>{!narrow&&<Text style={s.label}>WALLET</Text>}
   <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.56} style={[s.balance,small&&{fontSize:13}]}>{p.coins.toLocaleString()}</Text></View>
 </Pressable>
 {!small&&<Tool icon="account-multiple-outline" label="Open friends" onPress={p.onSocial} badge={p.socialBadge}/>}
 <Tool icon="bell-outline" label="Open notifications" onPress={p.onNotifications} badge={p.notificationBadge}/>
 <Tool icon="cog-outline" label="Open settings" onPress={p.onSettings}/>
 </View>
}

function Tool({label,icon,onPress,badge=0}:{label:string;icon:keyof typeof Icon.glyphMap;onPress:()=>void;badge?:number}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label+(badge?", "+badge+" new":"")} onPress={onPress} style={st=>[s.tool,press(st)]}>
  <LinearGradient colors={["#21485a","#102b3d"]} style={[StyleSheet.absoluteFill,{borderRadius:13}]}/>
  <Icon name={icon} color={badge?gold:"#ddf4f1"} size={23}/>
  {badge>0&&<View style={s.badge}><Text style={s.badgeText}>{badge>99?"99+":badge}</Text></View>}
 </Pressable>
}
const s=StyleSheet.create({
 root:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",backgroundColor:"#0a2232",paddingVertical:4},
 rule:{position:"absolute",left:0,right:0,bottom:0,height:1.5},
 identity:{flex:1,minWidth:0,flexDirection:"row",alignItems:"center",gap:10},
 rim:{borderRadius:50,padding:2},
 crown:{position:"absolute",right:-4,top:-2,backgroundColor:"#1b3240",borderRadius:12},
 level:{position:"absolute",bottom:-5,backgroundColor:"#112334",paddingHorizontal:6,paddingVertical:1,borderRadius:9,borderColor:"#eaca87",borderWidth:1},
 levelText:{fontSize:9,color:gold,fontWeight:"900",letterSpacing:.45},
 copy:{flex:1,maxWidth:278,gap:3,minWidth:0},
 name:{fontWeight:"900",color:"#fff7e7",letterSpacing:-.25},
 meta:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:4},
 title:{fontSize:11,fontWeight:"800",flexShrink:1},
 xp:{fontSize:10,fontWeight:"700",color:"#cee3e8"},
 track:{height:5,backgroundColor:"#041c28",borderRadius:4,overflow:"hidden",marginTop:1},
 standing:{flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:10,minHeight:44,maxWidth:162,borderLeftWidth:1,borderColor:"#407077"},
 wallet:{flexDirection:"row",alignItems:"center",height:44,borderRadius:15,overflow:"hidden",borderWidth:1,borderColor:"#a6834e",paddingHorizontal:7,gap:6},
 label:{fontSize:8,letterSpacing:1.6,fontWeight:"900",color:"#ddb876"},
 balance:{fontWeight:"900",fontSize:16,color:gold,fontVariant:["tabular-nums"]},
 coin:{width:27,height:27,borderWidth:1.5,borderColor:"#ffe396",borderRadius:15,alignItems:"center",justifyContent:"center"},
 small:{fontWeight:"800",fontSize:13,color:"#fff4d6"},
 tool:{width:44,height:44,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"#436378",borderRadius:14},
 save:{width:"auto",flexDirection:"row",paddingHorizontal:11,gap:6,backgroundColor:"#123941"},
 badge:{position:"absolute",top:-4,right:-3,paddingHorizontal:4,minWidth:18,height:18,borderRadius:10,backgroundColor:"#ca4648",borderColor:"#ffb492",borderWidth:1,alignItems:"center",justifyContent:"center"},
 badgeText:{fontSize:10,color:"#fff",fontWeight:"900"},
 down:{opacity:.8,transform:[{scale:.96}]}
})
