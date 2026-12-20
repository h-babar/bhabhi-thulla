import {RewardVideo} from "@/components/RewardVideo";
import {useCardAccess} from "@/store/cardAccess";
import {MaterialCommunityIcons} from "@expo/vector-icons";
import {LinearGradient} from "expo-linear-gradient";
import {Phrase} from "@/store/language";
import {configureReports,useReports} from "@/store/diagnostics";
import {SeasonLink} from "@/components/SeasonLink";
import {LanguagePicker} from "@/store/language";
import { useVoiceOptions } from "@/store/voiceOptions";
import { DEFAULT_PLAYER_AUDIO_PREFERENCES, type PlayerPreferences } from "@getaway-cards/shared";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { AppearanceSelector } from "@/components/game/AppearanceSelector";
import { AppScreen } from "@/components/ui/AppScreen";
import { useNativeAuthStore } from "@/store/authStore";
import { useAppearanceStore } from "@/store/appearanceStore";
import { cardThemeForServer } from "@/theme/gameAppearance";
import { colors, glassPanel, type } from "@/theme/tokens";
import { enablePushNotifications } from "@/services/notifications";

export function SettingsScreen() {
  const access=useCardAccess();
  const reports=useReports(s=>s.enabled);
  const entrance=useAppearanceStore(s=>s.entrance);
  const quality=useAppearanceStore(s=>s.effectsQuality);
  const voice=useVoiceOptions();
  const router = useRouter();
  const [section, setSection] = useState<"table" | "audio" | "preferences">("table");
  const profile = useNativeAuthStore((state) => state.profile);
  const guest = useNativeAuthStore((state) => state.guest);
  const updateProfile = useNativeAuthStore((state) => state.updateProfile);
  const updateGuest = useNativeAuthStore((state) => state.updateGuestPreferences);
  const loading = useNativeAuthStore((state) => state.loading);
  const authToken = useNativeAuthStore((state) => state.authToken);
  const [notificationMessage, setNotificationMessage] = useState<string>();
  const [prefs, setPrefs] = useState<PlayerPreferences>(profile?.preferences ?? guest?.preferences ?? {
    tableTheme: "casino",
    cardBack: "classic",
    ...DEFAULT_PLAYER_AUDIO_PREFERENCES,
    reducedMotion: false,
    highContrast: false,
    language: "en",
    activityVisibility: "friends",
    friendOnlineNotifications: false,
    shareAvatarInResults: true,
    shareUsernameInResults: true
  });
  const patch = (value: Partial<PlayerPreferences>) => setPrefs((current) => ({ ...current, ...value }));
  const save = async () => {
    const appearance = useAppearanceStore.getState();
    const savedPreferences: PlayerPreferences = {
      ...prefs,
      tableTheme: appearance.tableThemeId,
      cardBack: cardThemeForServer(appearance.cardFaceThemeId)
    };
    if (profile) await updateProfile({ preferences: savedPreferences }); else updateGuest(savedPreferences);
    if (prefs.friendOnlineNotifications && authToken) {
      const result = await enablePushNotifications(authToken);
      if (!result.ok) { setNotificationMessage(result.error); return; }
    }
    router.back();
  };
  return <AppScreen title="Settings" eyebrow="GAME PREFERENCES" back>
    <LanguagePicker/>
    <View style={{flexDirection:"row",flexWrap:"wrap",alignItems:"center",gap:8}}>
      <Text style={{color:"#fff0c1",fontWeight:"800"}}><Phrase label={"Player entrance"}/></Text>
      {(["Crown","Glide","Still"] as const).map(value=><Pressable key={value} onPress={()=>useAppearanceStore.setState({entrance:value})} style={{borderRadius:12,padding:12,backgroundColor:entrance===value?"#815330":"#193b53"}}><Text style={{color:"#fff1cc"}}>{value}</Text></Pressable>)}
    </View>
    <View style={{flexDirection:"row",gap:7,flexWrap:"wrap"}}>{(["high","low","off"] as const).map((q,i)=><Pressable key={q} onPress={()=>useAppearanceStore.getState().setEffectsQuality(q)} style={{borderRadius:14,padding:12,backgroundColor:quality===q?"#805231":"#17394d"}}><Text style={{color:"#fff1cc"}}>{["Adaptive graphics","Light effects","Battery saver"][i]}</Text></Pressable>)}</View>
    <SeasonLink tab="Report"/>
    <View style={styles.tabs}>{(["table", "audio", "preferences"] as const).map(item => <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: section === item }} onPress={() => setSection(item)} style={[styles.tab, section === item && styles.tabActive]}><Text style={[styles.tabText, section === item && styles.tabTextActive]}>{item === "table" ? "Appearance" : item === "audio" ? "Sound & voice" : "Preferences"}</Text></Pressable>)}</View>
    {section === "table" && <AppearanceSelector />}
    {section === "audio" && <View style={[styles.panel, glassPanel]}><Text style={styles.section}><Phrase label={"AUDIO & FEEDBACK"}/></Text><Toggle label="Master sound" value={prefs.soundEnabled} onChange={(value) => patch({ soundEnabled: value })} /><VolumeControl label="Master volume" value={prefs.masterVolume} onChange={(value) => patch({ masterVolume: value })} /><Toggle label="Dynamic music" value={prefs.musicEnabled} onChange={(value) => patch({ musicEnabled: value })} /><VolumeControl label="Music volume" value={prefs.musicVolume} onChange={(value) => patch({ musicVolume: value })} /><Toggle label="Gameplay sounds" value={prefs.gameplaySoundsEnabled} onChange={(value) => patch({ gameplaySoundsEnabled: value })} /><VolumeControl label="Gameplay volume" value={prefs.gameplaySoundsVolume} onChange={(value) => patch({ gameplaySoundsVolume: value })} /><Toggle label="UI sounds" value={prefs.uiSoundsEnabled} onChange={(value) => patch({ uiSoundsEnabled: value })} /><Toggle label="Voice chat" value={prefs.voiceEnabled} onChange={(value) => patch({ voiceEnabled: value })} /><Toggle label="Mute other players" value={voice.muteOthers} onChange={muteOthers=>useVoiceOptions.setState({muteOthers})}/><VolumeControl label="Voice volume" value={prefs.voiceVolume} onChange={(value) => patch({ voiceVolume: value })} />
        <VolumeControl label="Voice activation sensitivity" value={(voice.sensitivity-.04)/.46} onChange={v=>useVoiceOptions.setState({sensitivity:.04+.46*v})}/>
        <Toggle label="Noise suppression" value={voice.noiseSuppression} onChange={noiseSuppression=>useVoiceOptions.setState({noiseSuppression})}/>
        <Toggle label="Echo cancellation" value={voice.echoCancellation} onChange={echoCancellation=>useVoiceOptions.setState({echoCancellation})}/>
        <Toggle label="Automatic gain" value={voice.autoGainControl} onChange={autoGainControl=>useVoiceOptions.setState({autoGainControl})}/>
        <Toggle label="Push to talk" value={voice.pushToTalk} onChange={pushToTalk=>useVoiceOptions.setState({pushToTalk})}/><Toggle label="Vibration" value={prefs.vibrationEnabled} onChange={(value) => patch({ vibrationEnabled: value })} /></View>}
    {section === "preferences" && <View style={[styles.panel, glassPanel]}><Text style={styles.section}><Phrase label={"ACCESSIBILITY & PRIVACY"}/></Text><Toggle label="Larger card numbers" value={access.large} onChange={large=>useCardAccess.setState({large})}/>
    <Toggle label="Four suit colors" value={access.colors} onChange={colors=>useCardAccess.setState({colors})}/>
    <Toggle label="High contrast cards" value={access.contrast} onChange={contrast=>useCardAccess.setState({contrast})}/>
    <Toggle label="Reduced motion" value={prefs.reducedMotion} onChange={(value) => patch({ reducedMotion: value })} /><Toggle label="High contrast cards" value={prefs.highContrast} onChange={(value) => patch({ highContrast: value })} /><Toggle label="Friend online notifications" value={prefs.friendOnlineNotifications} onChange={(value) => patch({ friendOnlineNotifications: value })} /><Toggle label="Share username in results" value={prefs.shareUsernameInResults} onChange={(value) => patch({ shareUsernameInResults: value })} /><Toggle label="Share avatar in results" value={prefs.shareAvatarInResults} onChange={(value) => patch({ shareAvatarInResults: value })} /></View>}
    {notificationMessage && <View style={[styles.notice, glassPanel]}><Text style={styles.noticeText}>{notificationMessage}</Text></View>}
    <View style={styles.footerActions}><Pressable disabled={loading} onPress={() => void save()} style={styles.save}><Text style={styles.saveText}>{loading ? "SAVING..." : "SAVE SETTINGS"}</Text></Pressable><Pressable onPress={() => router.back()} style={styles.close}><Text style={styles.closeText}><Phrase label={"CLOSE"}/></Text></Pressable></View>
    <View style={[styles.panel,glassPanel]}>
      <Text style={styles.section}>HELP &amp; PRIVACY</Text>
    <RewardVideo privacy/>
      <View style={{flexDirection:"row",alignItems:"center",gap:12}}>
        <MaterialCommunityIcons name="bug-outline" color={colors.gold} size={23}/>
        <View style={{flex:1,gap:4}}>
          <Text style={styles.toggleLabel}>Error reports · {reports?"On":"Off"}</Text>
          <Text style={{color:"#bad3df",lineHeight:18,fontSize:13}}>Share error types and anonymous crash fingerprints when signed in.</Text>
        </View>
        <Switch accessibilityLabel="Error reports" value={reports} onValueChange={v=>void configureReports(v)} thumbColor={colors.ivory} trackColor={{false:"#386477",true:"#4B9E9A"}}/>
      </View>
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:10}}>
        {([["/support","Support centre","lifebuoy"],["/care","Privacy & account","shield-account-outline"]] as const).map(([path,label,icon])=>
          <Pressable key={path} accessibilityRole="button" onPress={()=>router.push(path as never)} style={({pressed})=>[styles.helpAction,pressed&&{opacity:.72}]}>
            <MaterialCommunityIcons name={icon} size={22} color={colors.gold}/>
            <Text style={{flex:1,fontSize:15,color:colors.ivory,fontWeight:"700"}}>{label}</Text>
            <MaterialCommunityIcons name="chevron-right" size={18} color="#9bc9ca"/>
          </Pressable>)}
      </View>
    </View>
    <LinearGradient colors={["#143C40","#091F2C"]} start={{x:0,y:0}} end={{x:1,y:1}} style={{borderRadius:18,borderWidth:1,borderColor:"#9D814D",padding:18,gap:12}}>
      <View style={{flexDirection:"row",gap:14,alignItems:"center"}}>
        <View style={{width:52,height:52,borderRadius:26,borderColor:"#E2BC74",borderWidth:1,alignItems:"center",justifyContent:"center",backgroundColor:"#0C2932"}}><MaterialCommunityIcons name="cards-spade" size={31} color="#FFE2A3"/></View>
        <View style={{flex:1,gap:3}}>
          <Text style={{color:"#E8C889",fontSize:10,fontWeight:"800",letterSpacing:2}}>DESIGNED &amp; DEVELOPED BY</Text>
          <Text style={{fontSize:23,fontFamily:"serif",fontWeight:"700",color:"#FFF2D8"}}>Hamza Babar</Text>
        </View>
      </View>
      <Pressable accessibilityRole="link" accessibilityLabel="Email Hamza Babar" onPress={()=>void Linking.openURL("mailto:engr.hamza080@gmail.com?subject=Bhabhi%20Thulla").catch(()=>setNotificationMessage("No email app found. Contact engr.hamza080@gmail.com"))} style={{flexDirection:"row",gap:9,alignItems:"center",minHeight:44}}>
        <MaterialCommunityIcons name="email-outline" size={19} color="#F4CF8A"/>
        <Text selectable style={{flex:1,color:"#ABEBDC",fontSize:14}}>engr.hamza080@gmail.com</Text>
        <MaterialCommunityIcons name="arrow-top-right" size={16} color="#F4CF8A"/>
      </Pressable>
      <Text style={{borderTopWidth:1,borderTopColor:"#476561",paddingTop:12,color:"#C2D2D5",fontSize:12}}>© 2027 Hamza Babar. All rights reserved.</Text>
    </LinearGradient>
  </AppScreen>;
}
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) { return <View style={styles.toggle}><Text style={styles.toggleLabel}>{label}</Text><Switch value={value} onValueChange={onChange} thumbColor={colors.ivory} trackColor={{ false: "#386477", true: "#4B9E9A" }} /></View>; }
function VolumeControl({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) { const change = (amount: number) => onChange(Math.max(0, Math.min(1, Math.round((value + amount) * 10) / 10))); return <View style={styles.volume}><Text style={styles.toggleLabel}>{label}</Text><View style={styles.volumeButtons}><Pressable accessibilityLabel={`Lower ${label}`} onPress={() => change(-0.1)} style={styles.volumeButton}><Text style={styles.volumeSymbol}>−</Text></Pressable><Text style={styles.volumeValue}>{Math.round(value * 100)}%</Text><Pressable accessibilityLabel={`Raise ${label}`} onPress={() => change(0.1)} style={styles.volumeButton}><Text style={styles.volumeSymbol}>+</Text></Pressable></View></View>; }
const styles = StyleSheet.create({
  tabs: { flexDirection: "row", gap: 8, backgroundColor: "#1D5064", borderRadius: 14, padding: 5 }, tab: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 10 }, tabActive: { backgroundColor: "#346C7B" }, tabText: { color: colors.ivoryMuted, fontSize: 12, fontWeight: "600" }, tabTextActive: { color: colors.goldBright },
  helpAction:{flexGrow:1,flexBasis:220,minHeight:52,padding:12,gap:10,flexDirection:"row",alignItems:"center",backgroundColor:"#163a4d",borderWidth:1,borderColor:"#406578",borderRadius:14},
  panel: { borderRadius: 20, padding: 18, gap: 13 }, section: { ...type.label, color: colors.gold, fontSize: 9 }, toggle: { minHeight: 48, borderBottomWidth: 1, borderBottomColor: "rgba(184,232,226,0.18)", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, toggleLabel: { color: colors.ivory, fontSize: 13, fontWeight: "700" }, volume: { minHeight: 48, borderBottomWidth: 1, borderBottomColor: "rgba(184,232,226,0.18)", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, volumeButtons: { flexDirection: "row", alignItems: "center", gap: 8 }, volumeButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: "#34788A", borderWidth: 1, borderColor: colors.whiteLine, alignItems: "center", justifyContent: "center" }, volumeSymbol: { color: colors.ivory, fontSize: 20, fontWeight: "800" }, volumeValue: { width: 48, color: colors.emeraldSoft, textAlign: "center", fontSize: 11, fontWeight: "700" }, footerActions: { flexDirection: "row", gap: 10 }, save: { flex: 1, height: 58, borderRadius: 18, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" }, saveText: { color: colors.ink, fontSize: 14, fontWeight: "700", letterSpacing: 1 }, close: { width: 120, height: 58, borderRadius: 18, borderWidth: 1, borderColor: colors.whiteLine, backgroundColor: "#2B687D", alignItems: "center", justifyContent: "center" }, closeText: { color: colors.ivory, fontSize: 12, fontWeight: "700" },
  notice: { borderRadius: 16, padding: 14 },
  noticeText: { color: colors.goldBright, fontSize: 11, fontWeight: "700" }
});
