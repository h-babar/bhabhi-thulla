import {test} from "node:test";
import assert from "node:assert/strict";
import {GameDatabase} from "../src/db.js";
import type {DatabaseSync} from "node:sqlite";
test("delete only the signed-in player's records, reject prior tokens, preserve other wallets",()=>{
 const db=new GameDatabase(":memory:");
 try{
 const make=(name:string)=>db.getOrCreateGoogleProfile({providerUserId:name,email:name+"@example.org",displayName:name});
 const a=make("East"),b=make("West");
 db.operations.submit(a.id,"Problem","Sample message");
 const raw=(db as unknown as {db:DatabaseSync}).db;
 raw.prepare("INSERT INTO rooms VALUES('TABLE','playing',?,?)").run(Date.now(),JSON.stringify({profileId:a.id}));
 assert.equal(db.care.erase("East"),false);
 db.deleteRoomSnapshot("TABLE");
 assert.equal(db.care.erase("East"),true);
 assert.equal(db.findProfileByProviderUserId("East"),undefined);
 assert.ok(db.care.restriction("East",0));
 assert.equal(db.operations.history(a.id).length,0);
 assert.equal(db.stakes.wallet(b.id).coins,250);
 assert.equal(raw.prepare("PRAGMA foreign_key_check").get(),undefined);
 }finally{db.close()}
});
test("review, pause and wallet discrepancy checks",()=>{
 const db=new GameDatabase(":memory:");
 try{
 const a=db.getOrCreateGoogleProfile({providerUserId:"blue",email:"blue@example.org",displayName:"Blue"});
 db.care.setMaintenance(true);assert.ok(db.care.maintenance);
 db.care.setMaintenance(false);assert.ok(!db.care.maintenance);
 assert.ok(db.care.review(a.username,"Warn","Respect players","owner"));
 assert.ok(db.care.notice("blue"));
 assert.ok(db.care.review(a.username,"Suspend 24h","Repeated abuse","owner"));
 assert.ok(db.care.restriction("blue",0));
 assert.ok(db.care.review(a.username,"Restore","Appeal approved","owner"));
 assert.equal(db.care.restriction("blue",0),undefined);
 const raw=(db as unknown as {db:DatabaseSync}).db;
 raw.prepare("UPDATE users SET coins=coins+10 WHERE id=?").run(a.id);
 assert.equal(db.care.summary().discrepancies.length,0);
 raw.prepare("UPDATE coin_log SET balance=0 WHERE owner=?").run(a.id);
 assert.equal(db.care.summary().discrepancies.length,1);
 }finally{db.close()}
});
