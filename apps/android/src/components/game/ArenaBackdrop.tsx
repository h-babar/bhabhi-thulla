import { LinearGradient } from "expo-linear-gradient";
import { memo } from "react";
import { Image, StyleSheet, View } from "react-native";

import { ArenaEnvironment } from "@/components/game/ArenaEnvironment";
import type { TableEffectsQuality } from "@/theme/gameAppearance";
import { DEFAULT_ATMOSPHERE, getAtmosphereBackdrop, getTableAtmosphere } from "@/theme/tableAtmosphere";

const SCENES = {
  "arena-lotus.png": require("../../../assets/arena-lotus.png"),
  "arena-reef.png": require("../../../assets/arena-reef.png"),
  "arena-dune.png": require("../../../assets/arena-dune.png"),
  "arena-frost.png": require("../../../assets/arena-frost.png"),
  "arena-jade.png": require("../../../assets/arena-jade.png"),
  "arena-terrace-v9.png": require("../../../assets/arena-terrace-v9.png"),
  "arena-sanctum-v6.png": require("../../../assets/arena-sanctum-v6.png"),
  "arena-garden-v7.png": require("../../../assets/arena-garden-v7.png"),
  "arena-aurora-v7.png": require("../../../assets/arena-aurora-v7.png"),
  "arena-palace-v8.png": require("../../../assets/arena-palace-v8.png"),
  "arena-island-v8.png": require("../../../assets/arena-island-v8.png"),
  "arena-library-v8.png": require("../../../assets/arena-library-v8.png"),
  "arena-bamboo-v8.png": require("../../../assets/arena-bamboo-v8.png"),
  "arena-sky-v8.png": require("../../../assets/arena-sky-v8.png"),
  "arena-rooftop-v8.png": require("../../../assets/arena-rooftop-v8.png"),
  "arena-cosmos-v8.png": require("../../../assets/arena-cosmos-v8.png")
};

const SURROUNDS: Record<string, number> = {
  "simple-casino": require("../../../assets/simple-casino.png"),
  "simple-royal": require("../../../assets/simple-royal.png"),
  "simple-crimson": require("../../../assets/simple-crimson.png"),
  "simple-amethyst": require("../../../assets/simple-amethyst.png"),
  "simple-obsidian": require("../../../assets/simple-obsidian.png"),
  "simple-sapphire": require("../../../assets/simple-sapphire.png"),
  "simple-championship": require("../../../assets/simple-championship.png"),
  "simple-jungle": require("../../../assets/simple-jungle.png"),
  "simple-platinum": require("../../../assets/simple-platinum.png"),
  "simple-neon": require("../../../assets/simple-neon.png"),
  "deco-casino": require("../../../assets/deco-casino.png"),
  "deco-royal": require("../../../assets/deco-royal.png"),
  "deco-crimson": require("../../../assets/deco-crimson.png"),
  "deco-amethyst": require("../../../assets/deco-amethyst.png"),
  "deco-obsidian": require("../../../assets/deco-obsidian.png"),
  "deco-sapphire": require("../../../assets/deco-sapphire.png"),
  "deco-championship": require("../../../assets/deco-championship.png"),
  "deco-jungle": require("../../../assets/deco-jungle.png"),
  "deco-platinum": require("../../../assets/deco-platinum.png"),
  "deco-neon": require("../../../assets/deco-neon.png"),
};

export function tableArtwork(id: string) {
  const preset = getTableAtmosphere(id);
  return preset.scene ? SCENES[preset.scene] : SURROUNDS[id];
}

export interface ArenaBackdropProps {
  id?: string;
  quality?: TableEffectsQuality;
  reducedMotion?: boolean;
  active?: boolean;
  preview?: boolean;
  width?: number;
  height?: number;
}

/** Full scenes carry the atmosphere; transparent native effects stay at the edges. */
function ArenaBackdropComponent({ id = DEFAULT_ATMOSPHERE, quality = "high", reducedMotion = false, active = true, preview = false, width, height }: ArenaBackdropProps) {
  const scene = getAtmosphereBackdrop(id, quality);
  const preset = getTableAtmosphere(id);
  const scenic = preset.surfaceMode === "scene";
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" testID={`arena-backdrop-${scene.environment}`} style={[styles.layer, { backgroundColor: scene.base }]}>
    <LinearGradient colors={scene.background} style={StyleSheet.absoluteFill} />
    {Boolean(tableArtwork(id)) && (
      <Image
        accessible={false}
        source={tableArtwork(id)}
        resizeMethod={preview ? "resize" : "auto"}
        resizeMode={scenic || SURROUNDS[id] ? "stretch" : "cover"}
        fadeDuration={0}
        style={[styles.artwork, { width: width ?? "100%", height: height ?? "100%", opacity: SURROUNDS[id] ? 1 : scene.artOpacity }]}
      />
    )}
    <LinearGradient colors={scene.shade} locations={[0, 0.48, 1]} style={StyleSheet.absoluteFill} />
    <ArenaEnvironment id={id} quality={quality} reducedMotion={reducedMotion} active={active} width={width} height={height} preview={preview} />
  </View>;
}

export const ArenaBackdrop = memo(ArenaBackdropComponent);
const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, overflow: "hidden" },
  // Absolute insets alone can leave the web image at its intrinsic asset size.
  artwork: { position: "absolute", top: 0, left: 0 }
});
