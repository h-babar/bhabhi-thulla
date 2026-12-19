import {test} from "node:test";
import assert from "node:assert/strict";
import type {DatabaseSync} from "node:sqlite";
import {createGameState,createPlayer} from "@getaway-cards/shared";
import {GameDatabase} from "../src/db.js";
import {NeonStore,type Storage,connectNeon} from "../src/neonStore.js";

class Memory implements Storage{
 revision=0;token="";loseReply=false;
 rows=new Map<string,Parameters<Storage["commit"]>[2][number]>();
 async load(){return {revision:this.revision,rows:[...this.rows.values()]}}
 async commit(expected:number,id:string,batch:Parameters<Storage["commit"]>[2]){
   if(this.token===id)return this.revision;
   if(expected!==this.revision)throw Error("stale");
   for(const row of batch){
     const key=row.kind+row.pos;
     if(row.body)this.rows.set(key,JSON.parse(JSON.stringify(row)));
     else this.rows.delete(key);
   }
   this.token=id;this.revision++;
   if(this.loseReply){this.loseReply=false;throw Error("network timeout")}
   return this.revision;
 }
}
async function boot(storage:Memory){
 const store=new NeonStore(storage);
 const db=new GameDatabase(":memory:",await store.prepare());
 await store.barrier();
 const raw=(db as unknown as {db:DatabaseSync}).db;
 return {store,db,raw};
}
test("cloud restores profiles, rankings, support and refunds interrupted stakes exactly once",async()=>{
 const storage=new Memory();
 let {db,store,raw}=await boot(storage);
 const u=db.getOrCreateGoogleProfile({providerUserId:"restart-player",email:"restart@example.com",displayName:"Silver"});
 const p=createPlayer({id:"seat",profileId:u.id,accountType:"registered",username:"Silver",avatar:"Aero"});
 const t=createGameState("REBOOT",p);
 t.players.push(createPlayer({id:"other",username:"Rose",avatar:"Aero"}));
 db.stakes.reserve(t,[{seat:"seat",amount:200}]);
 assert.equal(db.stakes.wallet(u.id).coins,50);
 raw.prepare("INSERT INTO ranked_games VALUES(?,?,?,?,?)").run("game",u.id,Date.now(),12,1);
 db.operations.submit(u.id,"Problem","Sample request");
 for(let i=0;i<2;i++){
   await store.stop();db.close();
   ({db,store,raw}=await boot(storage));
   assert.equal(db.findProfileByProviderUserId("restart-player")!.id,u.id);
   assert.equal(db.stakes.wallet(u.id).coins,250);
   assert.equal(db.stakes.wallet(u.id).transactions.filter(x=>x.kind==="Refund").length,1);
   assert.equal(db.operations.history(u.id).length,1);
   assert.equal(raw.prepare("SELECT delta FROM ranked_games").get()?.delta,12);
 }
 db.close();
});
test("replace, rollback, lost reply and stale writer",async()=>{
 const m=new Memory(),a=await boot(m),b=await boot(m);
 a.raw.exec("BEGIN;INSERT INTO nation VALUES('a',1);ROLLBACK;");
 await a.store.barrier();assert.equal(m.revision,0);
 a.raw.exec("INSERT INTO nation VALUES('a',1)");
 m.loseReply=true;
 await assert.rejects(a.store.barrier());assert.ok(a.store.unavailable);
 a.raw.exec("INSERT OR REPLACE INTO nation VALUES('a',2)");
 await a.store.barrier();assert.equal(m.revision,2);
 b.raw.exec("INSERT INTO nation VALUES('a',9)");
 await assert.rejects(b.store.barrier());
 const c=await boot(m);
 assert.deepEqual(Object.values(c.raw.prepare("SELECT * FROM nation").get()!),["a",2]);
 c.raw.exec("DELETE FROM nation");
 await c.store.barrier();
 assert.equal(m.rows.size,0);
 for(const app of [a,b,c])app.db.close();
});
test("refuse untrusted hosts and owner credentials",()=>{
 assert.throws(()=>connectNeon("postgres://thulla_server@localhost/db"));
 assert.throws(()=>connectNeon("postgres://neondb_owner@host.neon.tech/db"));
});

test("recent tables retain stakes, but stale rooms expire with a refund",async()=>{
 const storage=new Memory();
 let {db,store}=await boot(storage);
 const u=db.getOrCreateGoogleProfile({providerUserId:"match-player",email:"friend@example.com",displayName:"Silver"});
 const player=createPlayer({id:"seat",profileId:u.id,accountType:"registered",username:"Silver",avatar:"Aero"});
 const table=createGameState("CLOUD1",player);
 table.players.push(createPlayer({id:"other",username:"Rose",avatar:"Aero"}));
 db.stakes.reserve(table,[{seat:"seat",amount:200}]);
 table.activePlayerId=player.id;table.status="playing";
 db.recordSnapshot(table,"public");
 await store.stop();db.close();
 ({db,store}=await boot(storage));
 assert.equal(db.recovered[0]?.state.matchId,table.matchId);
 assert.equal(db.recovered[0]?.visibility,"public");
 assert.equal(db.stakes.wallet(u.id).coins,50);
 table.updatedAt=Date.now()-660000;
 db.recordSnapshot(table);
 await store.stop();db.close();
 ({db,store}=await boot(storage));
 assert.equal(db.recovered.length,0);
 assert.equal(db.stakes.wallet(u.id).coins,250);
 await store.stop();db.close();
});
