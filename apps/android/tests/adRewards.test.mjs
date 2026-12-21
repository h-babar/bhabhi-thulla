import {test} from "node:test";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

const assert=require("node:assert/strict"),ts=require("typescript");
const src=ts.transpile(read("src/components/RewardVideo.tsx"),{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022});
let age=false,player="me",result="closed",shows=0,checks=0,award=0,viewed=0;
const stub={NativeModules:{RoyalAds:{open:async()=>{viewed++;return result}}},useContext:()=>age,useRef:current=>({current}),useState:x=>[x,()=>{}],useEffect:fn=>fn(),useNativeAuthStore:()=>player,startAd:async()=>({unit:"2264173316",amount:50,token:"test"}),checkAd:async()=>{checks++;return {paid:50}},syncClub:async()=>{}}
stub.useNativeAuthStore.getState=()=>({profile:{id:player}})
const out={};new Function("exports","require","__DEV__",src)(out,n=>n==="react/jsx-runtime"?require(n):stub,false)
const render=()=>out.RewardVideo({show:a=>{shows++;award=a.amount}})
const button=()=>render().props.children[0].props.children[2].props.onPress

test("Only eligible completed ads with a confirmed server payment display coins",async()=>{
  age=true;
  assert.equal(render(),null);
  age=false;
  player=null;
  assert.equal(render(),null);
  player="me";
  for(result of ["closed","unavailable","consent","consent_network","consent_timeout","consent_configuration","consent_internal"]){
    await button()();
    assert.equal(checks,0);
    assert.equal(shows,0);
  }
  result="earned";
  const click=button();
  await Promise.all([click(),click()]);
  assert.equal(viewed,8);
  assert.equal(checks,1);
  assert.equal(shows,1);
  assert.equal(award,50);
  stub.checkAd=async()=>{throw Error("offline")};
  await button()();
  assert.equal(shows,1);
});
