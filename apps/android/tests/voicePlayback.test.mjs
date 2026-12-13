import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { readFileSync } from "node:fs";

test("mute other players covers late tracks, preserves individual mutes and never changes the microphone",async()=>{
  const source=readFileSync(new URL("../src/hooks/useNativeVoice.ts", import.meta.url),"utf8");
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const peers=[], refs=[], exports={};
  let index=0, options={muteOthers:false};
  const microphone={enabled:true};
  const stream={getTracks:()=>[microphone],getAudioTracks:()=>[microphone]};
  class Peer {
    events={};
    constructor(){peers.push(this);}
    addTrack(){}
    addEventListener(name,callback){this.events[name]=callback;}
    receive(){const track={enabled:true};this.events.track({track});return track;}
  }
  const socket={on(){},emit(event,data,ack){
    if(event==="voice:join")ack({ok:true,participants:["a","b","c"].map(playerId=>({playerId}))});
  }};
  const useVoiceOptions=Object.assign(()=>options,{getState:()=>options,setState:f=>{options={...options,...f(options)};}});
  const imports={
    react:{useCallback:f=>f,useState:v=>[v,()=>{}],useEffect:f=>f(),useRef:v=>refs[index++]??={current:v}},
    "@/store/voiceOptions":{useVoiceOptions},
    "@/store/gameStore":{getNativeSocket:()=>socket},
    "react-native-webrtc":{RTCPeerConnection:Peer,mediaDevices:{getUserMedia:async()=>stream}}
  };
  vm.runInNewContext(code,{exports,require:name=>imports[name]});
  function render(){index=0;return exports.useNativeVoice("ABC123","a",true);}
  const voice=render();
  await voice.start();
  const b=peers[0].receive();
  voice.muteParticipant("b");
  assert.equal(b.enabled,false);
  voice.muteAll();
  render();
  const c=peers[1].receive();
  assert.equal(c.enabled,false);
  voice.muteAll();
  render();
  assert.equal(c.enabled,true);
  assert.equal(b.enabled,false);
  voice.muteParticipant("b");
  assert.equal(b.enabled,true);
  assert.equal(microphone.enabled,true);
});
