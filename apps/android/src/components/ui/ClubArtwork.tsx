import { LinearGradient } from "expo-linear-gradient";
import { Image, StyleSheet, View } from "react-native";

const art = {
  city:require("../../../assets/arena-rooftop-v8.png"),
  palace:require("../../../assets/arena-palace-v8.png"),
  library:require("../../../assets/arena-library-v8.png"),
  oasis:require("../../../assets/arena-terrace-v9.png"),
  garden:require("../../../assets/arena-garden-v7.png"),
  sky:require("../../../assets/arena-sky-v8.png"),
  stars:require("../../../assets/arena-cosmos-v8.png")
};
export function ClubArtwork({scene,vertical=false}:{scene:keyof typeof art;vertical?:boolean}) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image source={art[scene]} accessible={false} fadeDuration={0} resizeMethod="resize" resizeMode="cover"
      style={[StyleSheet.absoluteFill,{width:"100%",height:"100%"}]}/>
    <LinearGradient colors={vertical?["#051C3030","#071C2BA6","#061929FF"]:["#061828F7","#082631CB","#08142445"]}
      start={{x:0,y:vertical?0:0.6}} end={{x:vertical?0:1,y:vertical?1:0}} style={StyleSheet.absoluteFill}/>
  </View>;
}
