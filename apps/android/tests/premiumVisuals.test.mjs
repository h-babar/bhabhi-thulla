import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import * as jsx from "react/jsx-runtime";
import ts from "typescript";
import * as moments from "../src/game/tableMoments.ts";

const animated={View:"AnimatedView",Value:class{interpolate(x){return x}}};
function load(file,extras={}){
 const source=readFileSync(new URL("../src/components/"+file+".tsx",import.meta.url),"utf8");
 const {outputText}=ts.transpileModule(source+(file==="game/TableMoments"?"\nexport {ThullaNotice};":""),{
  fileName:"visual.tsx",compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});
 const mocks={
  "react/jsx-runtime":jsx,react:{memo:v=>v,useEffect(){},useRef:current=>({current}),useCallback:f=>f},
  "react-native":{Animated:animated,View:"View",Text:"Text",StyleSheet:{create:x=>x}},
  "react-native-reanimated":{useReducedMotion:()=>false},
  "@/store/authStore":{useNativeAuthStore:()=>false},
  "@/store/appearanceStore":{useAppearanceStore:()=>"high"},
  "@/components/ui/PlayerAvatar":{PlayerAvatar:"Avatar"},
  "@/game/tableMoments":moments,"@/theme/tokens":{colors:{}},...extras
 };
 const exports={};
 new Function("exports","require",outputText)(exports,id=>mocks[id]??{});
 return exports;
}
function nodes(root){
 if(Array.isArray(root))return root.flatMap(nodes);
 return root?.props?[root,...nodes(root.props.children)]:[];
}
test("Thulla counts escalate while preserving the pickup description",()=>{
 const {ThullaNotice}=load("game/TableMoments");
 for(const [cardCount,name] of [[2,"THULLA!"],[3,"THULLA!"],[4,"BIG THULLA!"],[5,"MEGA THULLA!"],[6,"ROYAL THULLA!"]]){
  const tree=ThullaNotice({variant:1,still:true,compact:true,rich:false,moment:{giverName:"Alex",giverId:"a",receiverId:"b",receiverName:"Vega",cardCount}});
  assert.ok(nodes(tree).some(n=>n.props.children===name));
  assert.ok(tree.props.accessibilityLabel.includes("Vega picked up "+cardCount+" cards"));
 }
});
test("certificate freezes podium at full height with no confetti and no phantom places",()=>{
 const {VictoryPodium}=load("game/VictoryPodium");
 const all=Array.from({length:6},(_,i)=>({id:String(i),username:"Person"+i}));
 for(const count of [1,2,3,5]){
  const players=all.slice(0,count);
  const tree=nodes(VictoryPodium({players,compact:true,sharing:true}));
  assert.equal(tree.filter(n=>n.type==="Avatar").length,Math.min(count,3));
  const pillars=tree.filter(n=>n.type==="AnimatedView");
  assert.equal(pillars.length,Math.min(count,3));
  assert.ok(pillars.every(n=>n.props.style.transform[0].translateY===0));
 }
});
test("home stats stop polling and abort the network request on blur",t=>{
 let focus,signal,removed=false;
 t.mock.timers.enable({apis:["setTimeout","setInterval"]});
 t.mock.method(globalThis,"fetch",(_,opts)=>{signal=opts.signal;return new Promise(()=>{})});
 const {LiveLobby}=load("home/LiveLobby",{
  "expo-router":{useFocusEffect:fn=>{focus=fn},useRouter:()=>({})},
  "react-native":{AppState:{currentState:"active",addEventListener:()=>({remove:()=>{removed=true}})}},
  "react":{useCallback:f=>f,useState:()=>[undefined,()=>{}]},
  "@/config/env":{API_URL:"https://example.invalid"}
 });
 LiveLobby({offline:true});focus();assert.equal(fetch.mock.callCount(),0);
 LiveLobby({offline:false});const cleanup=focus();
 assert.equal(fetch.mock.callCount(),1);
 cleanup();assert.ok(removed&&signal.aborted);
 t.mock.timers.tick(65000);
 assert.equal(fetch.mock.callCount(),1);
});
