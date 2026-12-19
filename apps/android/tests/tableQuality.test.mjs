import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import ts from "typescript";
import {readFileSync} from "node:fs";

test("adaptive effects require sustained frame pressure and recover after stable samples",()=>{
  let clean,frame,timeout,listener,limited=false;
  const exports={};
  const code=ts.transpileModule(readFileSync(new URL("../src/hooks/useTableQuality.ts", import.meta.url),"utf8"),
    { compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022} }).outputText;
  const imports={
    react:{useState:()=>[limited,value=>limited=value],useEffect:fn=>{clean=fn();}},
    "react-native":{AppState:{currentState:"active",addEventListener(_,fn){listener=fn;return {remove(){listener=undefined;}};}}}
  };
  vm.runInNewContext(code,{exports,require:key=>imports[key],setTimeout:fn=>{timeout=fn;return 1;},clearTimeout:()=>timeout=undefined,
    requestAnimationFrame:fn=>{frame=fn;return 1;},cancelAnimationFrame:()=>frame=undefined});
  const sample=step=>{
    const begin=timeout;timeout=undefined;begin();
    for(let t=100;frame && t<2000;t+=step){const tick=frame;frame=undefined;tick(t);}
  };
  exports.useTableQuality("high",true);
  sample(55);assert.equal(limited,false);
  sample(55);assert.equal(limited,true);
  listener("background");assert.equal(timeout,undefined);
  listener("active");
  sample(16);sample(16);assert.equal(limited,true);
  sample(16);assert.equal(limited,false);
  sample(33);sample(33);assert.equal(limited,true);
  clean();assert.equal(timeout,undefined);assert.equal(listener,undefined);
  exports.useTableQuality("low",true);assert.equal(timeout,undefined);
  exports.useTableQuality("high",false);assert.equal(timeout,undefined);
});
