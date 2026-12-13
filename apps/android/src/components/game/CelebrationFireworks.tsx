import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Animated, StyleSheet, View } from "react-native";

const PARTY = ["#FFE998", "#7AF4D3", "#FF91D2", "#9FC9FF", "#D6A4FF"];
const IMPACT = ["#FFE5A1", "#FFA764", "#FFF6D8"];

// A few native-driven bursts, rather than a full-screen particle simulation.
// Their clock belongs to the authoritative table moment, so remounting cannot
// restart an old celebration or leave an animation running after it expires.
export function CelebrationFireworks({ progress, escape, dense, light=false }: {
  progress: Animated.Value; escape: boolean; dense: boolean; light?:boolean;
}) {
  const bursts = dense ? escape ? 4 : 2 : 2;
  const particles = light ? 4 : dense ? 12 : 7;
  const palette = escape ? PARTY : IMPACT;
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={styles.layer}>
    {Array.from({ length: bursts }, (_, burst) => {
      const delay = 0.035 + burst * 0.065;
      const origin = (bursts === 4 ? [8, 92, 29, 71][burst] : [12, 88][burst]) ?? 50;
      const top = burst < 2 ? 20 : -10;
      const color = palette[burst % palette.length];
      return <View key={burst} style={[styles.origin, { left: `${origin}%`, top }]}>
        <Animated.View style={[styles.halo, { borderColor: color,
          opacity: progress.interpolate({ inputRange: [0, delay, delay + 0.09, delay + 0.42, 1], outputRange: [0, 0, 0.75, 0, 0], extrapolate: "clamp" }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, delay, delay + 0.45, 1], outputRange: [0.15, 0.15, 1.8, 1.8], extrapolate: "clamp" }) }]
        }]} />
        {Array.from({ length: particles }, (_, index) => {
          const angle = index * Math.PI * 2 / particles;
          const reach = (escape ? 82 : 62) + index % 3 * 12;
          const sparkColor = palette[(index + burst) % palette.length];
          const endX = Math.cos(angle) * reach;
          const endY = Math.sin(angle) * reach * 0.7 - 20;
          const keyframes = [0, delay, delay + 0.09, delay + 0.48, 1];
          return <Animated.View key={index} style={[styles.spark, {
            opacity: progress.interpolate({ inputRange: keyframes, outputRange: [0, 0, 1, 0.9, 0], extrapolate: "clamp" }),
            transform: [
              { translateX: progress.interpolate({ inputRange: keyframes, outputRange: [0, 0, 0, endX, endX * 1.13], extrapolate: "clamp" }) },
              { translateY: progress.interpolate({ inputRange: keyframes, outputRange: [18, 0, 0, endY, endY + 28], extrapolate: "clamp" }) },
              { scale: progress.interpolate({ inputRange: keyframes, outputRange: [0.2, 0.2, 1.25, 0.85, 0.15], extrapolate: "clamp" }) },
              { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: [`${index * 30}deg`, `${index * 30 + 140}deg`] }) }
            ]
          }]}>
            {index % 3 === 0
              ? <MaterialCommunityIcons name="star-four-points" size={13} color={sparkColor} />
              : <View style={{ width: index % 2 ? 4 : 3, height: index % 2 ? 10 : 17, borderRadius: 2, backgroundColor: sparkColor }} />}
          </Animated.View>;
        })}
      </View>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, overflow: "visible" },
  origin: { position: "absolute", width: 1, height: 1 },
  halo: { position: "absolute", width: 72, height: 72, left: -36, top: -36, borderRadius: 36, borderWidth: 2 },
  spark: { position: "absolute", left: -5, top: -5, width: 13, height: 17, alignItems: "center", justifyContent: "center" }
});
