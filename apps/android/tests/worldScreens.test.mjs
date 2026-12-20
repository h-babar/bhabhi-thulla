import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";

function screen(path,width,modules={}){
 const compiled=ts.transpileModule(readFileSync(new URL("../"+path,import.meta.url),"utf8"),{
  fileName:path,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}
 }).outputText;
 const exports={};
 const native={StyleSheet:{create:s=>s},useWindowDimensions:()=>({width,height:360})};
 const mocks={"react/jsx-runtime":jsx,"react-native":new Proxy(native,{get:(o,k)=>o[k]??k}),...modules};
 new Function("require","exports",compiled)(id=>mocks[id]??new Proxy({},{get:(_,k)=>k}),exports);
 return exports;
}
function elements(root){
 if(Array.isArray(root))return root.flatMap(elements);
 if(!root?.props)return [];
 return [root,...elements(root.props.children)];
}

for(const width of [360,680,880]){
 test("online seat choices preserve player count at width "+width,()=>{
  const {TableSizePicker}=screen("src/components/TableSizePicker.tsx",width);
  const choices=[];
  const picker=TableSizePicker({choose:n=>choices.push(n),back:()=>choices.push("back")});
  const buttons=elements(picker).filter(e=>e.type==="Pressable");
  assert.equal(buttons.length,3);
  buttons.forEach((button,i)=>{
   assert.equal(elements(button).filter(e=>e.props.name==="account").length,i+4);
   button.props.onPress();
  });
  picker.props.onBack();
  assert.deepEqual(choices,[4,5,6,"back"]);
 });
}

test("standings keep search, scoring guide and the pinned player accessible",async()=>{
 const state=[];
 let focus;
 const me={world:18,career:260,username:"Rani",place:18};
 let cursor;
 const react={useEffect(){},useCallback:f=>f,useRef:()=>({current:null}),useState:v=>{
  const key=cursor++;
  if(!(key in state))state[key]=v;
  return [state[key],value=>{state[key]=value}];
 }};
 const Rankings=screen("app/rankings.tsx",860,{
  react,"expo-router":{useLocalSearchParams:()=>({}),useRouter:()=>({}),useFocusEffect(fn){focus=fn}},
  "@/services/api":{loadWorld:async()=>({entries:[],me,total:0})},
  "@/store/friendsStore":{useFriendsStore:{getState:()=>({authenticate(){}})}},
  "@/store/authStore":{useNativeAuthStore:()=>"token"},
  "@getaway-cards/shared":{flag:()=>"",RANK_TIERS:[{min:500,name:"Silver"}],rankTier:()=>({name:"Bronze",min:0,color:"gold"})}
 }).default;
 const render=()=>{cursor=0;return Rankings()};
 const all=()=>{const root=render();return elements([root,root.props.right])};
 render();focus();await Promise.resolve();
 const pinned=all().find(e=>e.type==="Pressable"&&elements(e).some(c=>c.props.name==="Rani"));
 assert.ok(pinned);
 pinned.props.onPress();
 const profile=all().find(e=>e.type==="Modal"&&e.props.visible);
 assert.ok(profile);profile.props.onRequestClose();
 for(const label of ["Find player","Prizes and scoring"]){
  all().find(e=>e.props.accessibilityLabel===label).props.onPress();
  const modal=all().find(e=>e.type==="Modal"&&e.props.visible);
  assert.ok(modal);
  modal.props.onRequestClose();
  assert.ok(!all().some(e=>e.type==="Modal"&&e.props.visible));
 }
});
