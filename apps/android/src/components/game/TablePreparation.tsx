import {useTableAccess} from "@/store/useTableAccess";
import {inlays} from "./SalonInlay";
import { memo, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { tableArtwork } from "./ArenaBackdrop";
import { useAppearanceStore } from "@/store/appearanceStore";
import { getTableAtmosphere } from "@/theme/tableAtmosphere";

const court = require("../../../assets/royale-courts-v4-transparent.png");

// Online rooms warm the same images during matchmaking without holding the
// server clock. Offline starts wait briefly for both decodes, with a timeout.
export const TablePreparation = memo(function TablePreparation({onReady}: {onReady?: () => void}) {
  const id = useTableAccess().id;
  const {width, height} = useWindowDimensions();
  const artwork = tableArtwork(id);
  const [loaded, setLoaded] = useState(0);
  const [minimum, setMinimum] = useState(false);
  const [expired, setExpired] = useState(false);
  const sent = useRef(false);
  const ready = !!onReady;
  useEffect(() => {
    if (!ready) return;
    const show = setTimeout(() => setMinimum(true), 650);
    const timeout = setTimeout(() => setExpired(true), 2300);
    return () => { clearTimeout(show); clearTimeout(timeout); };
  }, [ready]);
  useEffect(() => {
    if (!onReady || sent.current || !(expired || (minimum && loaded === (inlays[id]?7:3)))) return;
    sent.current = true;
    onReady();
  }, [expired, minimum, loaded, onReady,id]);
  return <View pointerEvents="none" style={[styles.fill, ready && { backgroundColor:"#102832" }]}>
    {inlays[id] && <Image accessible={false} source={inlays[id]} fadeDuration={0} onLoadEnd={()=>setLoaded(v=>v|4)} style={{position:"absolute",width,height,opacity:0.001}}/>}
    {artwork && <Image accessible={false} source={artwork} fadeDuration={0} resizeMode="stretch"
      onLoadEnd={() => setLoaded(value => value | 1)}
      style={{position:"absolute", width, height, opacity:ready ? 1 : 0.001}} />}
    <Image accessible={false} source={court} fadeDuration={0} resizeMode="stretch"
      onLoadEnd={() => setLoaded(value => value | (artwork ? 2 : 3))}
      style={{position:"absolute", width:160, height:106, opacity:0.001}} />
    {ready && <View style={styles.shade}>
      <View style={styles.panel}>
        <ActivityIndicator color="#F1CE89" />
        <View><Text style={styles.label}>PREPARING TABLE</Text>
        <Text style={styles.title}>{getTableAtmosphere(id).name}</Text></View>
      </View>
    </View>}
  </View>;
});
const styles = StyleSheet.create({
  fill:{ ...StyleSheet.absoluteFill, overflow:"hidden" },
  shade:{ ...StyleSheet.absoluteFill, alignItems:"center", justifyContent:"center", backgroundColor:"rgba(1,15,24,0.52)" },
  panel:{flexDirection:"row",alignItems:"center",gap:16,paddingVertical:16,paddingHorizontal:24,borderRadius:16,
    backgroundColor:"#102832", borderColor:"#B69661",borderWidth:1},
  label:{fontWeight:"800",fontSize:10,letterSpacing:1.5,color:"#F1CE89"},
  title:{fontSize:19,fontWeight:"800",color:"#FFF6E4",marginTop:3}
});
