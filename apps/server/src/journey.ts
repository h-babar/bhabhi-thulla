import type {DatabaseSync as DB} from "node:sqlite";
import {randomInt} from "node:crypto";
import {royalCatalog,type Journey,type JourneyAction} from "@getaway-cards/shared";
import {cup} from "./season.js";
const DAY=86400000;
export const journeySchema=`
 CREATE TABLE IF NOT EXISTS showcase(player TEXT PRIMARY KEY,picks TEXT);
 CREATE TABLE IF NOT EXISTS reserve_week(player TEXT,week INTEGER,earned INTEGER,PRIMARY KEY(player,week));
 CREATE TABLE IF NOT EXISTS journey_claim(player TEXT,key TEXT,PRIMARY KEY(player,key));
 CREATE INDEX IF NOT EXISTS versus_match ON match_history(room_id,completed_at,user_id);
`;
export function bookReward(db:DB,id:string,amount:number,label:string,now:number,save=true){
 if(!amount)return;
 db.prepare("UPDATE coin_log SET kind=?,at=? WHERE rowid=(SELECT max(rowid) FROM coin_log WHERE owner=?) AND delta=?").run(label,now,id,amount);
 if(save&&amount>0){
  const day=Math.floor(now/DAY);
  db.prepare("INSERT INTO reserve_week VALUES(?,?,?) ON CONFLICT(player,week) DO UPDATE SET earned=earned+excluded.earned").run(id,day-(day+3)%7,amount);
 }
}
export function lucky(db:DB,id:string,match:string,now:number){
 if(!db.prepare("INSERT OR IGNORE INTO journey_claim VALUES(?,?)").run(id,"lucky:"+match).changes)return;
 db.prepare("UPDATE users SET coins=coins+25 WHERE id=?").run(id);
 bookReward(db,id,25,"Lucky Seat",now);
}
export function journey(db:DB,id:string,action:JourneyAction,now:number):Journey{
 const day=Math.floor(now/DAY),week=day-(day+3)%7,season=new Date(now).toISOString().slice(0,7);
 const xp=Number(db.prepare("SELECT xp FROM users WHERE id=?").get(id)!.xp);
 const level=Math.min(10,1+Math.floor(Math.sqrt(xp/140))),prestige=level<10?0:1+Math.floor((xp-11340)/5000);
 const keys=new Set(db.prepare("SELECT key FROM journey_claim WHERE player=?").all(id).map(r=>String(r.key)));
 const once=(key:string)=>{
  if(!db.prepare("INSERT OR IGNORE INTO journey_claim VALUES(?,?)").run(id,key).changes)throw Error("Already collected");
  keys.add(key);
 };
 let receipt:Journey["receipt"];
 function pay(key:string,label:string,amount:number){
  if(amount<=0)throw Error("Reward not available");
  once(key);
  db.prepare("UPDATE users SET coins=coins+? WHERE id=?").run(amount,id);
  bookReward(db,id,amount,label,now,key!=="vault:"+week);
  receipt={label,amount};
 }
 if(action.task==="showcase"){
  const ids=action.ids;
  if(!Array.isArray(ids)||ids.length>3||new Set(ids).size!==ids.length||ids.some(a=>typeof a!=="string"||!db.prepare("SELECT 1 FROM user_achievements WHERE user_id=? AND achievement_id=? AND unlocked_at IS NOT NULL").get(id,a)))throw Error("Select up to three unlocked achievements");
  db.prepare("INSERT OR REPLACE INTO showcase VALUES(?,?)").run(id,JSON.stringify(ids));
 }
 const showcase=JSON.parse(String(db.prepare("SELECT picks FROM showcase WHERE player=?").get(id)?.picks??"[]")) as string[];
 const levels=()=>Array.from({length:level-1},(_,i)=>i+2).filter(n=>!keys.has("level:"+n));
 if(action.task==="level"){
  const pending=levels();if(!pending.length)throw Error("Next milestone is locked");
  for(const n of pending)once("level:"+n);
  pay("milestone:"+level,"Level "+level,pending.reduce((a,n)=>a+n*25,0));
 }
 const balance=(current:boolean)=>Number(db.prepare("SELECT coalesce(sum(CAST(earned/10 AS INTEGER)),0) n FROM reserve_week WHERE player=? AND week"+(current?"=":"<")+"?").get(id,week)?.n);
 if(action.task==="vault"){
  pay("vault:"+week,"Royal Vault",balance(false));
  db.prepare("DELETE FROM reserve_week WHERE player=? AND week<?").run(id,week);
 }
 const weeks=Array.from({length:6},(_,i)=>({games:0,wins:0}));
 for(const row of db.prepare("SELECT played,win FROM ranked_games WHERE user_id=? AND played>=? AND played<=?").all(id,(week-35)*DAY,now)){
  const w=weeks[5+Math.floor((Number(row.played)/DAY-week)/7)]!;
  w.games++;w.wins+=Number(row.win);
 }
 const rivals=db.prepare(`SELECT u.username name,sum(a.final_position<b.final_position) wins,sum(a.final_position>b.final_position) losses
 FROM match_history a JOIN match_history b ON a.room_id=b.room_id AND a.completed_at=b.completed_at AND b.user_id<>a.user_id AND substr(a.id,1,length(a.id)-length(a.user_id))=substr(b.id,1,length(b.id)-length(b.user_id))
 JOIN users u ON u.id=b.user_id WHERE a.user_id=? AND a.game_mode='online_quick_match' AND b.game_mode=a.game_mode
 AND a.final_position<>b.final_position GROUP BY b.user_id ORDER BY count(*) DESC,name LIMIT 50`).all(id)
 .map(r=>({name:String(r.name),wins:Number(r.wins),losses:Number(r.losses)}));
 const stats=db.prepare(`SELECT count(*) games,coalesce(sum(given),0) given,coalesce(sum(win),0) wins,coalesce(sum(received=0 AND lost=0),0) clean
 FROM ranked_games JOIN daily_eligible USING(user_id,match_id) LEFT JOIN table_stats USING(user_id,match_id) LEFT JOIN finishes USING(user_id,match_id)
 WHERE user_id=? AND played>=? AND played<?`).get(id,day*DAY,(day+1)*DAY)!;
 const tasks=[["games","Complete ranked matches",3],["given","Give Thullas",2],["wins","Escape first",1],["clean","Escape without taking a Thulla",1]] as const;
 const missions=[0,1].map(i=>{
  const [field,label,target]=tasks[(day+i)%tasks.length]!,key="mission:"+day+":"+field;
  return {key,label,target,amount:30+i*15,count:Number(stats[field]),claimed:keys.has(key)};
 });
 if(action.task==="mission"){
  const task=missions.find(m=>m.key===action.key);
  if(!task||task.count<task.target)throw Error("Mission incomplete");
  pay(task.key,task.label,task.amount);task.claimed=true;
 }
 const cups=[8,16,32].map((size,i)=>{
  const key=size===8?"cup-"+week:"cup-"+size+"-"+week;
  const claimed=!!db.prepare("SELECT 1 FROM season_claim WHERE player=? AND id=?").get(id,key);
  const prize=[300,600,1200][i]!;
  let claim=!claimed&&cup(db,week-7,day,size).winner===id;
  if(action.task==="cup"&&action.size===size){
   if(!claim)throw Error("No trophy available");
   db.prepare("INSERT INTO season_claim VALUES(?,?,?)").run(id,key,prize);
   pay("trophy:"+key,"Royal "+size+" champion",prize);claim=false;
  }
  return {size,prize,claim,lines:cup(db,week,day,size).lines};
 });
 const trophies=db.prepare("SELECT id FROM season_claim WHERE player=? AND id LIKE 'cup-%' ORDER BY rowid DESC").all(id).map(r=>{
  const parts=String(r.id).split("-");
  return (parts.length===2?"8":parts[1])+" seats · "+new Date((Number(parts.at(-1))-7)*DAY).toISOString().slice(0,10);
 });
 const current=db.prepare(`SELECT user_id FROM ranked_games WHERE played>=? AND played<=? GROUP BY user_id HAVING count(*)>=5 AND sum(delta)>0 ORDER BY sum(delta) DESC,sum(win) DESC,user_id LIMIT 100`).all(Date.parse(season+"-01T00:00Z"),now);
 const eligible=current.some(r=>r.user_id===id);
 if(action.task==="crest"){
  if(!eligible)throw Error("Season rank required");
  once("crest:"+season);
 }
 const crests=[...keys].filter(k=>k.startsWith("crest:")).map(k=>k.slice(6)).sort().reverse();
 const owned=new Set(db.prepare("SELECT item FROM collection WHERE player=?").all(id).map(r=>r.item));
 const eligibleGames=Number(db.prepare("SELECT count(*) n FROM ranked_games JOIN daily_eligible USING(match_id,user_id) WHERE user_id=? AND played>=? AND played<=?").get(id,week*DAY,now)?.n);
 const packs=[...keys].filter(k=>k.startsWith("pack:")).length;
 const pool=royalCatalog.filter(i=>i.kind==="back"&&!owned.has(i.id));
 if(action.task==="pack"){
  if(!pool.length||eligibleGames<3)throw Error("Complete three weekly ranked matches and have a missing design");
  once("pack:"+week);
  const item=pool[randomInt(pool.length)]!;
  db.prepare("INSERT INTO collection VALUES(?,?,?,0)").run(id,item.id,item.kind);
  receipt={amount:0,label:"Mystery pack",item:item.name};
 }
 const gift=Number(db.prepare("SELECT return_day FROM club_visit WHERE player=?").get(id)?.return_day)===day&&!db.prepare("SELECT 1 FROM season_claim WHERE player=? AND id=?").get(id,"return-"+day)?80:0;
 if(action.task==="gift"){
  pay("gift:"+day,"Welcome back",gift);
  db.prepare("INSERT INTO season_claim VALUES(?,?,?)").run(id,"return-"+day,gift);
 }
 return {xp,level,prestige,next:level<10?140*level**2:11340+prestige*5000,milestone:levels().reduce((a,n)=>a+n*25,0),showcase,rivals,weeks,vault:balance(true),ready:balance(false),
  gift:action.task==="gift"?0:gift,packLeft:keys.has("pack:"+week)||!pool.length?-1:Math.max(0,3-eligibleGames),packs:packs+Number(action.task==="pack"),cups,trophies,season,crests,crestReady:eligible&&!keys.has("crest:"+season),required:5,missions,receipt};
}
