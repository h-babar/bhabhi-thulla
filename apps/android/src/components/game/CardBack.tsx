import {Legendary,seals} from "./Legendary";
import { LinearGradient } from "expo-linear-gradient";
import { memo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { SuitMark } from "@/components/game/SuitMark";
import { getCardBackTheme } from "@/theme/gameAppearance";

interface CardBackProps { themeId?: string; width: number; style?: StyleProp<ViewStyle>; elevated?: boolean; }
function CardBackComponent({ themeId = "emerald-bt", width, style, elevated = true }: CardBackProps) {
  const palette = getCardBackTheme(themeId);
  const jewel=["royal-blue-bt","purple-bt","opal","sapphire"].includes(themeId);
  const sun=["black-gold-bt","gold-bt","sun","eclipse"].includes(themeId);
  const leaf=["teal-bt","lagoon","lotus"].includes(themeId);
  const heart=themeId==="ruby-bt" || themeId==="monarch";
  const height = width * 1.4;
  const detailed = width >= 28;
  const border = Math.max(0.6, Math.min(1.2, width * 0.015));
  const radius = Math.max(3, width * 0.075);
  return <View accessibilityLabel={`${palette.name} card back`} style={[styles.root, elevated && styles.elevated, { width, height, borderRadius: radius }, style]}>
    <View style={[styles.printedFace, { borderRadius: radius - 0.5, borderWidth: border, borderColor: palette.edge, padding: Math.max(1, width * 0.032) }]}>
    <LinearGradient colors={palette.face} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
    <View style={[styles.inner, { borderColor: palette.inner, borderRadius: Math.max(1.5, width * 0.045) }]}>
      <View style={[styles.innerFrame, { borderColor: palette.edge, margin: Math.max(1, width * 0.035) }]} />
      {detailed && <>
        {sun ? [0,30,60,90,120,150].map(angle=><View key={angle} style={{position:"absolute",width:1,height:"94%",backgroundColor:palette.edge,opacity:.45,transform:[{rotate:(angle+"deg") as `${number}deg`}]}}/>) : (jewel?[0,45,90]:leaf?[-60,-30,0,30,60]:[-34,34]).map(angle => <View key={angle} style={[styles.guilloche, { borderColor: jewel?palette.edge:palette.pattern,borderRadius:jewel?2:999, transform: [{ rotate: `${angle}deg` }] }]} />)}
        <View style={[styles.diamond, { borderColor: palette.mark }]} />
        <View style={[styles.axis, styles.axisVertical, { backgroundColor: palette.pattern }]} />
        <View style={[styles.axis, styles.axisHorizontal, { backgroundColor: palette.pattern }]} />
      </>}
      {Object.hasOwn(seals,themeId)?<Legendary id={themeId as keyof typeof seals} color={palette.mark} width={width}/>:<View style={[styles.medallionOuter, { borderColor: palette.edge, backgroundColor: palette.face[1], width: width * 0.46, height: width * (jewel || sun ? .46 : .59), transform:[{rotate:jewel?"45deg":"0deg"}],borderRadius: width * (jewel ? .035:.22), padding: Math.max(0.7, width * 0.025) }]}>
        <View style={[styles.medallionInner, { borderColor: palette.inner, transform:[{rotate:jewel?"-45deg":"0deg"}],borderRadius: width * .18 }]}>
          <SuitMark suit={jewel?"diamonds":heart?"hearts":leaf?"clubs":"spades"} size={Math.max(7, width * 0.34)} color={palette.mark} />
        </View>
      </View>}
      {detailed && <>
        <View style={[styles.corner, styles.cornerTL, { borderColor: palette.edge }]} /><View style={[styles.corner, styles.cornerTR, { borderColor: palette.edge }]} />
        <View style={[styles.corner, styles.cornerBL, { borderColor: palette.edge }]} /><View style={[styles.corner, styles.cornerBR, { borderColor: palette.edge }]} />
        <View style={[styles.ornament, styles.ornamentTop, { backgroundColor: palette.mark }]} /><View style={[styles.ornament, styles.ornamentBottom, { backgroundColor: palette.mark }]} />
      </>}
    </View>
    <LinearGradient pointerEvents="none" colors={["rgba(255,255,255,0.19)", "rgba(255,255,255,0)", "rgba(0,0,0,0.16)"]} locations={[0, 0.38, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
    </View>
  </View>;
}
export const CardBack = memo(CardBackComponent);
const styles = StyleSheet.create({
  root: { overflow: "visible", backgroundColor: "#E9E0CC", padding: 0.7 },
  printedFace: { flex: 1, overflow: "hidden" },
  elevated: { shadowColor: "#000", shadowOffset: { width: 0, height: 2.5 }, shadowOpacity: 0.32, shadowRadius: 3, elevation: 4 },
  inner: { flex: 1, overflow: "hidden", borderWidth: 0.65, alignItems: "center", justifyContent: "center" },
  innerFrame: { ...StyleSheet.absoluteFill, borderRadius: 2, borderWidth: 0.5, opacity: 0.55 },
  guilloche: { position: "absolute", width: "82%", height: "78%", borderRadius: 999, borderWidth: 0.65, opacity: 0.52 },
  diamond: { position: "absolute", width: "68%", aspectRatio: 1, borderWidth: 0.5, transform: [{ rotate: "45deg" }], opacity: 0.25 },
  axis: { position: "absolute", opacity: 0.13 }, axisHorizontal: { left: "8%", right: "8%", top: "50%", height: 0.65 }, axisVertical: { top: "7%", bottom: "7%", left: "50%", width: 0.65 },
  medallionOuter: { borderWidth: 0.8, alignItems: "center", justifyContent: "center", zIndex: 2 },
  medallionInner: { width: "100%", height: "100%", borderWidth: 0.6, alignItems: "center", justifyContent: "center" },
  corner: { position: "absolute", width: "23%", height: "16%", borderTopWidth: 0.65, borderLeftWidth: 0.65, opacity: 0.65 },
  cornerTL: { left: "7%", top: "6%" }, cornerTR: { right: "7%", top: "6%", transform: [{ rotate: "90deg" }] },
  cornerBL: { left: "7%", bottom: "6%", transform: [{ rotate: "-90deg" }] }, cornerBR: { right: "7%", bottom: "6%", transform: [{ rotate: "180deg" }] },
  ornament: { position: "absolute", width: "6%", aspectRatio: 1, transform: [{ rotate: "45deg" }], opacity: 0.8 }, ornamentTop: { top: "10%" }, ornamentBottom: { bottom: "10%" }
});
