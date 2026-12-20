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
 assert.deepEqual(await verifyReward(valid,keys),{token:"abc",tx:"xyz"});
 for(const invalid of [valid.replace("abc","def"),signed(data.replace(unit,"123")),signed(data.replace("amount="+amount,"amount=99")),valid+"&x=1",""])
   assert.equal(await verifyReward(invalid,keys),undefined);
});
test("Payout applies once, belongs to ticket owner, and cannot be reused",()=>{
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE users(id TEXT,coins INTEGER);INSERT INTO users VALUES('a',0);CREATE TABLE coin_log(owner TEXT,kind TEXT,at INTEGER,delta INTEGER);");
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
