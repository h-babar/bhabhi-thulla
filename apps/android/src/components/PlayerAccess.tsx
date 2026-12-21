import {recoverVideo} from "@/store/adRecovery";
import {markPractice} from "@/store/offlineWallet";
import {createContext,useContext,useEffect,useState,type ReactNode} from "react";
import {Alert,NativeModules,BackHandler,Linking,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {useRouter} from "expo-router";
import {API_URL} from "@/config/env";
import {useNativeGameStore} from "@/store/gameStore";
import {useNativeAuthStore} from "@/store/authStore";
import {eraseAccount,fetchNotice,reportPlay} from "@/services/api";
import {deleteSignIn} from "@/services/firebase";
import {AppScreen} from "@/components/ui/AppScreen";

const KEY="player.age.terms.v1";
export const Teen=createContext(false);
const play="https://play.google.com/store/apps/details?id=com.hamzababar.bhabhithulla";
function Action({label,onPress,primary=false}:{label:string;onPress:()=>void;primary?:boolean}){
 return <Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>[s.button,primary&&{backgroundColor:"#fbd18b"},pressed&&{opacity:.65}]}><Text style={[s.label,primary&&{color:"#102331"}]}>{label}</Text></Pressable>
}
function links(){
 return <View style={s.row}>{[["privacy","Privacy policy"],["terms","Terms"],["community","Community guidelines"],["delete-account","Deletion help"]].map(([path,label])=><Pressable key={path} accessibilityRole="link" onPress={()=>void Linking.openURL(API_URL+"/"+path)}><Text style={s.link}>{label}</Text></Pressable>)}</View>
}
type Health={minimumBuild:number;latestBuild:number;maintenance:boolean;saving:string;storage:string};
async function health():Promise<Health>{
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000);
 try{const r=await fetch(API_URL+"/health",{signal:c.signal});if(!r.ok)throw Error();return await r.json()}finally{clearTimeout(timer)}
}
export function Access({children}:{children:ReactNode}){
 const [band,set]=useState<string>(),[choice,choose]=useState(""),[update,prompt]=useState<"required"|"optional">();
 const token=useNativeAuthStore(a=>a.authToken);
 useEffect(()=>{void AsyncStorage.getItem(KEY).then(v=>set(v??"")).catch(()=>set(""))},[]);
 useEffect(()=>{if(band!=="adult")return;
   void health().then(h=>{
    if(useNativeGameStore.getState().roomState?.status==="playing")return;
    if(h.minimumBuild>56)prompt("required");else if(h.latestBuild>56)prompt("optional");
    else if(h.maintenance)Alert.alert("Maintenance","New online matches are paused. Offline play is available.");
   }).catch(()=>{});
 },[band]);
 useEffect(()=>{if(band==="adult"&&token)void fetchNotice(token).then(async r=>{if(r.integrity && NativeModules.PlayerSafety){const proof=await NativeModules.PlayerSafety.token(r.integrity.project,r.integrity.hash);await reportPlay(token,proof)}if(r.notice)Alert.alert("Fair play reminder",r.notice.reason)}).catch(()=>{})},[token,band]);
 useEffect(()=>{if(band==="adult")NativeModules.RoyalAds?.refreshConsent?.()},[band]);
 const account=useNativeAuthStore(a=>a.profile?.id);
 useEffect(()=>{
   if(band!=="adult"||!account||!token)return;
   let stopped=false,timer:ReturnType<typeof setTimeout>;
   const poll=async()=>{
     const pending=await recoverVideo(account).catch(()=>true);
     if(!stopped)timer=setTimeout(poll,pending?30000:90000);
   };
   void poll();
   return ()=>{stopped=true;clearTimeout(timer)};
 },[account,band,token]);
 if(band===undefined)return <View style={{flex:1,backgroundColor:"#071722"}}/>;
 if((band==="adult"||band==="teen")&&!update)return <Teen.Provider value={band==="teen"}>{children}</Teen.Provider>;
 async function confirm(){
  await AsyncStorage.setItem(KEY,choice);set(choice);
 }
 return <LinearGradient colors={["#0d403f","#081b2a","#06121c"]} style={{flex:1}}><ScrollView contentContainerStyle={s.shell}>
 <View style={s.panel}><Text style={s.kicker}>♠   BHABHI THULLA     /     PLAYER CARE</Text>
 {update?<><Text style={s.title}>{update==="required"?"Update required":"New version available"}</Text><Text style={s.copy}>Update from Google Play to use the latest game features.</Text><Action primary label="Open Google Play" onPress={()=>void Linking.openURL(play)}/>{update==="optional"&&<Action label="Later" onPress={()=>prompt(undefined)}/>}</>:band==="child"?<>
 <Text style={s.title}>This game is for ages 13 and up</Text><Text style={s.copy}>Please ask a parent or guardian if you need help.</Text><Action label="Exit" onPress={()=>BackHandler.exitApp()}/></>:<>
 <Text style={s.title}>Choose your age group</Text>
 <Text style={s.copy}>We save your age group on this device. No birthday is needed.</Text>
 <View style={s.row}>{[["child","Under 13"],["teen","13–17"],["adult","18 or older"]].map(([key,label])=><Action key={key} label={label!} primary={choice===key} onPress={()=>choose(key!)}/>)}</View>
 {choice==="teen"&&<Text style={s.copy}>With a guardian’s permission, play offline against bots. No stakes, voice, public profile or online chats.</Text>}
 {choice==="adult"&&<Text style={s.copy}>Coins have no cash value. Online play includes chat and optional voice.</Text>}
 {links()}
 {choice!==""&&<Action label={choice==="child"?"Continue":choice==="teen"?"I have permission and accept the terms and guidelines":"I accept the terms and community guidelines"} primary onPress={()=>void confirm().catch(()=>Alert.alert("Unable to save your choice"))}/>}
 </>}</View></ScrollView></LinearGradient>
}

export function PracticeHome(){
 const router=useRouter();
 const [seats,pick]=useState(4);
 async function start(){
  const ok=await useNativeGameStore.getState().quickPlay("normal",{maxPlayers:seats});
  if(ok){markPractice(useNativeGameStore.getState().roomState?.matchId);router.replace({pathname:"/match",params:{practice:"1"}})}
 }
 return <AppScreen eyebrow="OFFLINE  /  TEEN MODE" title="Practice table"><View style={s.panel}>
 <Text style={s.title}>Play against bots</Text><Text style={s.copy}>Pick a table size. Practice has no entry cost or coin prizes.</Text>
 <View style={s.row}>{[2,3,4,5,6].map(n=><Action label={n+" seats"} key={n} primary={n===seats} onPress={()=>pick(n)}/>)}</View>
 <View style={s.row}><Action label="Deal cards" primary onPress={()=>void start()}/><Action label="Rules" onPress={()=>router.push("/rules")}/></View>{links()}</View></AppScreen>
}

export function Care(){
 const token=useNativeAuthStore(a=>a.authToken),router=useRouter();
 const [status,show]=useState("Checking service…"),[confirmed,write]=useState(""),[busy,lock]=useState(false);
 function refresh(){show("Checking service…");void health().then(h=>show(h.maintenance?"Maintenance · New games paused":h.saving==="retrying"?"Cloud saves reconnecting":"Online · "+(h.storage==="neon"?"Cloud saves ready":"Service available"))).catch(()=>show("Server unreachable. Try again or play offline."))}
 useEffect(refresh,[]);
 async function remove(){
  if(!token||busy)return;lock(true);
  try{
   await eraseAccount(token);
   let complete=true;
   try{await deleteSignIn()}catch{complete=false}
   await useNativeAuthStore.getState().logout();
   router.replace("/auth");
   Alert.alert("Game profile deleted",complete?"Your Google account is unchanged.":"Your Firebase sign-in could not be removed. Contact engr.hamza080@gmail.com to finish removal.");
  }catch(e){Alert.alert("Check account status",e instanceof Error?e.message:"Please contact support.")}
  finally{lock(false)}
 }
 return <AppScreen title="Privacy & account" eyebrow="PLAYER CARE" back><View style={s.panel}>
 <Text style={s.kicker}>SERVICE STATUS</Text><Text style={s.copy}>{status}</Text><View style={s.row}><Action label="Refresh" onPress={refresh}/><Action label="Support centre" onPress={()=>router.push("/support" as never)}/></View>
 {links()}<Text style={s.title}>Restore progress</Text><Text style={s.copy}>On a new phone, sign in with the same Google account to recover saved coins, rankings and rewards. Guest progress stays on this device.</Text>
 {token?<><Text style={s.title}>Delete account</Text><Text style={s.copy}>Sign out and sign back in first. This permanently deletes your game profile, coins, ranking, purchases and friends. Shared match results and limited recovery copies may remain. Your Google account stays intact. Type DELETE to continue.</Text>
 <TextInput accessibilityLabel="Deletion confirmation" autoCapitalize="characters" value={confirmed} onChangeText={write} placeholder="DELETE" placeholderTextColor="#9baeb7" style={[s.copy,s.button]}/>
 {confirmed==="DELETE"&&!busy&&<Action label="Delete account" onPress={()=>Alert.alert("Permanently delete your game account?","This cannot be undone.",[{text:"Cancel"},{text:"Delete permanently",style:"destructive",onPress:()=>void remove()}])}/>}
 </>:<Text style={s.copy}>To erase local guest progress, clear this app’s storage in Android settings.</Text>}</View></AppScreen>
}
const s=StyleSheet.create({
 shell:{flexGrow:1,justifyContent:"center",alignItems:"center",padding:20},
 panel:{width:"100%",maxWidth:780,alignSelf:"center",padding:18,gap:10,borderRadius:20,borderWidth:1,borderColor:"#95784c",backgroundColor:"#0d2637"},
 title:{fontSize:24,fontWeight:"900",color:"#fff1cf"},kicker:{fontSize:12,fontWeight:"900",letterSpacing:1.5,color:"#ffd48b"},
 row:{flexDirection:"row",flexWrap:"wrap",gap:9},copy:{color:"#cde2eb",fontSize:15,lineHeight:21},
 button:{borderRadius:14,backgroundColor:"#21475c",paddingHorizontal:16,minHeight:46,justifyContent:"center",alignItems:"center"},
 label:{fontWeight:"800",color:"#f5f5ee"},link:{color:"#86e2ca",fontWeight:"700",paddingVertical:12}
});
