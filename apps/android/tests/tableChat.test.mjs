import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import ts from "typescript";

function component(file,extra={}) {
  const source=readFileSync(new URL("../src/components/game/"+file+".tsx",import.meta.url),"utf8");
  const {outputText}=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
  const jsx=(type,props)=>({type,props});
  let cursor=0;
  const values=[];
  const deps={
    "react/jsx-runtime":{jsx,jsxs:jsx},
    react:{useMemo:f=>f(),useState:initial=>{
      const key=cursor++;
      return [values[key]??initial,value=>{values[key]=typeof value==="function"?value(values[key]??initial):value;}];
    }},
    "react-native":{StyleSheet:{create:v=>v},Platform:{OS:"android"},FlatList:"List",TextInput:"Input",useWindowDimensions:()=>({width:680,height:360})},
    "react-native-safe-area-context":{useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})},
    "./SceneControls":{useSceneControls:()=>null},...extra
  };
  const exports={};
  vm.runInNewContext(outputText,{exports,require:name=>deps[name]??{}});
  return {exports,render:props=>{
    cursor=0;
    const nodes=[];
    function visit(node){
      if(Array.isArray(node)) node.forEach(visit);
      if(!node?.props)return;
      nodes.push(node);
      visit(node.props.children);
    }
    visit(exports[file](props));
    return nodes;
  }};
}
const choices=component("ReactionTray").exports;
test("emoji and quick replies are unique and fit the server's 16-unit reaction limit",()=>{
  const all=[...choices.WORDS,...choices.EMOJIS];
  assert.equal(new Set(all).size,all.length);
  assert.ok(all.length>=18 && all.every(v=>v.length<=16 && v.trim()));
});
test("table chat orders both snapshot formats and preserves text on failed delivery",async()=>{
  const {render}=component("TableChat",{"./ReactionTray":choices});
  const messages=[{at:1,id:"early"},{at:3,id:"late"},{at:2,id:"middle"}];
  let sent;
  const props={open:true,messages,send:async text=>{sent=text;return false;}};
  const input=()=>render(props).find(n=>n.type==="Input").props;
  const list=render(props).find(n=>n.type==="List").props;
  assert.ok(list.inverted);
  assert.equal(list.data.map(m=>m.id).join(","),"late,middle,early");
  assert.equal(messages[0].id,"early");
  input().onChangeText(" Good game! ");
  await input().onSubmitEditing();
  assert.equal(sent,"Good game!");
  assert.equal(input().value," Good game! ");
  props.send=async()=>true;
  await input().onSubmitEditing();
  assert.equal(input().value,"");
});
