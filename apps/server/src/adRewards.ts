import {randomUUID, verify} from "node:crypto";
import type {DatabaseSync} from "node:sqlite";
import {bookReward} from "./journey.js";

export const unit = "2264173316";
export const amount = 50;
export const adSchema = `CREATE TABLE IF NOT EXISTS ad_ticket(
 token TEXT PRIMARY KEY, player TEXT NOT NULL, created INTEGER NOT NULL,
 tx TEXT UNIQUE, paid INTEGER);
 CREATE TABLE IF NOT EXISTS ad_credit(token TEXT PRIMARY KEY,player TEXT,at INTEGER);
 CREATE INDEX IF NOT EXISTS ad_daily ON ad_credit(player,at);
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
  limits(player:string,now=Date.now()){
    const day=Math.floor(now/86400000)*86400000;
    const row=this.db.prepare("SELECT count(*) n,max(at) last FROM ad_credit WHERE player=? AND at>=?").get(player,day)!;
    const remaining=Math.max(0,5-Number(row.n));
    const wait=remaining?Math.min(day+86400000,Number(row.last)+300000):day+86400000;
    return {remaining,retryMs:Math.max(0,wait-now)};
  }
  issue(player:string,now=Date.now()){
    const limits=this.limits(player,now);
    if(!limits.remaining||limits.retryMs)return {token:"",amount,unit,...limits};
    this.db.prepare("DELETE FROM ad_credit WHERE at<?").run(now-7*86400000);
    this.db.prepare("DELETE FROM ad_ticket WHERE created<?").run(now-7*86400000);
    const token=randomUUID();
    this.db.prepare("INSERT INTO ad_ticket(token,player,created) VALUES(?,?,?)").run(token,player,now);
    return {token,amount,unit,...limits};
  }
  status(player:string,token:string){
    const row=this.db.prepare("SELECT paid FROM ad_ticket WHERE token=? AND player=?").get(token,player);
    return {...this.limits(player),paid:Number(row?.paid??0)};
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
      const limits=this.limits(player,now);
      if(!limits.remaining||limits.retryMs){db.exec("ROLLBACK");return false}
      if(!db.prepare("UPDATE OR IGNORE ad_ticket SET paid=?,tx=? WHERE token=? AND tx IS NULL").run(amount,tx,token).changes ||
         !db.prepare("UPDATE users SET coins=coins+? WHERE id=?").run(amount,player).changes){
        db.exec("ROLLBACK");return false;
      }
      db.prepare("INSERT INTO ad_credit VALUES(?,?,?)").run(token,player,now);
      if(limits.remaining===5)db.prepare("INSERT OR IGNORE INTO season_claim VALUES(?,?,0)").run(player,"video-"+Math.floor(now/86400000));
      bookReward(db,player,amount,"Rewarded ad",now,false);
      db.exec("COMMIT");
      return true;
    }catch(e){db.exec("ROLLBACK");throw e}
  }
}
