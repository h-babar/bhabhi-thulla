import { memo, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  type SharedValue,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  useReducedMotion,
  withDelay,
  withTiming
} from "react-native-reanimated";

import { dealTiming, DEAL_RUN_MS, dealFrame } from "@/game/tableMotion";
import { CardBack } from "@/components/game/CardBack";
import type { PlayerSeatAssignment } from "@/components/game/CenterTrick";
import { colors } from "@/theme/tokens";
import type { TableEffectsQuality } from "@/theme/gameAppearance";

interface DealAnimationLayerProps {
  endsAt: number;
  order:string[]; lucky?:string;
  assignments: PlayerSeatAssignment[];
  tableWidth: number;
  tableHeight: number;
  compact: boolean;
  cardBackId: string;
  effectsQuality: TableEffectsQuality;
}

interface DealFlightProps {
  originX: number;
  originY: number;
  targets:{x:number;y:number}[];
  clock:SharedValue<number>;
  lane:number;
  lanes:number;
  total:number;
  width:number;
  cardBackId:string;
}

function DealFlight({originX,originY,targets,clock,lane,lanes,total,width,cardBackId}:DealFlightProps){
  const flight=useAnimatedStyle(()=>{
    const {index,progress:t}=dealFrame(clock.value,lane,lanes,total);
    const target=targets[index%targets.length]!;
    const x=target.x-originX,y=target.y-originY;
    const lift=Math.sin(Math.PI*t);
    const turn=x<0?-1:1;
    return {
      opacity:interpolate(t,[0,.07,.86,1],[0,1,1,0]),
      transform:[
        {translateX:x*t-y*.065*lift},
        {translateY:y*t+x*.035*lift},
        {rotateZ:(turn*(lift*21+t*(index%5-2)*5))+"deg"}
      ]
    }
  });
  const tilt=useAnimatedStyle(()=>{
    const {progress:t}=dealFrame(clock.value,lane,lanes,total);
    const lift=Math.sin(Math.PI*t);
    return {transform:[{perspective:430},{translateY:-lift*width*.64},
      {rotateX:(lift*32)+"deg"},{rotateY:((lane%2?1:-1)*lift*24)+"deg"},
      {scale:1+.14*lift-.21*t}]};
  });
  const shadow=useAnimatedStyle(()=>{
    const {progress:t}=dealFrame(clock.value,lane,lanes,total);
    const lift=Math.sin(Math.PI*t);
    return {opacity:.32-lift*.18,transform:[{translateX:lift*6},{translateY:3+lift*4},{scale:1-.18*t}]};
  });
  return <Animated.View style={[styles.flight,{left:originX-width/2,top:originY-width*.7},flight]}>
    <Animated.View style={[StyleSheet.absoluteFill,{borderRadius:4,backgroundColor:"#070810"},shadow]}/>
    <Animated.View style={tilt}><CardBack themeId={cardBackId} width={width} elevated={false}/></Animated.View>
  </Animated.View>;
}

function DealAnimationLayerComponent({
  endsAt,order,lucky,
  assignments,
  tableWidth,
  tableHeight,
  compact,
  cardBackId,
  effectsQuality
}: DealAnimationLayerProps) {
  const cardWidth = compact ? Math.max(26, Math.min(34, tableHeight * 0.1)) : 42;
  const originX = tableWidth / 2;
  const originY = tableHeight * 0.47;
  const [preparing, setPreparing] = useState(() => dealTiming(endsAt, Date.now()).prepare > 0);
  const clock = useSharedValue(-1);
  const passes=useReducedMotion()?0:effectsQuality==="high"?6:effectsQuality==="low"?2:0;
  const targets=order.flatMap(id=>{
    const a=assignments.find(seat=>seat.playerId===id);
    return a?[{x:tableWidth*a.seat.x/100,y:a.isLocal?tableHeight*(compact?.9:.86):tableHeight*a.seat.y/100}]:[];
  });
  const stack=useAnimatedStyle(()=>{
    const left=passes?1-Math.max(0,clock.value)/DEAL_RUN_MS:1;
    return {opacity:Math.min(1,left*10),transform:[{perspective:420},{translateY:-5*left},{rotateX:"19deg"},{rotateZ:(left*-8)+"deg"}]};
  });
  useEffect(() => {
    const { prepare, elapsed, duration } = dealTiming(endsAt, Date.now());
    const timer = setTimeout(() => setPreparing(false), prepare);
    clock.value = prepare ? -1 : elapsed;
    if (passes && duration) clock.value = withDelay(prepare, withTiming(DEAL_RUN_MS, { duration, easing: Easing.linear }));
    return () => { clearTimeout(timer); cancelAnimation(clock); };
  }, [clock, endsAt, passes]);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.layer]}>
      <View style={[styles.deckGlow, { left: originX - 38, top: originY - 31 }]} />
      <Animated.View style={[styles.deck,stack, { left: originX - cardWidth / 2, top: originY - cardWidth * 0.7 }]}>
        <View style={{position:"absolute",left:0,top:6,height:cardWidth*1.4,width:cardWidth,borderRadius:4,backgroundColor:"#d1b991",borderColor:"#765132",borderBottomWidth:2,elevation:4}}/>
        <CardBack themeId={cardBackId} width={cardWidth} style={styles.deckRear} elevated={false} />
        <CardBack themeId={cardBackId} width={cardWidth} style={styles.deckMiddle} elevated={false} />
        <CardBack themeId={cardBackId} width={cardWidth} />
      </Animated.View>
      {!!lucky&&<View style={{position:"absolute",top:originY-cardWidth*.8-34,left:originX-112,width:224,padding:6,borderRadius:12,backgroundColor:"#362344ee",zIndex:60}}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{color:"#ffe18c",textAlign:"center",fontWeight:"900",fontSize:12}}>♣ Lucky Seat · {lucky} · Finish top half</Text>
      </View>}
      <View style={[styles.status, { left: originX - 63, top: originY + cardWidth * 0.86 }]}>
        <View style={styles.statusDot} />
        <Text style={styles.statusText}>{preparing ? "GET READY" : "DEALING CARDS"}</Text>
      </View>
      {targets.length>0 && Array.from({length:passes},(_,lane)=><DealFlight key={lane} lane={lane} lanes={passes}
        targets={targets} originX={originX} originY={originY} total={passes===6?52:targets.length*2}
        clock={clock} width={cardWidth} cardBackId={cardBackId}/>)}
    </View>
  );
}

export const DealAnimationLayer = memo(DealAnimationLayerComponent);

const styles = StyleSheet.create({
  layer: { zIndex: 46 },
  flight: { position: "absolute", zIndex: 53 },
  deck: { position: "absolute", zIndex: 51 },
  deckRear: { position: "absolute", left: -5, top: -3, transform: [{ rotate: "-7deg" }] },
  deckMiddle: { position: "absolute", left: 4, top: -2, transform: [{ rotate: "6deg" }] },
  deckGlow: {
    position: "absolute",
    width: 76,
    height: 62,
    borderRadius: 31,
    backgroundColor: "rgba(56, 226, 159, 0.1)",
    shadowColor: colors.emerald,
    shadowOpacity: 0.62,
    shadowRadius: 20,
    elevation: 8,
    zIndex: 45
  },
  status: {
    position: "absolute",
    width: 126,
    height: 25,
    borderRadius: 13,
    backgroundColor: "rgba(2, 9, 7, 0.94)",
    borderWidth: 1,
    borderColor: "rgba(232, 196, 90, 0.38)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    zIndex: 52
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.emerald,
    shadowColor: colors.emerald,
    shadowOpacity: 0.9,
    shadowRadius: 5
  },
  statusText: { color: colors.ivory, fontSize: 8, fontWeight: "900", letterSpacing: 1.15 }
});
