import {randomUUID, verify} from "node:crypto";
import type {DatabaseSync} from "node:sqlite";
import {bookReward} from "./journey.js";

export const unit = "2264173316";
export const amount = 50;
export const adSchema = `CREATE TABLE IF NOT EXISTS ad_ticket(
 token TEXT PRIMARY KEY, player TEXT NOT NULL, created INTEGER NOT NULL,
 tx TEXT UNIQUE, paid INTEGER);
 CREATE INDEX IF NOT EXISTS ad_created ON ad_ticket(created);`;

type Key = {keyId:number; pem:string};
let cache:Promise<Key[]>|undefined, expiry=0;
async function keys(){
  if(!cache || Date.now()>=expiry){
    expiry=Date.now()+3600000;
    cache=fetch("https://www.gstatic.com/admob/reward/verifier-keys.json",{signal:AbortSignal.timeout(6000)})
      .then(async r=>{
        if(!r.ok) throw Error("Verifier unavailable");
        const data=await r.json() as {keys:Key[]};
        if(!data.keys?.length)throw Error("No verifier keys");
        return data.keys;
      }).catch(err=>{cache=undefined;throw err});
  }
  return cache;
}

// Verify the original bytes before decoding any callback fields.
export async function verifyReward(query:string,load=keys) {
  const parts=/^(.+)&signature=([a-zA-Z0-9_-]+(?:=|%3[Dd]){0,2})&key_id=(\d+)$/.exec(query);
  if(!parts || query.length>4096)return;
  const key=(await load()).find(k=>String(k.keyId)===parts[3]);
  if(!key||!verify("sha256",Buffer.from(parts[1]!),key.pem,Buffer.from(decodeURIComponent(parts[2]!),"base64url")))return;
  const args=new URLSearchParams(parts[1]);
  if(args.get("ad_unit")!==unit ||args.get("reward_amount")!==String(amount))return;
  const token=args.get("custom_data"),tx=args.get("transaction_id");
  if(!token||!tx||tx.length>200)return;
  return {token,tx};
}

export class AdRewards {
  constructor(private db:DatabaseSync){db.exec(adSchema)}
  issue(player:string,now=Date.now()){
    this.db.prepare("DELETE FROM ad_ticket WHERE created<?").run(now-7*86400000);
    const token=randomUUID();
    this.db.prepare("INSERT INTO ad_ticket(token,player,created) VALUES(?,?,?)").run(token,player,now);
    return {token,amount,unit};
  }
  status(player:string,token:string){
    const row=this.db.prepare("SELECT paid FROM ad_ticket WHERE token=? AND player=?").get(token,player);
    return {paid:Number(row?.paid??0)};
  }
  credit(token:string,tx:string,now=Date.now()){
    const db=this.db;
    db.exec("BEGIN IMMEDIATE");
    try{
      const ticket=db.prepare("SELECT player,tx,created FROM ad_ticket WHERE token=?").get(token);
      if(!ticket || Number(ticket.created)<now-86400000 || ticket.tx){
        db.exec("ROLLBACK");return ticket?.tx===tx;
      }
      const player=String(ticket.player);
      if(!db.prepare("UPDATE OR IGNORE ad_ticket SET paid=?,tx=? WHERE token=? AND tx IS NULL").run(amount,tx,token).changes ||
         !db.prepare("UPDATE users SET coins=coins+? WHERE id=?").run(amount,player).changes){
        db.exec("ROLLBACK");return false;
      }
      bookReward(db,player,amount,"Rewarded ad",now,false);
      db.exec("COMMIT");
      return true;
    }catch(e){db.exec("ROLLBACK");throw e}
  }
}
