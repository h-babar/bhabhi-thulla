import {Phrase} from "@/store/language";
import { HomeTableArt } from "@/components/home/HomeTableArt";
import { ClubEntrance } from "@/components/ui/ClubMotion";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useGoogleSignIn } from "@/hooks/useGoogleSignIn";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { useNativeAuthStore } from "@/store/authStore";
import { colors } from "@/theme/tokens";

const avatars = ["avatar_01", "avatar_02", "avatar_03", "avatar_04", "avatar_05"];
export function AuthScreen() {
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [editing,setEditing]=useState(false);
  const [typing,setTyping]=useState(false);
  useEffect(()=>{
    const show=Keyboard.addListener("keyboardDidShow",()=>setTyping(true));
    const hide=Keyboard.addListener("keyboardDidHide",()=>setTyping(false));
    return ()=>{show.remove();hide.remove();};
  },[]);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState(0);
  const { width, height } = useWindowDimensions();
  const landscape = width > height && width >= 630;
  const compact = landscape && height < 520;
  const continueAsGuest = useNativeAuthStore(state => state.continueAsGuest);
  const loading = useNativeAuthStore(state => state.loading);
  const error = useNativeAuthStore(state => state.error);
  const google = useGoogleSignIn();
  const status = useNativeAuthStore(state => state.status);
  useEffect(() => {
    if (status === "guest" || status === "registered") router.replace((next || "/(tabs)") as never);
  }, [next, router, status]);
  const guest = () => {Keyboard.dismiss();return continueAsGuest(name.trim(), avatars[avatar]);};
  return <LinearGradient colors={["#286676", "#174756", "#123B4E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.screen}>
    <HomeTableArt compact={compact} portrait welcome />
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.safe}>
        <ScrollView contentContainerStyle={[styles.scroll, compact && styles.scrollCompact]} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={[styles.layout, landscape && styles.layoutWide]}>
            <View style={[styles.hero, typing && !landscape && {display:"none"}, landscape && styles.heroWide, compact && styles.heroCompact]}>
              <View style={styles.brand}>
                <Image accessible={false} source={require("../../assets/arena-crest-v5.png")} resizeMode="contain" fadeDuration={0} style={{width:54,height:54}}/>
                <View><Text style={styles.brandName}>BHABHI THULLA</Text><Text style={styles.brandCaption}>THE CARD CLUB</Text></View>
              </View>
              {landscape && <View style={{height:compact?Math.max(115, height*.4):215}}/>}
              <Text style={[styles.heroTitle,compact && styles.heroTitleCompact]}>First out <Text style={styles.gold}>wins.</Text></Text>
              <Text style={styles.heroBody}>Follow suit. Play your last card. Avoid the Thulla.</Text>
            </View>
            <ClubEntrance style={[styles.form, landscape && styles.formWide, compact && styles.formCompact]}>
              <View style={[styles.formHeading, typing && {display:"none"}, compact && styles.formHeadingCompact]}><View><Text style={styles.eyebrow}><Phrase label={"WELCOME TO THE CLUB"}/></Text><Text style={[styles.title, compact && styles.titleCompact]}><Phrase label={"Take your seat"}/></Text></View><MaterialCommunityIcons name="cards-playing-spade-multiple" size={30} color={colors.gold} /></View>
              {!typing && !compact && <Text style={styles.label}><Phrase label={"Choose your table name"}/></Text>}
              <View style={[styles.nameRow, compact && styles.inputCompact, editing && {borderColor:"#FFDA8F",backgroundColor:"#0B2635"}]}>
                <MaterialCommunityIcons name="account-outline" color={editing?"#FFDA8F":"#9EC7D4"} size={21}/>
                <TextInput accessibilityLabel="Guest display name" autoCapitalize="words" autoCorrect={false} spellCheck={false} disableFullscreenUI
                  keyboardAppearance="dark" selectionColor="#EBC074" cursorColor="#FFDB88" maxLength={24}
                  onChangeText={setName} placeholder="Your table name" placeholderTextColor="#B6D9DD" style={styles.input}
                  onFocus={()=>setEditing(true)} onBlur={()=>setEditing(false)} value={name} returnKeyType="done"
                  submitBehavior="submit" onSubmitEditing={()=>{if(name.trim().length>=2 && !loading && !google.busy)void guest();}}/>
                {editing && <Text style={{fontSize:12,color:name.trim().length===1?"#FFAF9A":"#B5D6DC"}}>{name.length}/24</Text>}
                {!!name && <Pressable accessibilityLabel="Clear name" hitSlop={6} onPress={()=>setName("")} style={{padding:7}}><MaterialCommunityIcons name="close-circle" size={19} color="#9EC7D4"/></Pressable>}
              </View>
              {editing && name.trim().length<2 && <Text style={{color:"#FFD48C",marginTop:4,fontSize:12}}><Phrase label={"Enter at least two characters"}/></Text>}
              <View accessibilityLabel="Choose your avatar" style={styles.avatarRow}>{avatars.map((avatarId, index) => <Pressable accessibilityRole="button" accessibilityLabel={`Choose avatar ${index + 1}`} accessibilityState={{ selected: avatar === index }} key={avatarId} onPress={() => setAvatar(index)} style={[styles.avatar, avatar === index && styles.avatarSelected]}><PlayerAvatar name={`Avatar ${index + 1}`} avatarId={avatarId} size={compact ? 30 : 40} />{avatar === index && <View style={styles.avatarCheck}><MaterialCommunityIcons name="check" size={9} color={colors.ink} /></View>}</Pressable>)}</View>
              <Pressable accessibilityRole="button" disabled={loading || google.busy} onPress={() => void guest()} style={({ pressed }) => [styles.guestButton, (loading || google.busy) && styles.disabled, pressed && styles.pressed]}>{loading && !google.busy ? <ActivityIndicator size="small" color={colors.ink} /> : <MaterialCommunityIcons name="arrow-right" size={21} color={colors.ink} />}<Text style={styles.guestText}><Phrase label={"Play as Guest"}/></Text></Pressable>
              <Pressable accessibilityRole="button" disabled={!google.configured || !google.ready || loading || google.busy} onPress={() => void google.signIn()} style={({ pressed }) => [styles.googleButton, (!google.configured || !google.ready || loading || google.busy) && styles.disabled, pressed && styles.pressed]}>{google.busy ? <ActivityIndicator size="small" color={colors.ivory} /> : <MaterialCommunityIcons name="google" size={18} color={colors.ivory} />}<Text style={styles.googleText}><Phrase label={"Continue with Google"}/></Text></Pressable>
              {(error || google.error) && <Text accessibilityRole="alert" style={styles.error}>{error ?? google.error}</Text>}
              <Text style={styles.note}>{google.configured ? "Guest progress stays here. Google keeps your profile across devices." : "Guest progress stays on this device. Google sign-in is unavailable in this build."}</Text>
            </ClubEntrance>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </LinearGradient>;
}
const styles = StyleSheet.create({
  screen: { flex: 1 }, safe: { flex: 1 }, scroll: { flexGrow: 1, justifyContent: "center", padding: 32 }, scrollCompact: { padding: 12 },
  layout: { width: "100%", maxWidth: 1160, alignSelf: "center", gap: 30 }, layoutWide: { flexDirection: "row", alignItems: "center", gap: 26 },
  hero: { gap: 20 }, heroWide: { flex: 1, alignItems:"center" }, heroCompact: { gap: 6 }, brand: { flexDirection: "row", alignItems: "center", gap: 13 }, brandName: { color: colors.ivory, fontSize: 19, fontWeight: "900", letterSpacing: 1 }, brandCaption: { color: colors.gold, fontSize: 9, fontWeight: "700", letterSpacing: 3, marginTop: 5 },
  heroTitle: { color: colors.ivory, fontSize: 49, lineHeight: 55, fontWeight: "700", letterSpacing: -1.6 }, heroTitleCompact: { fontSize: 32, lineHeight: 37, letterSpacing: -0.9 }, gold: { color: colors.gold }, heroBody: { color: colors.ivoryMuted, fontSize: 12, lineHeight: 18, maxWidth: 340,textAlign:"center" },
  form: { borderRadius: 24, backgroundColor: "#0A2433F5", borderWidth: 1, borderColor: "#BA975D", padding: 30 }, formWide: { flex: 1, maxWidth: 470 }, formCompact: { padding: 15 },
  formHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }, formHeadingCompact: { marginBottom: 12 }, eyebrow: { color: colors.gold, fontSize: 9, fontWeight: "700", letterSpacing: 1.8 }, title: { color: colors.ivory, fontSize: 31, fontWeight: "700", letterSpacing: -0.7, marginTop: 6 }, titleCompact: { fontSize: 25 },
  label: { color: colors.ivoryMuted, fontSize: 12, marginBottom: 9 }, input: {flex:1,fontSize:16,color:colors.ivory,minHeight:42,paddingHorizontal:9}, nameRow: { flexDirection:"row",alignItems:"center",minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: "#83B6BC", backgroundColor: "#061B2A", paddingHorizontal: 11 }, inputCompact: { minHeight: 44 },
  avatarRow: { flexDirection: "row", justifyContent: "space-between", gap: 8, marginVertical: 12 }, avatar: { flex: 1, minWidth: 42, maxWidth: 52, minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: "transparent", alignItems: "center", justifyContent: "center" }, avatarSelected: { borderColor: colors.gold, backgroundColor: "#5A5B4D" }, avatarCheck: { position: "absolute", right: 0, bottom: 0, borderRadius: 6, width: 12, height: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.gold },
  guestButton: { minHeight: 48, borderRadius: 12, backgroundColor: "#FFDA91", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 }, guestText: { color: colors.ink, fontSize: 15, fontWeight: "700" }, googleButton: { minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: "#83B6BC", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, marginTop: 10 }, googleText: { color: colors.ivory, fontSize: 13, fontWeight: "600" },
  note: { color: "#B7D7DC", fontSize: 10, lineHeight: 15, marginTop: 12 }, error: { color: colors.danger, fontSize: 12, lineHeight: 18, marginTop: 10 }, disabled: { opacity: 0.42 }, pressed: { opacity: 0.76 }
});
