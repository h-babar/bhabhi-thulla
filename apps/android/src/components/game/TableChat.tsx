import {Phrase} from "@/store/language";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { ChatMessage } from "@getaway-cards/shared";
import { LinearGradient } from "expo-linear-gradient";
import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { EMOJIS, WORDS } from "./ReactionTray";
import { useSceneControls } from "./SceneControls";

interface Props {
  open:boolean; close:()=>void; messages:ChatMessage[]; playerId?:string; players:number;
  voice:boolean; muted:boolean; onSpeaker:()=>void; offline:boolean;
  send:(text:string)=>Promise<boolean>; react:(text:string)=>Promise<boolean>;
}

export function TableChat(p:Props) {
  const insets=useSafeAreaInsets();
  const {width,height}=useWindowDimensions();
  const scene=useSceneControls();
  const accent=scene?.accent ?? "#ffda90";
  const [body,setBody]=useState("");
  const [sending,setSending]=useState(false);
  const [failed,setFailed]=useState(false);
  const [typing,setTyping]=useState(false);
  const ordered=useMemo(()=>p.open ? [...p.messages].sort((a,b)=>b.at-a.at) : [],[p.open,p.messages]);
  const submit=async()=>{
    const text=body.trim();
    if(sending || !text) return;
    setSending(true);
    setFailed(false);
    try {
      if(await p.send(text)) setBody(current=>current===body?"":current);
      else setFailed(true);
    } catch {setFailed(true);}
    finally {setSending(false);}
  };
  if(!p.open) return null;
  const small=height<500 && typing;
  const close=()=>{setTyping(false);p.close();};
  return <Modal visible transparent animationType="fade" onRequestClose={close}>
    <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS==="ios"?"padding":"height"}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Dismiss table chat" onPress={close}/>
      <LinearGradient colors={["#153843","#0a2030","#051725"]} style={[s.panel,{
        width:Math.min(width,Math.max(350,Math.min(510,width*.51))),paddingRight:12+insets.right,
        paddingTop:Math.max(6,insets.top),paddingBottom:Math.max(6,insets.bottom),borderLeftColor:accent
      }]}>
        <View style={s.row}>
          <MaterialCommunityIcons name="message-text-outline" size={22} color={accent}/>
          <View style={s.fill}>
            <Text style={s.title}><Phrase label={"Table chat"}/></Text>
            {!small && <Text style={s.meta}>{p.offline?"Offline table":p.players+" seats  ·  This table only"}</Text>}
          </View>
          {p.voice && <Pressable style={s.icon} accessibilityRole="button" accessibilityLabel={p.muted?"Restore voices":"Mute other players"} onPress={p.onSpeaker}>
            <MaterialCommunityIcons name={p.muted?"volume-off":"volume-high"} size={21} color={p.muted?accent:"#d5f5e6"}/>
          </Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel="Close chat" style={s.icon} onPress={close}><MaterialCommunityIcons name="close" size={22} color="white"/></Pressable>
        </View>
        {ordered.length ? <FlatList inverted style={s.fill} data={ordered} keyExtractor={m=>m.id} keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag" contentContainerStyle={{paddingVertical:6}}
          renderItem={({item:m})=>{
            const own=m.playerId===p.playerId;
            return <View style={[s.line,own && {justifyContent:"flex-end"}]}>
              {!own && <PlayerAvatar name={m.username} avatarId={m.avatar} size={30}/>}
              <View style={[s.bubble,own && s.own]}>
                <View style={s.byline}><Text numberOfLines={1} style={[s.sender,own && {color:"#a9ffda"}]}>{own?"You":m.username}</Text>
                  <Text style={s.time}>{new Date(m.at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</Text></View>
                <Text style={s.body}>{m.body}</Text>
              </View>
            </View>;
          }}/> : <View style={s.empty}>
            {!small && <MaterialCommunityIcons name="cards-playing-outline" size={32} color={accent}/>}
            <Text style={s.meta}>{p.offline?"Only you can see this offline chat.":"Say hello to the table."}</Text>
          </View>}
        {!small && <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{flexGrow:0,flexShrink:0,height:50}} contentContainerStyle={s.row}>
          {[...EMOJIS,...WORDS].map(value=><Pressable key={value} accessibilityRole="button" accessibilityLabel={"React with "+value}
            onPress={()=>{void p.react(value).then(ok=>{if(ok)close();});}} style={({pressed})=>[s.icon,pressed && {backgroundColor:"#37615e"}]}>
            <Text style={{fontSize:value.length>4?13:21,color:"#ffe5ac",fontWeight:"700"}}>{value}</Text></Pressable>)}
        </ScrollView>}
        {failed && <Text accessibilityRole="alert" style={{color:"#ffca93"}}>Message not sent. Tap send to retry.</Text>}
        <View style={s.inputRow}>
          <TextInput style={s.input} value={body} onChangeText={v=>{setBody(v);setFailed(false);}} onFocus={()=>setTyping(true)} onBlur={()=>setTyping(false)}
            placeholder="Message the table" placeholderTextColor="#96aebc" returnKeyType="send" onSubmitEditing={submit} maxLength={180}/>
          {body.length>150 && <Text style={s.time}>{180-body.length}</Text>}
          <Pressable accessibilityLabel="Send message" accessibilityRole="button" disabled={!body.trim()||sending} onPress={submit}
            style={[s.icon,{backgroundColor:accent,opacity:body.trim()&&!sending?1:.45}]}><MaterialCommunityIcons name="send" size={20} color="#102532"/></Pressable>
        </View>
      </LinearGradient>
    </KeyboardAvoidingView>
  </Modal>;
}
const s=StyleSheet.create({
  overlay:{flex:1,backgroundColor:"#0007",alignItems:"flex-end"},
  panel:{height:"100%",paddingLeft:12,borderLeftWidth:1,gap:4},
  fill:{flex:1},row:{flexDirection:"row",alignItems:"center",gap:8},
  title:{color:"#fff5dc",fontSize:18,fontWeight:"900"},meta:{color:"#bdd4dd",fontSize:12},
  icon:{minWidth:44,height:44,paddingHorizontal:8,borderRadius:16,alignItems:"center",justifyContent:"center",backgroundColor:"#ffffff12"},
  line:{flexDirection:"row",alignItems:"flex-end",gap:7,marginVertical:4},
  bubble:{maxWidth:"82%",backgroundColor:"#213e50",borderRadius:16,borderBottomLeftRadius:4,paddingHorizontal:13,paddingVertical:8},
  own:{backgroundColor:"#116354",borderBottomLeftRadius:16,borderBottomRightRadius:4},
  byline:{flexDirection:"row",alignItems:"center",gap:12,justifyContent:"space-between"},
  sender:{color:"#ffdb94",fontSize:12,fontWeight:"800",flexShrink:1},time:{color:"#c3dbdf",fontSize:10},
  body:{fontSize:14,lineHeight:20,color:"white",marginTop:2},
  empty:{flex:1,alignItems:"center",justifyContent:"center",gap:6,overflow:"hidden"},
  inputRow:{flexDirection:"row",alignItems:"center",backgroundColor:"#061521",borderRadius:18,borderColor:"#386374",borderWidth:1,padding:3,gap:6},
  input:{flex:1,minHeight:44,paddingHorizontal:10,color:"#fff",fontSize:15}
});
