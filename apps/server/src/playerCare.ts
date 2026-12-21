import type {DatabaseSync} from "node:sqlite";
import {createHash} from "node:crypto";

const digest=(uid:string)=>createHash("sha256").update(uid).digest("hex");
const DAY=86400000;
export class PlayerCare {
 constructor(private db:DatabaseSync){
  db.exec(`
   CREATE TABLE IF NOT EXISTS restrictions(subject TEXT PRIMARY KEY,until_ms INTEGER,reason TEXT,blocked INTEGER);
   CREATE TABLE IF NOT EXISTS service_options(id INTEGER PRIMARY KEY CHECK(id=1),maintenance INTEGER);
   CREATE TABLE IF NOT EXISTS expired_sessions(subject TEXT PRIMARY KEY,cutoff INTEGER);
   CREATE TABLE IF NOT EXISTS review_history(subject TEXT,action TEXT,reason TEXT,at INTEGER);
  `);
 }
 get maintenance(){return Boolean(this.db.prepare("SELECT maintenance FROM service_options").get()?.maintenance)}
 setMaintenance(value:boolean){this.db.prepare("INSERT INTO service_options VALUES(1,?) ON CONFLICT(id) DO UPDATE SET maintenance=excluded.maintenance").run(Number(value))}
 restriction(uid:string,authTime:number){
  const key=digest(uid);
  const last=this.db.prepare("SELECT cutoff FROM expired_sessions WHERE subject=?").get(key);
  if(last && Number(last.cutoff)>=authTime)return "Please sign in again.";
  const row=this.db.prepare("SELECT * FROM restrictions WHERE subject=? AND until_ms>?").get(key,Date.now());
  return row?.blocked?"Account suspended until "+new Date(Number(row.until_ms)).toISOString()+". "+row.reason:undefined;
 }
 notice(uid:string){
  return this.db.prepare("SELECT reason,until_ms FROM restrictions WHERE subject=? AND blocked=0 AND until_ms>?").get(digest(uid),Date.now());
 }
 review(username:string,action:string,reason:string,admin:string){
  const row=this.db.prepare("SELECT provider_user_id FROM users WHERE username=? COLLATE NOCASE").get(username);
  if(!row||row.provider_user_id===admin||!["Warn","Suspend 24h","Restore"].includes(action)||reason.trim().length<5||reason.length>180)return false;
  const key=digest(String(row.provider_user_id)),now=Date.now();
  this.db.exec("BEGIN");
  try{
   if(action==="Restore")this.db.prepare("DELETE FROM restrictions WHERE subject=?").run(key);
   else this.db.prepare("INSERT OR REPLACE INTO restrictions VALUES(?,?,?,?)").run(key,now+DAY,reason.trim(),Number(action==="Suspend 24h"));
   this.db.prepare("INSERT INTO review_history VALUES(?,?,?,?)").run(key,action,reason.trim(),now);
   this.db.exec("COMMIT");return true;
  }catch(e){this.db.exec("ROLLBACK");throw e}
 }
 summary(){
  const discrepancies=this.db.prepare(`WITH ledger AS (
   SELECT owner,balance,delta,lag(balance) OVER(PARTITION BY owner ORDER BY rowid) prev,
   row_number() OVER(PARTITION BY owner ORDER BY rowid DESC) seq FROM coin_log)
   SELECT DISTINCT username FROM ledger JOIN users ON id=owner
   WHERE balance<0 OR (seq=1 AND coins<>balance) OR (prev IS NOT NULL AND prev+delta<>balance) LIMIT 50`).all();
  const reviews=this.db.prepare("SELECT subject,action,reason,at FROM review_history ORDER BY rowid DESC LIMIT 20").all();
  const users=new Map(this.db.prepare("SELECT username,provider_user_id FROM users").all().map(u=>[digest(String(u.provider_user_id)),u.username]));
  return {maintenance:this.maintenance,discrepancies,reviews:reviews.map(r=>({username:users.get(String(r.subject))??"Deleted user",action:r.action,reason:r.reason,at:r.at}))};
 }
 erase(uid:string){
  const user=this.db.prepare("SELECT id FROM users WHERE auth_provider='google' AND provider_user_id=?").get(uid);
  if(!user)return true;
  const id=String(user.id);
  if(this.db.prepare("SELECT 1 FROM stake_slips WHERE owner=? AND status='active'").get(id) ||
    this.db.prepare("SELECT 1 FROM rooms WHERE instr(state_json,?)>0").get(id))return false;
  this.db.exec("BEGIN IMMEDIATE");
  try{
   this.db.prepare("DELETE FROM seats_club WHERE circle IN(SELECT id FROM circles WHERE owner=?)").run(id);
   for(const [column,tables] of Object.entries({
     player:["pass_record","seats_club","daily_claim","collection","showcase","reserve_week","journey_claim","promotions","nation","recurring_opponents","season_claim","ad_ticket","ad_credit","club_visit","sponsor","conduct"],
     user_id:["daily_eligible","table_stats","finishes"],owner:["stake_slips","coin_log","circles","tickets"],
     opponent:["recurring_opponents"],target:["conduct"],inviter:["sponsor"],recent_profile_id:["recent_players"]
   }))for(const table of tables)this.db.prepare("DELETE FROM "+table+" WHERE "+column+"=?").run(id);
   this.db.prepare("DELETE FROM table_receipts WHERE owner=?").run("user:"+id);
   this.db.prepare("DELETE FROM friend_request_cooldowns WHERE instr(pair_key,?)>0").run(id);
   this.db.prepare("DELETE FROM review_history WHERE subject=?").run(digest(uid));
   this.db.prepare("DELETE FROM restrictions WHERE subject=?").run(digest(uid));
   this.db.prepare("INSERT OR REPLACE INTO expired_sessions VALUES(?,?)").run(digest(uid),Math.floor(Date.now()/1000));
   this.db.prepare("DELETE FROM expired_sessions WHERE cutoff<?").run(Math.floor(Date.now()/1000)-7200);
   this.db.prepare("DELETE FROM users WHERE id=?").run(id);
   this.db.exec("COMMIT");return true;
  }catch(e){this.db.exec("ROLLBACK");throw e}
 }
}
