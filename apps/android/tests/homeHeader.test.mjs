import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import * as jsx from "react/jsx-runtime";
import ts from "typescript";

const source=readFileSync(new URL("../src/components/home/HomeHeader.tsx",import.meta.url),"utf8");
const compiled=ts.transpileModule(source,{fileName:"header.tsx",compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
function render(width,guest=false){
 const taps=[];
 const mocks={
  "react/jsx-runtime":jsx,react:{useState:()=>[width,()=>{}]},
  "react-native":{Animated:{View:"Animated"},Pressable:"Pressable",View:"View",Text:"Text",StyleSheet:{create:x=>x},useWindowDimensions:()=>({width:1024})},
  "expo-router":{useRouter:()=>({push:path=>taps.push(path)})},
  "@getaway-cards/shared":{journeyLevels:["Rookie"],rankTier:()=>({name:"Gold",color:"gold"})},
  "@/components/ui/ClubMotion":{useClubMotion:()=>({entrance:1,drift:{interpolate:({outputRange})=>outputRange[0]}})},
  "@/store/club":{useEquipped:()=>({color:"#fff"})}
 };
 const exports={};
 new Function("exports","require",compiled)(exports,id=>mocks[id]??{});
 const tree=exports.HomeHeader({name:"Very long display name here",compact:true,guest,rank:"Royal Legend",level:10,xp:16400,coins:12345678,
  currentLevelXp:5060,nextLevelXp:2660,world:guest?undefined:{world:502,career:1580},socialBadge:125,notificationBadge:3,
  onProfile:()=>taps.push("profile"),onSocial:()=>taps.push("friends"),onNotifications:()=>taps.push("alerts"),onSettings:()=>taps.push("settings"),onSaveProgress:()=>taps.push("save")});
 function nodes(node){
  if(Array.isArray(node))return node.flatMap(nodes);
  if(!node?.props)return [];
  if(typeof node.type==="function")return nodes(node.type(node.props));
  return [node,...nodes(node.props.children)];
 }
 const all=nodes(tree);
 for(const n of all.filter(n=>n.type==="Pressable"))n.props.onPress();
 return {all,taps};
}
test("profile bar keeps wallet and alerts accessible at every width",()=>{
 for(const width of [340,480,590,720,950]){
  const {all,taps}=render(width);
  assert.ok(taps.includes("profile")&&taps.includes("/wallet")&&taps.includes("alerts")&&taps.includes("settings"));
  assert.equal(taps.includes("friends"),width>=445);
  assert.equal(taps.includes("/rankings"),width>=550);
  assert.equal(all.some(n=>n.props.children==="99+"),width>=445);
  assert.equal(all.find(n=>n.props.accessibilityRole==="progressbar").props.accessibilityValue.now,60);
 }
});
test("guest account shows save progress in compact mode without fabricated XP",()=>{
 const {all,taps}=render(560,true);
 assert.ok(taps.includes("save"));
 assert.ok(!taps.includes("/rankings"));
 assert.ok(!all.some(n=>n.props.accessibilityRole==="progressbar"));
});
