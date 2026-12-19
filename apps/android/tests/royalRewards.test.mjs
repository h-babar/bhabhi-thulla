import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";
import {claimDailyReward} from "../../../packages/shared/src/rewards.ts";
import {wheelAwards} from "../../../packages/shared/src/royal.ts";

test("daily streak pays once per UTC date, rolls over and resets after missing a day",()=>{
 let record={streak:0,totalClaims:0};
 const day=86400000,base=Date.UTC(2026,11,27);
 for(const [i,amount] of [50,75,100,150,200,300,750,50,75].entries()){
  const now=base+i*day;
  const result=claimDailyReward(record,now);
  assert.equal(result.awardedCoins,amount);
  record=result.record;
  assert.equal(claimDailyReward(record,now+day-1).awardedCoins,0);
 }
 assert.equal(claimDailyReward(record,base+11*day).record.streak,1);
});

test("every confirmed prize ends centered under the fixed pointer, including older server values",()=>{
 const source=readFileSync(new URL("../src/components/ui/RoyalReward.tsx",import.meta.url),"utf8");
 const compiled=ts.transpileModule(source,{fileName:"reward.tsx",compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const module={};
 let angle;
 class Value{interpolate({outputRange:r}){if(String(r[1]).endsWith("deg"))angle=parseFloat(r[1]);return 0}}
 const mocks={
 "react/jsx-runtime":jsx,react:{useEffect(){},useState:v=>[v,()=>{}],useRef:current=>({current})},
 "react-native":{Animated:{Value},StyleSheet:{create:s=>s},useWindowDimensions:()=>({width:750,height:360})},
 "react-native-reanimated":{useReducedMotion:()=>false},"expo-audio":{useAudioPlayer:()=>({})},
 "@/store/authStore":{useNativeAuthStore:()=>undefined}
 };
 new Function("require","exports",compiled)(name=>mocks[name]??{},module);
 for(const wheel of [wheelAwards,[5,10,15,20,25,50]])for(const [i,amount] of wheel.entries()){
  angle=undefined;
  module.RoyalReward({award:{label:"Daily spin",amount,source:"spin",wheel},close(){}});
  assert.equal((angle+i*360/wheel.length)%360,0);
 }
});
