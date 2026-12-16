import {backup,DatabaseSync} from "node:sqlite";
import {getStorage} from "firebase-admin/storage";
import {initializeFirebaseAdmin} from "./auth.js";
import {mkdir,rename,rm} from "node:fs/promises";
import {dirname} from "node:path";
import {existsSync} from "node:fs";

// Optional single-writer snapshots. Cloud object generation guards against stale writers.
export async function cloudSnapshots(path:string){
 const bucket=process.env.PRIVATE_SAVE_BUCKET;
 if(!bucket)return;
 if(!initializeFirebaseAdmin())throw Error("Save bucket requires Firebase credentials");
 const file=getStorage().bucket(bucket).file("private/game-v1.sqlite");
 const [exists]=await file.exists();
 let generation=0;
 if(exists){
   const [meta]=await file.getMetadata();
   generation=Number(meta.generation);
   if(!Number.isSafeInteger(generation))throw Error("Invalid snapshot generation");
   if(!existsSync(path)){
     await mkdir(dirname(path),{recursive:true});
     const tmp=path+".restore";
     await file.download({destination:tmp});
     const check=new DatabaseSync(tmp,{readOnly:true});
     try{
       if(check.prepare("PRAGMA quick_check").get()?.quick_check!=="ok")throw Error("Invalid snapshot");
       check.prepare("SELECT id FROM users LIMIT 1").get();
     }finally{check.close();}
     await rename(tmp,path);
   }else throw Error("Local and remote databases both exist. Resolve the source before starting.");
 }
 let writing:Promise<void>|undefined;
 let last=-1;
 async function save(){
   const db=new DatabaseSync(path,{readOnly:true});
   const tmp=path+".snapshot";
   try{
     await backup(db,tmp);
     const [uploaded]=await file.bucket.upload(tmp,{destination:file.name,resumable:false,preconditionOpts:{ifGenerationMatch:generation},metadata:{cacheControl:"private, no-store"}});
     generation=Number(uploaded.metadata.generation);
     if(!Number.isSafeInteger(generation))throw Error("Invalid generation after save");
   }finally{db.close();await rm(tmp,{force:true});}
 }
 return async(changes:number)=>{
   if(writing)await writing;
   if(last===changes)return;
   writing=save().then(()=>{last=changes;}).finally(()=>{writing=undefined;});
   await writing;
 };
}
