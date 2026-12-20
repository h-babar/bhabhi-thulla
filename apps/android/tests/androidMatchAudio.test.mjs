import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
function compile(file,imports={}){
 const source=readFileSync(new URL("../src/"+file,import.meta.url),"utf8");
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};
 new Function("exports","require","setTimeout",js)(exports,name=>imports[name]??name,()=>0);
 return exports;
}
function table(roomCode,fail=""){
 let cursor=0;
 const refs=[],players=new Map(),sounds=[];
 const {MatchSoundEffects}=compile("components/game/MatchSoundEffects.tsx",{
  react:{useRef(value){return refs[cursor++]??={current:value}},useEffect(fn){fn()}},
  "expo-audio":{useAudioPlayer(asset){
   if(!players.has(asset))players.set(asset,{
    get playbackRate(){return 1},
    set volume(v){if(fail==="volume")throw Error("released")},
    pause(){if(fail==="pause")throw Error("released")},
    seekTo(){if(fail==="seek")return Promise.reject(Error("released"));return Promise.resolve()},
    play(){if(fail==="play")throw Error("released");sounds.push(asset)}
   });
   return players.get(asset);
  }},
  "@/game/tableMotion":{dealTiming:()=>({prepare:0})},
  "@/game/cardPlaySound":compile("game/cardPlaySound.ts")
 });
 const render=(n,enabled=true,snapshot)=>{
  cursor=0;
  MatchSoundEffects({state:snapshot??{roomCode,status:"playing",history:[],escapeOrder:[],trick:Array(n).fill({})},preferences:{soundEnabled:enabled,gameplaySoundsEnabled:true,gameplaySoundsVolume:1,masterVolume:1}});
 };
 return {render,sounds};
}
for(const room of ["OFFLINE","ONLINE"])test(room+" first card with Android getter-only playbackRate",()=>{
 const {render,sounds}=table(room);
 render(0);render(1);render(1);render(2);render(3,false);
 assert.equal(sounds.length,2);
 assert.ok(sounds.every(s=>s.endsWith("card-play.wav")));
});
for(const method of ["play","seek","pause","volume"])test("audio "+method+" failure does not stop match",async()=>{
 const {render}=table("OFFLINE",method);
 render(0);render(1);render(2);
 await new Promise(r=>setImmediate(r));
});

import {applyMove,createGameState,createPlayer,startRound,toPublicGameState,chooseBotMove} from "@getaway-cards/shared";
for(const mode of ["bots","online_quick_match"])test(mode+" deals and first play at 2–6 seats",()=>{
 for(let seats=2;seats<=6;seats++){
  const make=i=>createPlayer({id:"p"+i,username:"Player"+i,avatar:"Aero",isBot:mode==="bots"&&i>0,ready:true});
  const state=createGameState("TABLE",make(0),{maxPlayers:seats,targetScore:1});
  state.roomMode=mode;
  for(let i=1;i<seats;i++)state.players.push(make(i));
  for(const p of state.players)p.ready=true;
  const game=startRound(state);
  const id=game.activePlayerId;
  const {render,sounds}=table(mode);
  render(0,true,toPublicGameState(game,"p0"));
  const move=chooseBotMove(game,id,"normal");
  const next=applyMove(game,id,move,game.turnStartedAt+100);
  const view=toPublicGameState(next,"p0");
  render(0,true,view);
  render(0,true,view);
  assert.equal(sounds.length,1);
 }
});
