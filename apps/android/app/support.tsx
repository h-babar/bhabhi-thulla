import {useEffect,useState} from "react";
import {Alert,View,Text,StyleSheet,Pressable,TextInput,Linking} from "react-native";
import {MaterialCommunityIcons} from "@expo/vector-icons";
import {AppScreen} from "@/components/ui/AppScreen";
import {useNativeAuthStore} from "@/store/authStore";
import {supportInbox,reviewDashboard,type Inbox,type Dashboard} from "@/services/api";

export default function Support(){
 const token=useNativeAuthStore(s=>s.authToken);
 return <Centre key={token} token={token}/>;
}

function Centre({token}:{token?:string}){
 const [inbox,setInbox]=useState<Inbox>(),[dashboard,setDashboard]=useState<Dashboard>();
 const [category,choose]=useState("Problem"),[message,write]=useState("");
 const [username,name]=useState(""),[reason,explain]=useState("");
 const [busy,working]=useState(false),[notice,say]=useState("");
 async function run(action:"load"|"send"|"review",id?:Parameters<typeof reviewDashboard>[1]){
   if(busy)return;
   working(true);say("");
   try{
     if(!token){
       await Linking.openURL("mailto:engr.hamza080@gmail.com?subject="+encodeURIComponent("Bhabhi Thulla • "+category)+"&body="+encodeURIComponent(message));
     }else if(action==="review"){
       setDashboard(await reviewDashboard(token,id));
       if(id)say(typeof id==="number"?"Request resolved":"Changes saved");
     }else{
       setInbox(await supportInbox(token,action==="send"?{category,message}:undefined));
       if(action==="send"){write("");say("Thanks! Your request is now in your inbox.")}
     }
   }catch(e){say(e instanceof Error?e.message:"Please try again.")}
   finally{working(false)}
 }
 useEffect(()=>{if(token)void run("load")},[token]);
 function button(label:string,press:()=>void,selected=false,disabled=false){
  return <Pressable key={label} accessibilityRole="button" accessibilityState={{disabled:busy||disabled,selected}} disabled={busy||disabled} onPress={press}
    style={({pressed})=>[s.btn,selected&&s.on,(busy||pressed||disabled)&&{opacity:.55}]}><Text style={[s.label,selected&&{color:"#132432"}]}>{label}</Text></Pressable>
 }
 const status=<Text accessibilityLiveRegion="polite" style={s.gold}>{busy?"Connecting…":notice}</Text>;
 if(dashboard)return <AppScreen back title="Admin dashboard" eyebrow="PRIVATE  /  TABLE OPERATIONS" onBack={()=>{setDashboard(undefined);void run("load")}}>
  <View style={s.row}>{button("Refresh",()=>void run("review"),true)}{button("Support centre",()=>{setDashboard(undefined);void run("load")})}</View>{status}
  <View style={s.row}>{[["Connected seats",dashboard.players],["Live matches",dashboard.matches],["Accounts",dashboard.accounts],["Wallet coins",dashboard.coins],["Credits · 24h",dashboard.credits],["Debits · 24h",dashboard.debits]].map(([name,value])=>
    <View key={name} style={[s.card,{flexGrow:1,minWidth:"30%"}]}><Text style={s.body}>{name}</Text><Text style={s.title}>{value?.toLocaleString()}</Text></View>)}</View>
  <View style={s.card}><Text style={s.title}>Service controls</Text>
  <Text style={s.body}>Cloud saves · {dashboard.storage?.state??"Unknown"} · Revision {dashboard.storage?.revision??"—"}</Text>
  <Text style={s.body}>Wallet discrepancies · {dashboard.discrepancies?.map(d=>d.username).join(", ")||"None detected"}</Text>
  {button(dashboard.maintenance?"Resume new games":"Pause new games",()=>Alert.alert("Change matchmaking?","Current games can finish.",[{text:"Cancel"},{text:"Confirm",onPress:()=>void run("review",{maintenance:!dashboard.maintenance})}]))}
  </View><View style={s.card}>
  <Text style={s.title}>Account review</Text>
  <TextInput style={[s.input,{minHeight:44}]} placeholder="Exact username" placeholderTextColor="#aacadd" value={username} onChangeText={name} autoCapitalize="none"/>
  <TextInput style={[s.input,{minHeight:44}]} placeholder="Reason shown to the player" placeholderTextColor="#aacadd" value={reason} onChangeText={explain} maxLength={180}/>
  <View style={s.row}>{["Warn","Suspend 24h","Restore"].map(action=>button(action,()=>Alert.alert(action+" · "+username,reason,[{text:"Cancel"},{text:"Confirm",onPress:()=>void run("review",{action,username:username.trim(),reason})}]),false,!username.trim()||reason.trim().length<5))}</View>
  {dashboard.reviews?.map((r,i)=><Text key={i} style={s.body}>{r.username} · {r.action} · {r.reason} · {new Date(r.at).toLocaleString()}</Text>)}</View>
  <Text style={s.title}>Fair play · Last 24 hours</Text><Text style={s.body}>Review only. These patterns do not prove intent. Credit bursts use the last 10 minutes.</Text>
  {!dashboard.flags.length&&<Text style={s.gold}>No unusual patterns detected</Text>}
  {dashboard.flags.map((f,i)=><View key={i} style={s.card}><Text style={s.gold}>{f.username} · {f.category}</Text><Text style={s.body}>{f.evidence}</Text></View>)}
  <Text style={s.title}>Reported accounts</Text>
  {!dashboard.reports.length&&<Text style={s.body}>No reports</Text>}
  {dashboard.reports.map((r,i)=><View key={i} style={s.card}><Text style={s.gold}>{r.username} · {r.reporters} reporting</Text><Text style={s.body}>{r.reason} · {new Date(r.created).toISOString().slice(0,10)}</Text></View>)}
  <Text style={s.title}>Open requests</Text>
  {!dashboard.tickets.length&&<Text style={s.body}>Inbox clear</Text>}
  {dashboard.tickets.map(t=><View key={t.id} style={s.card}><Text style={s.gold}>#{t.id} · {t.username} · {t.category} · {new Date(t.created).toLocaleString()}</Text><Text selectable style={s.body}>{t.message}</Text>{button("Mark resolved",()=>void run("review",t.id))}</View>)}
 </AppScreen>;
 return <AppScreen back title="Support centre" eyebrow="PLAYER CARE">
  <View style={s.card}>
   <View style={s.row}><MaterialCommunityIcons name="lifebuoy" size={28} color="#ffda91"/><Text style={s.title}>How can we help?</Text></View>
   <View style={s.row}>{["Problem","Feedback"].map(c=>button(c,()=>choose(c),category===c))}</View>
   <Text style={s.body}>{category==="Problem"?"Tell us what happened and when. Include your room code if relevant.":"What would make your next game better?"} Leave out private information.</Text>
   <TextInput multiline editable={!busy} maxLength={1000} value={message} onChangeText={write} placeholder="Write at least 8 characters…" placeholderTextColor="#98b4be" style={s.input} accessibilityLabel="Your message"/>
   <View style={s.row}>{button(token?"Send request":"Open email draft",()=>void run("send"),true,message.trim().length<8)}<Text style={s.body}>{message.length}/1000</Text></View>
   {!token&&<Text style={s.body}>Sign in with Google for in-app requests and status updates.</Text>}
  </View>{status}
  {token&&<View style={s.row}><Text style={s.title}>My requests</Text>{button("Refresh",()=>void run("load"))}{inbox?.admin&&button("Admin dashboard",()=>void run("review"),true)}</View>}
  {inbox?.tickets.map(t=><View key={t.id} style={s.card}><Text style={s.gold}>#{t.id} · {t.category} · {t.status}</Text><Text style={s.body}>{t.message}</Text><Text style={s.body}>{new Date(t.created).toLocaleString()}</Text></View>)}
 </AppScreen>
}

const s=StyleSheet.create({
 row:{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:10},
 card:{backgroundColor:"#102e41",padding:16,borderWidth:1,borderColor:"#386075",gap:10,borderRadius:18,marginVertical:5},
 title:{fontSize:19,fontWeight:"800",color:"#fff5d8",marginVertical:8},
 body:{color:"#c6dfe7",lineHeight:20},gold:{color:"#ffda91",fontWeight:"700",marginVertical:5},
 btn:{minHeight:44,justifyContent:"center",alignItems:"center",borderRadius:14,backgroundColor:"#245366",paddingHorizontal:16},on:{backgroundColor:"#ffda91"},
 label:{color:"#f2faff",fontWeight:"800"},input:{backgroundColor:"#071c2b",padding:14,color:"#fff",fontSize:16,minHeight:110,borderRadius:12,textAlignVertical:"top"}
});
