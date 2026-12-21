import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {generateKeyPairSync,sign} from "node:crypto";
import {AdRewards,verifyReward,amount,unit} from "../src/adRewards.js";

test("Signed reward binds the ad unit, amount and ticket",async()=>{
 const pair=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
 const keys=async()=>[{keyId:123,pem:String(pair.publicKey.export({type:"spki",format:"pem"}))}];
 const data="ad_unit="+unit+"&custom_data=abc&reward_amount="+amount+"&transaction_id=xyz";
 const signed=(raw:string)=>raw+"&signature="+sign("sha256",Buffer.from(raw),pair.privateKey).toString("base64url")+"&key_id=123";
 const valid=signed(data);
 const encoded=valid.replace(/signature=([^&]+)/,(_,v:string)=>"signature="+encodeURIComponent(v.padEnd(Math.ceil(v.length/4)*4,"=")));
 assert.deepEqual(await verifyReward(encoded,keys),{token:"abc",tx:"xyz"});
 assert.deepEqual(await verifyReward(valid,keys),{token:"abc",tx:"xyz"});
 for(const invalid of [valid.replace("abc","def"),signed(data.replace(unit,"123")),signed(data.replace("amount="+amount,"amount=99")),valid+"&x=1",""])
   assert.equal(await verifyReward(invalid,keys),undefined);
});
test("Payout applies once, belongs to ticket owner, and cannot be reused",()=>{
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE season_claim(player TEXT,id TEXT,amount INTEGER,PRIMARY KEY(player,id));CREATE TABLE users(id TEXT,coins INTEGER);INSERT INTO users VALUES('a',0);CREATE TABLE coin_log(owner TEXT,kind TEXT,at INTEGER,delta INTEGER);");
 const ads=new AdRewards(db),a=ads.issue("a"),b=ads.issue("a");
 assert.equal(ads.credit(a.token,"one"),true);
 assert.equal(ads.credit(a.token,"one"),true);
 assert.equal(ads.credit(a.token,"two"),false);
 assert.equal(ads.credit(b.token,"one"),false);
 assert.equal(ads.credit(b.token,"two",Date.now()+90000000),false);
 assert.equal(ads.status("a",a.token).paid,amount);
 assert.equal(ads.status("b",a.token).paid,0);
 assert.equal(db.prepare("SELECT coins FROM users").get()?.coins,amount);
 db.close();
});

import express from "express";
import {createProfileRouter} from "../src/profileRoutes.js";
import {GameDatabase} from "../src/db.js";
test("AdMob setup probes succeed without credit and a real ticket still requires a signature",async()=>{
 const db=new GameDatabase(":memory:");
 const app=express();
 app.use("/api",createProfileRouter(db));
 const server=app.listen(0,"127.0.0.1");
 try{
   await new Promise(resolve=>server.once("listening",()=>resolve(true)));
   const addr=server.address();
   if(!addr||typeof addr==="string")throw Error("No port");
   const url="http://127.0.0.1:"+addr.port+"/api/ads/reward";
   const player=db.getOrCreateGoogleProfile({providerUserId:"ssv",email:"ssv@example.org",displayName:"Player"});
   const ticket=db.ads.issue(player.id);
   for(const suffix of ["","?ad_unit=123&reward_amount=1&transaction_id=test","?custom_data=test&signature=sample&key_id=123"]){
     const response=await fetch(url+suffix);
     assert.equal(response.status,200);
     assert.equal(await response.text(),"OK");
   }
   const forged=await fetch(url+"?custom_data="+ticket.token+"&transaction_id=bad&ad_unit="+unit+"&reward_amount="+amount);
   assert.equal(forged.status,400);
   assert.equal(db.ads.status(player.id,ticket.token).paid,0);
   assert.equal(db.getPlayerProfile(player.id)?.coins,player.coins);
 }finally{server.close();db.close()}
});

test("Five verified videos per UTC day, one spin, cooldown across concurrent tickets",()=>{
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE season_claim(player TEXT,id TEXT,amount INTEGER,PRIMARY KEY(player,id));CREATE TABLE users(id TEXT,coins INTEGER);INSERT INTO users VALUES('a',0);CREATE TABLE coin_log(owner TEXT,kind TEXT,at INTEGER,delta INTEGER);");
 const ads=new AdRewards(db),day=20000*86400000;
 for(let i=0;i<5;i++){
  const now=day+i*300000;
  const a=ads.issue("a",now),b=ads.issue("a",now);
  assert.equal(ads.credit(a.token,"tx"+i,now),true);
  assert.equal(ads.credit(b.token,"other"+i,now+1),false);
  assert.equal(ads.issue("a",now+299999).token,"");
 }
 assert.equal(ads.issue("a",day+1800000).remaining,0);
 assert.equal(ads.issue("a",day+86400000).remaining,5);
 assert.equal(db.prepare("SELECT coins FROM users").get()?.coins,250);
 assert.deepEqual(db.prepare("SELECT id FROM season_claim").all().map(x=>x.id),["video-20000"]);
 db.close();
});
