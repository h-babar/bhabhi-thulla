import {spawn} from 'node:child_process';
import {io} from 'socket.io-client';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
const until=async f=>{const t=Date.now();while(!f()){if(Date.now()-t>60000)throw Error('timeout');await sleep(50)}};
for(const size of [50,100,200,500]){
 const server=spawn(process.execPath,['dist/index.js'],{windowsHide:true,env:{...process.env,THULLA_NEON_URL:'',PRIVATE_SAVE_BUCKET:'',RENDER:'false',SEED_DEMO:'false',SQLITE_PATH:join(mkdtempSync(join(tmpdir(),'thulla-test-')),'game.sqlite'),PORT:'0',ONLINE_BOT_FILL_DELAY_MS:'60000',ONLINE_MATCH_COUNTDOWN_MS:'100'}});
 const sockets=[],playing=new Set(),errors=[],times=[];
 try{
  let log='';server.stdout.on('data',d=>{if(log.length<500)log+=d});server.stderr.on('data',()=>{});
  await until(()=>log.includes('localhost:'));
  const url="http://127.0.0.1:"+log.match(/localhost:(\d+)/)[1];
  const start=Date.now();
  for(let i=0;i<size;i++){
   const s=io(url,{transports:['websocket'],forceNew:true,reconnection:false});sockets.push(s);
   s.on('room:state',state=>{if(state.status==='playing')playing.add(i)});
   if(i%25===24)await sleep(60);
  }
  await until(()=>sockets.every(s=>s.connected));
  const connected=Date.now()-start;
  const count=size-size%4;
  for(const [i,s] of sockets.entries()){
    const now=Date.now();
    if(i<count)s.emit("matchmaking:join",{username:"Player "+i,avatar:"Aero",guestId:"test-guest-"+i,sessionId:"test-session-"+i,requestId:"test-request-"+i,protocolVersion:1},r=>{times.push(Date.now()-now);if(!r.ok)errors.push(r.error)});
    if(i%20===19)await sleep(90);
  }
  await until(()=>times.length===count);
  if(!errors.length)await until(()=>playing.size===count);
  await sleep(1000);
  console.log(JSON.stringify({size,connectedMs:connected,playing:playing.size,stillConnected:sockets.filter(s=>s.connected).length,errors:errors.length,firstError:errors[0],p95JoinMs:times.sort((a,b)=>a-b)[Math.floor(.95*times.length)]}));
 }catch(e){console.log(size,e.message,playing.size,errors.length)}finally{server.kill();for(const s of sockets)s.disconnect()}
}
