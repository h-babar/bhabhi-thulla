import {Image,StyleSheet} from "react-native";

// Static textures share the native image cache across the chooser and table.
export const inlays:Record<string,number>={
  "deco-casino":require("../../../assets/inlay-casino.png"),
  "deco-royal":require("../../../assets/inlay-royal.png"),
  "deco-crimson":require("../../../assets/inlay-crimson.png"),
  "deco-amethyst":require("../../../assets/inlay-amethyst.png"),
  "deco-obsidian":require("../../../assets/inlay-obsidian.png"),
  "deco-sapphire":require("../../../assets/inlay-sapphire.png"),
  "deco-championship":require("../../../assets/inlay-championship.png"),
  "deco-jungle":require("../../../assets/inlay-jungle.png"),
  "deco-platinum":require("../../../assets/inlay-platinum.png"),
  "deco-neon":require("../../../assets/inlay-neon.png"),
};
export function SalonInlay({id,preview=false}:{id:string;preview?:boolean}){
 const source=inlays[id];
 if(!source)return null;
 return <Image accessible={false} source={source} fadeDuration={0}
   resizeMode="stretch" resizeMethod={preview?"resize":"auto"}
   style={[StyleSheet.absoluteFill,{width:"100%",height:"100%"}]}/>;
}
