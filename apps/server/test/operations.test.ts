import {test} from "node:test";
import assert from "node:assert/strict";
import {GameDatabase} from "../src/db.js";
import {adminAllowed} from "../src/operations.js";
import type {DatabaseSync} from "node:sqlite";

test("admin requires verified designated Google identity",()=>{
 const user={email:"engr.hamza080@gmail.com",email_verified:true,firebase:{sign_in_provider:"google.com"}};
 assert.ok(adminAllowed(user));
 assert.ok(!adminAllowed({...user,email_verified:false}));
 assert.ok(!adminAllowed({...user,email:"stranger@example.com"}));
 assert.ok(!adminAllowed({...user,firebase:{sign_in_provider:"password"}}));
});
test("support history is isolated, bounded and resolvable",()=>{
 const app=new GameDatabase(":memory:");
 try{
 const ops=app.operations;
 assert.ok(ops.submit("a","Problem","short"));
 assert.equal(ops.submit("a","Problem","A visual glitch"),undefined);
 assert.ok(ops.submit("a","Problem","A visual glitch"));
 assert.deepEqual(ops.history("b"),[]);
 assert.ok(ops.resolve(Number(ops.history("a")[0]!.id)));
 assert.equal(ops.history("a")[0]!.status,"Resolved");
 for(let i=0;i<4;i++)assert.equal(ops.submit("a","Feedback","More decks "+i),undefined);
 assert.ok(ops.submit("a","Feedback","More variety"));
 }finally{app.close()}
});
test("review signals require sustained evidence and expire without penalties",()=>{
 const app=new GameDatabase(":memory:");
 try{
 const db=(app as unknown as {db:DatabaseSync}).db;
 const ids=["Alpha","Bravo"].map(name=>app.getOrCreateGoogleProfile({providerUserId:name,email:name+"@example.com",displayName:name}).id);
 const now=Date.now();
 for(let i=0;i<6;i++){
  ids.forEach((id,n)=>{
    db.prepare("INSERT INTO ranked_games VALUES(?,?,?,?,?)").run("game"+i,id,now,0,1-n);
    db.prepare("INSERT INTO finishes VALUES(?,?,?,?,?,?,?,?)").run("game"+i,id,n,n,0,0,0,0);
  });
  if(i===4)assert.equal(app.operations.dashboard(now).flags.length,0);
 }
 assert.equal(app.operations.dashboard(now).flags.length,2);
 for(let i=0;i<12;i++)db.prepare("INSERT INTO coin_log VALUES(?,?,?,?,?,?,?)").run(ids[0]!,now,"Reward",100,100,null,null);
 const report=app.operations.dashboard(now);
 assert.equal(report.flags.length,3);
 assert.ok(report.flags.some(r=>r.category==="Possible coin farming"));
 assert.equal(report.credits,1200);
 assert.equal(app.operations.dashboard(now+86400001).flags.length,0);
 }finally{app.close()}
});
