import type {DatabaseSync} from "node:sqlite";
import {validStake,stakeReturn,type GameState,type CoinWallet,type StakeSlip} from "@getaway-cards/shared";

type Slip=StakeSlip & {owner:string;seat:string};
export class StakeBook {
 constructor(private db:DatabaseSync){
  db.exec(`
   CREATE TABLE IF NOT EXISTS stake_slips(owner TEXT,matchId TEXT,room TEXT,seat TEXT,amount INTEGER,seats INTEGER,
    status TEXT,place INTEGER,returned INTEGER,balance INTEGER,PRIMARY KEY(owner,matchId));
   CREATE INDEX IF NOT EXISTS pending_slips ON stake_slips(status,room);
   CREATE TABLE IF NOT EXISTS coin_log(owner TEXT,at INTEGER,kind TEXT,delta INTEGER,balance INTEGER,matchId TEXT,room TEXT);
   CREATE INDEX IF NOT EXISTS wallet_log ON coin_log(owner,at);
   CREATE TRIGGER IF NOT EXISTS wallet_changes AFTER UPDATE OF coins ON users WHEN OLD.coins<>NEW.coins BEGIN
    INSERT INTO coin_log VALUES(NEW.id,CAST(unixepoch('subsec')*1000 AS INTEGER),CASE WHEN NEW.coins>OLD.coins THEN 'Reward' ELSE 'Purchase' END,NEW.coins-OLD.coins,NEW.coins,NULL,NULL);
   END;
  `);
  // Rooms live in memory. After a process restart no previous hand can resume.
  this.refund();
 }
 private atomic(work:()=>void){
  this.db.exec("BEGIN IMMEDIATE");
  try{work();this.db.exec("COMMIT")}catch(e){this.db.exec("ROLLBACK");throw e}
 }
 private balance(id:string){return Number(this.db.prepare("SELECT coins FROM users WHERE id=?").get(id)?.coins)}
 private move(s:Pick<Slip,"owner"|"matchId"|"room">,delta:number,kind:string){
  if(delta){
   if(!this.db.prepare("UPDATE users SET coins=coins+? WHERE id=? AND coins+?>=0").run(delta,s.owner,delta).changes)throw Error("Insufficient available coins");
   this.db.prepare("UPDATE coin_log SET kind=?,matchId=?,room=? WHERE rowid=(SELECT MAX(rowid) FROM coin_log WHERE owner=?)").run(kind,s.matchId,s.room,s.owner);
  }else this.db.prepare("INSERT INTO coin_log VALUES(?,?,?,?,?,?,?)").run(s.owner,Date.now(),kind,0,this.balance(s.owner),s.matchId,s.room);
 }
 hasOpen(room:string){return this.open(room).length>0}
 private open(room?:string){
  return (room?this.db.prepare("SELECT * FROM stake_slips WHERE status='active' AND room=?").all(room):this.db.prepare("SELECT * FROM stake_slips WHERE status='active'").all()) as unknown as Slip[];
 }
 private close(s:Slip,place?:number){
  const amount=place?stakeReturn(s.amount,s.seats,place):s.amount;
  this.move(s,amount,place?amount===0?"Loss":amount===s.amount?"Break even":"Payout":"Refund");
  this.db.prepare("UPDATE stake_slips SET status=?,place=?,returned=?,balance=? WHERE owner=? AND matchId=?").run(place?"finished":"refunded",place??null,amount,this.balance(s.owner),s.owner,s.matchId);
 }
 refund(room?:string,keep=new Set<string>()){
  const rows=this.open(room).filter(s=>!keep.has(JSON.stringify([s.room,s.matchId])));
  if(rows.length)this.atomic(()=>rows.forEach(s=>this.close(s)));
 }
 // Private seats reserve on ready. A change to the field cancels the quote.
 sync(state:GameState){
  const rows=this.open(state.roomCode).filter(s=>s.matchId===state.matchId);
  if(!rows.length)return;
  if(state.status==="lobby"){
    if(state.roomMode==="online_quick_match")return;
    for(const s of rows)if(s.seats!==state.players.length || state.settings.targetScore!==1){const seat=state.players.find(p=>p.id===s.seat);if(seat)seat.ready=false}
    const cancelled=rows.filter(s=>!state.players.some(p=>p.id===s.seat && p.profileId===s.owner && p.ready && !p.isBot));
    if(cancelled.length)this.atomic(()=>cancelled.forEach(s=>this.close(s)));
  }else if(state.status==="game_over"){
    this.atomic(()=>rows.forEach(s=>{
      const place=state.bhabhiId===s.seat?s.seats:state.escapeOrder.indexOf(s.seat)+1;
      this.close(s,state.bhabhiId && place>0 && place<=s.seats?place:undefined);
    }));
  }
 }
 reserve(state:GameState,requests:{seat:string;amount:number}[],start=false){
  const {roomCode:room,matchId,players}=state;
  if(state.status!=="lobby")throw Error("Stakes are locked");
  this.atomic(()=>{
   for(const {seat,amount} of requests){
    if(!validStake(amount))throw Error("Choose at least 10 whole coins or play free");
    const p=players.find(p=>p.id===seat);
    const owner=p?.profileId;
    if(!owner || !p || p.isBot || p.accountType!=="registered"){
      if(amount)throw Error("Sign in to stake coins");continue;
    }
    const old=this.db.prepare("SELECT * FROM stake_slips WHERE owner=? AND matchId=?").get(owner,matchId) as unknown as Slip|undefined;
    if(old?.status==="finished")throw Error("Already settled");
    if(old?.status==="active"){
     if(old.amount===amount && old.seats===players.length && old.seat===seat)continue;
     this.close(old);
    }
    if(!amount)continue;
    if(state.settings.targetScore!==1 || players.length<2 || players.length>6)throw Error("Stakes require a single hand with 2–6 players");
    if(players.filter(player=>!player.isBot).length<2)throw Error("Stakes require another human. Choose Free or wait for a player.");
    if(Number(this.db.prepare("SELECT count(*) AS n FROM stake_slips WHERE owner=? AND status='active'").get(owner)?.n)>=2)throw Error("Complete one of your two matches first.");
    this.move({owner,matchId,room},-amount,"Stake");
    this.db.prepare("INSERT OR REPLACE INTO stake_slips VALUES(?,?,?,?,?,?,'active',NULL,NULL,NULL)").run(owner,matchId,room,seat,amount,players.length);
   }
   if(start)for(const s of this.open(room)){
    if(s.matchId!==matchId || s.seats!==players.length || state.settings.targetScore!==1 || players.filter(p=>!p.isBot && p.connected).length<2 || !players.some(p=>p.id===s.seat && p.profileId===s.owner && !p.isBot))
      throw Error("Table changed. Confirm stakes again with at least two connected players.");
   }
  });
 }
 slip(owner:string,matchId:string){return this.db.prepare("SELECT * FROM stake_slips WHERE owner=? AND matchId=?").get(owner,matchId) as unknown as Slip|undefined}
 wallet(owner:string):CoinWallet{
  const slips=this.db.prepare("SELECT matchId,room,amount,seats,status,place,returned,balance FROM stake_slips WHERE owner=? ORDER BY status='active' DESC,rowid DESC LIMIT 100").all(owner) as unknown as StakeSlip[];
  const transactions=this.db.prepare("SELECT at,kind,delta,balance,matchId,room FROM coin_log WHERE owner=? ORDER BY rowid DESC LIMIT 200").all(owner) as unknown as CoinWallet["transactions"];
  return {coins:this.balance(owner),reserved:slips.reduce((n,s)=>n+(s.status==="active"?s.amount:0),0),transactions,slips};
 }
}
