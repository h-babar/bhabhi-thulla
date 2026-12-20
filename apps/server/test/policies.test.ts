import assert from "node:assert/strict";
import {test} from "node:test";
import express from "express";
import {policyPages} from "../src/policies.js";
import {createProfileRouter} from "../src/profileRoutes.js";
import {GameDatabase} from "../src/db.js";

test("public deletion instructions and policies are readable without authentication, changes require it",async()=>{
 const db=new GameDatabase(":memory:");
 const app=express();
 policyPages(app);app.use("/api",createProfileRouter(db));
 const server=app.listen(0,"127.0.0.1");
 try{
  await new Promise(resolve=>server.once("listening",()=>resolve(true)));
  const addr=server.address();
  if(!addr||typeof addr==="string")throw Error("No port");
  const origin="http://127.0.0.1:"+addr.port;
  for(const path of ["privacy","terms","community","delete-account"]){
   const response=await fetch(origin+"/"+path);
   assert.equal(response.status,200);
   assert.match(await response.text(),/mailto:engr.hamza080@gmail.com/);
  }
  for(const path of ["account/delete","account/integrity","admin"]){
   const result=await fetch(origin+"/api/"+path,{method:"POST"});
   assert.equal(result.status,401);
  }
 }finally{server.close();db.close()}
});
