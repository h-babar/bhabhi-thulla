import {useState} from "react";
import {Alert,Pressable,Text,TextInput,View,StyleSheet} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {useRouter} from "expo-router";
import type {Club,FriendActionResponse} from "@getaway-cards/shared";
import {applyJoinResponse,getNativeSocket,useNativeGameStore} from "@/store/gameStore";
import {useFriendsStore} from "@/store/friendsStore";
import {useClub,syncClub} from "@/store/club";
import {useT} from "@/store/language";

export function Groups(){
 const {data,id,busy,error}=useClub(), t=useT(),router=useRouter();
 const friends=useFriendsStore(s=>s.snapshot.friends);
 const [editing,edit]=useState(""),[name,set]=useState(""),[ids,pick]=useState<string[]>([]),[sending,send]=useState(false);
 const target=data?.groups.find(g=>g.id===editing);
 const reset=(next="")=>{edit(next);set("");pick([]);};
 const submit=async()=>{if(await syncClub(target?{op:"add",group:target.id,ids}:{op:"create",name,ids}))reset();};
 const invite=async(g:Club["groups"][number])=>{
   const members=g.members.filter(m=>!m.pending && m.id!==id);
   const eligible=members.filter(m=>friends.some(f=>f.id===m.id && f.presence.status==="online"));
   if(!eligible.length)return Alert.alert("No friends available","Invite friends when they are online and free.");
   send(true);
   let count=0,code="",first:FriendActionResponse["roomJoin"];
   for(const m of eligible){
     const socket=getNativeSocket();
     if(!socket.connected)break;
     const result=await new Promise<FriendActionResponse|undefined>(resolve=>{
       const timer=setTimeout(()=>resolve(undefined),6000);
       socket.emit("friends:invite",{profileId:m.id},r=>{clearTimeout(timer);resolve(r);});
     });
     if(!result)break;
     if(result.ok && result.roomCode){code=result.roomCode;first??=result.roomJoin;count++;}
   }
   send(false);
   if(!code)return Alert.alert("Invitation unavailable","Check your connection and try again.");
   if(first?applyJoinResponse(first):await useNativeGameStore.getState().joinRoom(code))router.push("/lobby");
   if(count<members.length)Alert.alert(count+" of "+members.length+" invited","Some players were unavailable. Share the room link from the lobby.");
 };
 const button=(label:string,fn:()=>void,selected=false,disabled=false)=><Pressable disabled={busy || sending || disabled} onPress={fn} style={[s.button,selected&&{backgroundColor:"#ffdb91"},disabled&&{opacity:.45}]}><Text style={{color:selected?"#1c2134":"#dbf5fa",fontWeight:"700"}}>{t(label)}</Text></Pressable>;
 return <LinearGradient colors={["#203953","#102439"]} style={s.box}>
 <View style={s.row}><Text style={[s.title,{flex:1}]}>♣  {t("Groups")}  ·  {data?.groups.length??0}</Text>{button("Refresh",()=>void syncClub())}{button(editing?"Cancel":"New group",()=>reset(editing?"":"new"),true)}</View>
 {error && <Text style={s.note}>{error}</Text>}
 {!editing && !data?.groups.length && <Text style={s.note}>Save a group of up to six. Invite everyone available to one private table.</Text>}
 {!!editing && <>
 {!target && <TextInput value={name} onChangeText={set} maxLength={28} placeholder="Group name" placeholderTextColor="#b7c9da" style={{backgroundColor:"#0e1d32",padding:12,borderRadius:12,color:"white"}}/>}
 <Text style={s.note}>{target?.name??t("Friends")} · {ids.length} / {6-(target?.members.length??1)} selected</Text>
 <View style={s.row}>{friends.filter(f=>!target?.members.some(m=>m.id===f.id)).map(f=><View key={f.id}>{button("@"+f.username,()=>pick(ids.includes(f.id)?ids.filter(i=>i!==f.id):[...ids,f.id]),ids.includes(f.id),!ids.includes(f.id)&&ids.length>=6-(target?.members.length??1))}</View>)}
 {!friends.length && <Text style={s.note}>Add friends below first.</Text>}
 {button("Invite",submit,true,!ids.length || (!target&&!name.trim()))}</View></>}
 {data?.groups.map(g=><View key={g.id} style={s.group}>
 <Text style={s.title}>{g.name}</Text>
 <Text style={s.note}>{g.members.map(m=>(m.id===g.owner?"♛ ":"")+"@"+m.name+(m.pending?" …":"")).join("   ·   ")}</Text>
 <View style={s.row}>{g.pending?button("Accept",()=>void syncClub({op:"accept",group:g.id}),true):button("Invite group",()=>void invite(g),true)}
 {g.owner===id && g.members.length<6 && button("Invite",()=>reset(g.id))}
 {button(g.pending?"Decline":g.owner===id?"Disband":"Leave",()=>Alert.alert(g.name,g.owner===id?"Close this group for everyone?":"Remove this group?",[{text:t("Cancel")},{text:"OK",onPress:()=>void syncClub({op:"leave",group:g.id})}]))}</View>
 </View>)}
 </LinearGradient>;
}
const s=StyleSheet.create({box:{padding:15,borderRadius:20,borderWidth:1,borderColor:"#457084",gap:10},row:{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:8},button:{padding:12,borderRadius:14,backgroundColor:"#30516b"},title:{fontSize:17,fontWeight:"900",color:"#ffe4a6"},note:{color:"#bfd9e8",lineHeight:20},group:{borderTopWidth:1,borderColor:"#365569",paddingTop:12,gap:9}});
