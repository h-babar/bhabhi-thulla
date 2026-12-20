import {useCardAccess} from "@/store/cardAccess";
import {useNativeAuthStore} from "@/store/authStore";
import {useState} from "react";
import {Modal,useWindowDimensions} from "react-native";
import { CardAura } from "./CardAura";
import type { CardEffect } from "@/game/cardEffects";
import type { Card, Rank, Suit } from "@getaway-cards/shared";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";

import { SuitMark } from "@/components/game/SuitMark";
import { getCardFaceGeometry, SELECTED_CARD_SCALE } from "@/game/cardGeometry";
import { getCardTheme } from "@/theme/gameAppearance";
import { colors } from "@/theme/tokens";

const SUIT_NAME: Record<Suit, string> = { spades: "Spades", hearts: "Hearts", diamonds: "Diamonds", clubs: "Clubs" };
const RANK_NAME: Record<Rank, string> = { A: "Ace", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8": "8", "9": "9", "10": "10", J: "Jack", Q: "Queen", K: "King" };
const COURT_COLUMN = { K: 0, Q: 1, J: 2 } as const;
const COURT_ART = require("../../../assets/royale-courts-v4-transparent.png");

interface PlayingCardProps {
  effectPreview?:CardEffect; personalPlay?:boolean;
  card: Card; width: number; styleId?: string; selected?: boolean; playable?: boolean; winning?: boolean;
  laser?: string; highlight?: boolean; dimmed?: boolean; flat?: boolean; disabled?: boolean; grounded?: boolean; rotation?: number; onPress?: () => void; onDoublePress?: () => void;
}

function PlayingCardComponent({ effectPreview,personalPlay,card, width, styleId = "classic", selected = false, playable = true, winning = false, laser = "#00E6AE", highlight = false, dimmed = false, flat = false, disabled = false, grounded = false, rotation = 0, onPress, onDoublePress }: PlayingCardProps) {
  const selection = useSharedValue(selected ? 1 : 0);
  const lift = useSharedValue(0);
  useEffect(() => { lift.value = withTiming(highlight ? Math.min(9, width * 0.15) : 0, { duration: 185 }); }, [highlight, width, lift]);
  const pressed = useSharedValue(0);
  const [inspect,zoom]=useState(false);
  const {height:screenHeight,width:screenWidth}=useWindowDimensions();
  const access=useCardAccess();
  const palette = getCardTheme(styleId);
  const geometry = getCardFaceGeometry(width, palette.indexScale, card.rank);
  const { height, radius } = geometry;
  const red = card.suit === "hearts" || card.suit === "diamonds";
  const suitColor = access.colors?({hearts:"#af1229",diamonds:"#0054af",spades:"#101526",clubs:"#006345"})[card.suit]:access.contrast?(red?"#97051b":"#050a14"):red?palette.red:palette.black;
  const dark = ["prestige", "digital", "galaxy"].includes(palette.ornament);

  useEffect(() => { selection.value = withSpring(selected ? 1 : 0, { damping: 15, stiffness: 240 }); }, [selected, selection]);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -lift.value + interpolate(selection.value, [0, 1], [0, -Math.max(8, width * 0.14)]) },
      { scale: interpolate(selection.value, [0, 1], [1, SELECTED_CARD_SCALE]) - pressed.value * 0.025 },
      { rotate: `${rotation}deg` }
    ]
  }));
  const handlePress = () => {
    if (disabled || !playable || !onPress) return;
    const prefs=useNativeAuthStore.getState();
    if((prefs.profile?.preferences??prefs.guest?.preferences)?.vibrationEnabled!==false)void Haptics.selectionAsync().catch(()=>{});
    if (selected && onDoublePress) onDoublePress();
    else onPress();
  };
  return <Animated.View style={[
    !flat && styles.cardShadow, { width, height, opacity: dimmed ? 0.58 : 1 },
    highlight && { shadowColor:laser, shadowOpacity:1, shadowRadius:9, elevation:7 },
    grounded && { shadowOffset: { width: 1, height: 2 }, shadowOpacity: 0.42, shadowRadius: 1.5, elevation: 2 },
    selected && { shadowColor: "#D1A452", shadowOpacity: 0.42, shadowRadius: 11, elevation: 12 },
    winning && styles.winningShadow, animatedStyle
  ]}>
    {!flat && <View pointerEvents="none" style={[styles.contactShadow, { borderRadius: radius }]} />}
    {(personalPlay || highlight || selected) && <CardAura preview={effectPreview} width={width} radius={radius} animate={!!personalPlay || !!effectPreview || selected}/>}
    {highlight && <View pointerEvents="none" style={[StyleSheet.absoluteFill, {margin:-5,borderRadius:radius+5,borderWidth:5,borderColor:selected ? "#FFC33B88" : laser+"66"}]} />}
    <Pressable accessibilityLabel={`${RANK_NAME[card.rank]} of ${SUIT_NAME[card.suit]}${playable ? "" : ", not playable"}`} accessibilityRole={disabled || !onPress ? "image" : "button"} accessibilityState={disabled || !onPress ? undefined : { selected, disabled: !playable }} disabled={disabled || !onPress} onLongPress={onPress?()=>zoom(true):undefined} delayLongPress={420} accessibilityHint={onPress?"Hold to inspect this card":undefined}
      onPress={handlePress} onPressIn={() => { pressed.value = withSpring(1, { damping: 18, stiffness: 320 }); }} onPressOut={() => { pressed.value = withSpring(0, { damping: 18, stiffness: 320 }); }} style={styles.pressable}>
      <LinearGradient colors={access.contrast||access.colors?["#fff","#fff","#fff"]:palette.face} locations={[0, 0.68, 1]} style={[styles.face, {
        borderRadius: radius, backgroundColor: palette.face[0], borderColor: selected || winning ? palette.accent : palette.border, borderWidth: selected || winning ? 1.4 : 0.8
      }]}>
        <CardStockSheen dark={dark} radius={radius} width={width} />
        <StockPrint kind={palette.ornament} width={width} ink={palette.accent}/>
        <FaceDesign card={card} color={suitColor} width={width} kind={palette.ornament}/>
        <CardCornerIndex plain={flat} card={card} color={suitColor} width={width} scale={access.large?1.2:palette.indexScale} />
        <CardCornerIndex plain={flat} card={card} color={suitColor} width={width} scale={access.large?1.2:palette.indexScale} mirrored />
        {highlight && <View pointerEvents="none" style={[StyleSheet.absoluteFill,{margin:-1,borderRadius:radius+1,borderWidth:3,borderColor:selected ? "#FFAC13" : laser}]}>
          <View style={[StyleSheet.absoluteFill,{margin:-2.4,borderRadius:radius-0.5,borderWidth:1.25,borderColor:selected ? "#FFFFD3" : "#FAFFFF"}]} />
          <LinearGradient colors={["transparent","#FFFFFF","transparent"]} start={{x:0,y:0}} end={{x:1,y:0}} style={{position:"absolute",top:-2,left:1,width:"85%",height:3}}/>
        </View>}
        {selected && <View pointerEvents="none" style={[styles.selectedRail, { backgroundColor: palette.accent, height: Math.max(1.5, width * 0.025) }]} />}
      </LinearGradient>
    </Pressable>
    {inspect&&<Modal transparent visible animationType="fade" onRequestClose={()=>zoom(false)}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close card inspection" onPress={()=>zoom(false)} style={{flex:1,alignItems:"center",justifyContent:"center",backgroundColor:"#041320ef",gap:10}}>
        <View pointerEvents="none"><PlayingCardComponent card={card} styleId={styleId} width={Math.min(215,screenHeight*.46,screenWidth*.55)} disabled/></View>
        <Text style={{fontSize:19,color:"#ffdfa0",fontWeight:"900"}}>{RANK_NAME[card.rank]} of {SUIT_NAME[card.suit]}</Text>
        <Text style={{color:"#e8f4f7"}}>Tap to close · The turn clock keeps running</Text>
      </Pressable>
    </Modal>}
  </Animated.View>;
}
export const PlayingCard = memo(PlayingCardComponent);

function CardCornerIndex({ plain, card, color, width, scale, mirrored = false }: { plain:boolean; card: Card; color: string; width: number; scale: number; mirrored?: boolean }) {
  const geometry = getCardFaceGeometry(width, scale, card.rank);
  return <View pointerEvents="none" style={[
    styles.corner,
    { width: geometry.indexWidth, height: geometry.indexHeight },
    mirrored ? { right: geometry.indexInset, bottom: geometry.indexInset, transform: [{ rotate: "180deg" }] } : { left: geometry.indexInset, top: geometry.indexInset }
  ]}>
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[styles.rank, { color, width: geometry.indexWidth, height: geometry.rankHeight, fontSize: geometry.rankSize, lineHeight: geometry.rankHeight, letterSpacing: card.rank === "10" ? -width * 0.012 : 0 }]}>{card.rank}</Text>
    {!plain && <View style={{ marginTop: geometry.indexGap }}><SuitMark suit={card.suit} color={color} size={geometry.indexSuitSize} /></View>}
  </View>;
}

function CourtArtwork({ rank, red, width }: { rank: "K" | "Q" | "J"; red: boolean; width: number }) {
  const frameWidth = width * 0.66;
  const frameHeight = width * 0.98;
  // The six square atlas cells contain alpha cutouts of the original royals.
  // Inset their silhouettes so crowns, feathers and sleeves remain complete;
  // the selected card stock shows through instead of a pale paper rectangle.
  const cell = frameHeight * 0.91;
  const column = COURT_COLUMN[rank];
  const row = red ? 1 : 0;
  const horizontalCrop = (cell - frameWidth) / 2;
  const verticalInset = (frameHeight - cell) / 2;
  return <View pointerEvents="none" style={[styles.court, { left: (width - frameWidth) / 2, top: width * 0.21 + verticalInset, width: frameWidth, height: cell }]}>
    <Image source={COURT_ART} resizeMode="stretch" fadeDuration={0} style={{ position: "absolute", width: cell * 3, height: cell * 2, left: -column * cell - horizontalCrop, top: -row * cell }} />
  </View>;
}

function CardFaceArtwork({ card, color, width, minimal }: { card: Card; color: string; width: number; minimal: boolean }) {
  if (!minimal && (card.rank === "J" || card.rank === "Q" || card.rank === "K")) return <CourtArtwork rank={card.rank} red={card.suit === "hearts" || card.suit === "diamonds"} width={width} />;
  // One central emblem at every rank: the corner indices carry the value, so
  // players can read a fanned hand without a field of repeated suit symbols.
  const { emblem } = getCardFaceGeometry(width, 1, card.rank);
  return <View pointerEvents="none" style={{ position: "absolute", left: emblem.left, top: emblem.top, width: emblem.size, height: emblem.size }}>
    <SuitMark suit={card.suit} color={color} size={emblem.size} />
  </View>;
}
type Ornament=ReturnType<typeof getCardTheme>["ornament"];
function StockPrint({kind,width,ink}:{kind:Ornament;width:number;ink:string}){
  const rule=Math.max(.65,width*.018);
  const frame={position:"absolute" as const,borderColor:ink,borderWidth:rule};
  switch(kind){
    case "regal":case "prestige":case "vintage":
      return <View pointerEvents="none" style={[frame,StyleSheet.absoluteFill,{margin:width*.036,borderRadius:width*.055,opacity:kind==="vintage" ? .38:.73}]}>
        {kind!=="vintage" && [0,1].map(i=><View key={i} style={[frame,{width:width*.145,height:width*.145,left:"42%",top:i?"87%":"2%",transform:[{rotate:"45deg"}]}]}/>)}
      </View>;
    case "sunset":case "ocean":
      return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:"hidden"}]}>
        {[0,1,2].map(i=><View key={i} style={{position:"absolute",height:width*1.1,width:width*1.8,left:-width*(kind==="ocean" ? .67:.2),top:width*(.77+i*.14),backgroundColor:ink,opacity:.12+i*.04,borderRadius:width,transform:[{rotate:kind==="ocean"?"17deg":"-19deg"}]}}/>)}
      </View>;
    case "digital":case "elite":
      return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{margin:width*.06,opacity:.85}]}>
        {[false,true].map(end=><View key={String(end)} style={[frame,{width:"29%",height:"14%",borderWidth:0},end?{right:0,top:0,borderRightWidth:rule*2,borderTopWidth:rule*2}:{bottom:0,left:0,borderBottomWidth:rule*2,borderLeftWidth:rule*2}]}/>)}
      </View>;
    case "jade":case "galaxy":
      return <View pointerEvents="none" style={[frame,{width:width*.69,height:width*.69,left:width*.155,top:width*.355,borderRadius:width*(kind==="jade" ? .12:.5),opacity:.48,transform:[{rotate:kind==="jade"?"45deg":"-30deg"}]}]}>
        <View style={[frame,StyleSheet.absoluteFill,{margin:width*.045,borderRadius:width*.5,transform:[{scaleY:kind==="galaxy" ? .45:1}]}]}/>
      </View>;
    default:return null;
  }
}

function FaceDesign({card,color,width,kind}:{card:Card;color:string;width:number;kind:Ornament}){
  const count=Number(card.rank);
  if((kind==="clean" || kind==="digital" || kind==="elite")){
    const font=kind==="digital"?"monospace":kind==="elite"?"serif":"sans-serif";
    return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{justifyContent:"center",alignItems:"center"}]}>
      <Text style={{color,fontFamily:font,fontWeight:"900",includeFontPadding:false,fontSize:width*(card.rank==="10" ? .42:.57),lineHeight:width*.62}} allowFontScaling={false}>{card.rank}</Text>
      <SuitMark suit={card.suit} size={width*.26} color={color}/>
    </View>;
  }
  if((kind==="regal" || kind==="ocean") && count>=2 && count<=10){
    const diameter=width*.59;
    return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{alignItems:"center",justifyContent:"center"}]}>
      <View style={{alignItems:"center",justifyContent:"center",width:diameter,height:diameter,borderRadius:diameter/2,borderWidth:Math.max(.7,width*.015),borderColor:color+"70",backgroundColor:color+"0C"}}>
        <SuitMark suit={card.suit} color={color} size={width*.405}/>
      </View>
    </View>;
  }
  return <CardFaceArtwork card={card} color={color} width={width} minimal={kind==="minimal"}/>;
}
function CardStockSheen({ dark, radius, width }: { dark: boolean; radius: number; width: number }) {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: "hidden" }]}>
    <LinearGradient colors={[dark ? "rgba(255,255,255,0.085)" : "rgba(255,255,255,0.48)", "rgba(255,255,255,0)", dark ? "rgba(0,0,0,0.14)" : "rgba(150,113,51,0.035)"]} locations={[0, 0.4, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
    <View style={[styles.stockEdge, { margin: Math.max(1, width * 0.018), borderRadius: Math.max(2, radius - 1.5), borderColor: dark ? "rgba(255,255,255,0.085)" : "rgba(255,255,255,0.76)" }]} />
    <View style={[styles.stockBevel, { left: radius, right: radius, backgroundColor: dark ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.84)" }]} />
  </View>;
}
const styles = StyleSheet.create({
  cardShadow: { shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 3.5, elevation: 5 },
  contactShadow: { position: "absolute", left: 0.8, right: 0.8, top: 2, bottom: -1.4, backgroundColor: "rgba(0,0,0,0.36)" },
  winningShadow: { shadowColor: colors.goldBright, shadowOpacity: 0.4, shadowRadius: 10, elevation: 12 },
  pressable: { flex: 1 }, face: { flex: 1, overflow: "hidden" },
  corner: { position: "absolute", alignItems: "center", zIndex: 8, borderRadius: 2 },
  rank: { fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontWeight: "700", fontVariant: ["tabular-nums"], includeFontPadding: false, textAlign: "center", textAlignVertical: "center", padding: 0 },
  court: { position: "absolute", overflow: "hidden", backgroundColor: "transparent" },
  stockEdge: { ...StyleSheet.absoluteFill, borderWidth: 0.55 },
  stockBevel: { position: "absolute", bottom: 0.5, height: 0.75 },
  selectedRail: { position: "absolute", left: "22%", right: "22%", bottom: 1, borderRadius: 2, opacity: 0.92 }
});
