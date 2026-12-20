import {test} from "node:test";
import assert from "node:assert/strict";
import type {DatabaseSync} from "node:sqlite";
import {GameDatabase} from "../src/db.js";
const DAY=86400000,now=Date.UTC(2026,11,19,12);
function setup(){
 const db=new GameDatabase(":memory:");
 const id=db.getOrCreateGoogleProfile({providerUserId:"pass",displayName:"Antares",email:"pass@example.org"}).id;
 const raw=(db as unknown as {db:DatabaseSync}).db;
 function finish(n:number,win:number,left=0){
  raw.prepare("INSERT INTO ranked_games VALUES(?,?,?,?,?)").run("m"+n,id,now+n,0,win);
  raw.prepare("INSERT INTO finishes VALUES(?,?,?,?,?,?,?,?)").run("m"+n,id,1-win,left,0,0,0,0);
 }
 return {db,id,raw,finish};
}
test("30 daily stamps, no payment on retries or stale screens, independent mystery box",()=>{
 const {db,id}=setup();
 try{
 for(let i=0;i<30;i++){
   const at=now+i*DAY;
   const p=db.pass(id,undefined,at);
   assert.equal(p.calendar.position,i+1);
   const q=db.pass(id,p.calendar.id,at);
   assert.equal(q.coins-p.coins,p.calendar.days[i]);
   assert.ok(q.calendar.claimed);
   assert.throws(()=>db.pass(id,p.calendar.id,at));
   assert.throws(()=>db.pass(id,p.calendar.id,at+DAY));
 }
 const p=db.pass(id,undefined,now+31*DAY);
 assert.equal(p.calendar.position,1);assert.equal(p.calendar.cycle,1);
 const reward=db.pass(id,p.box.id,now+31*DAY);
 assert.ok(reward.awarded>=15&&reward.awarded<=100);
 assert.ok(reward.box.title);
 db.pass(id,"title:"+reward.box.title,now+31*DAY);
 assert.equal(db.title(id),reward.box.title);
 assert.equal(db.pass(id,undefined,now+32*DAY).title,reward.box.title);
 assert.throws(()=>db.pass(id,p.box.id,now+31*DAY));
 assert.equal(db.care.summary().discrepancies.length,0);
 }finally{db.close()}
});
test("streaks, weekend points, title locks, monthly reset and no client-defined payouts",()=>{
 const {db,id,finish}=setup();
 try{
 assert.throws(()=>db.pass(id,"title:Unstoppable",now));
 for(let i=0;i<20;i++)finish(i,1);
 const p=db.pass(id,undefined,now+100);
 assert.equal(p.current,20);assert.equal(p.best,20);assert.equal(p.points,1200);
 assert.equal(db.pass(id,p.weekend.id,now+100).awarded,100);
 assert.throws(()=>db.pass(id,p.weekend.id,now+100));
 assert.throws(()=>db.pass(id,"pass:999999",now+100));
 assert.equal(db.pass(id,p.milestones[3]!.id,now+100).awarded,200);
 assert.equal(db.pass(id,p.tiers[0]!.id,now+100).awarded,25);
 assert.throws(()=>db.pass(id,p.tiers.at(-1)!.id,now+100));
 db.pass(id,"title:Unstoppable",now+100);assert.equal(db.title(id),"Unstoppable");
 finish(21,0);
 const next=db.pass(id,undefined,Date.UTC(2027,0,1));
 assert.equal(next.points,0);assert.equal(next.best,20);assert.equal(next.current,0);
 assert.throws(()=>db.pass(id,p.tiers[1]!.id,Date.UTC(2027,0,1)));
 }finally{db.close()}
});
test("comeback gift excludes exits, requires low balance, pays once a week",()=>{
 const {db,id,raw,finish}=setup();
 try{
 raw.prepare("UPDATE users SET coins=10 WHERE id=?").run(id);
 finish(0,0,1);finish(1,0);finish(2,0);
 const p=db.pass(id,undefined,now+100);
 assert.throws(()=>db.pass(id,p.comeback.id,now+100));
 finish(3,0);
 assert.equal(db.pass(id,p.comeback.id,now+100).coins,85);
 assert.throws(()=>db.pass(id,p.comeback.id,now+100));
 }finally{db.close()}
});

test("tier 10 title survives season rollover, rewards are bound to one account",()=>{
 const {db,id,finish}=setup();
 try{
  for(let i=0;i<27;i++)finish(i,1);
  const final=db.pass(id,undefined,now+200).tiers.at(-1)!;
  const other=db.getOrCreateGoogleProfile({providerUserId:"other",displayName:"Sirius",email:"other@example.org"});
  assert.throws(()=>db.pass(other.id,final.id,now+200));
  assert.throws(()=>db.pass(id,"title:Crown Keeper",now+200));
  assert.equal(db.pass(id,final.id,now+200).awarded,300);
  const p=db.pass(id,"title:Crown Keeper",now+35*DAY);
  assert.equal(p.title,"Crown Keeper");
  assert.equal(p.points,0);
  assert.equal(db.stakes.wallet(other.id).coins,250);
  assert.ok(db.care.erase("pass"));
  assert.equal(db.title(id),undefined);
 }finally{db.close()}
});
