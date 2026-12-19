import {bookReward} from "./journey.js";
import type {DatabaseSync as DB} from "node:sqlite";
import {countries,rankTier,rankedChange,worldTitle,type WorldBoard,type WorldPlayer} from "@getaway-cards/shared";

export const worldSchema=`
CREATE TABLE IF NOT EXISTS finishes(match_id TEXT,user_id TEXT,lost INTEGER,departed INTEGER,before INTEGER,after INTEGER,career INTEGER,promotion INTEGER,PRIMARY KEY(match_id,user_id));
CREATE TABLE IF NOT EXISTS promotions(player TEXT,tier TEXT,at INTEGER,PRIMARY KEY(player,tier));
CREATE TABLE IF NOT EXISTS nation(player TEXT PRIMARY KEY,changed INTEGER);
CREATE TABLE IF NOT EXISTS recurring_opponents(day INTEGER,player TEXT,opponent TEXT,wins INTEGER,PRIMARY KEY(day,player,opponent));
`;
const day=86400000;
function periods(now:number){
 const date=new Date(now), y=date.getUTCFullYear(),m=date.getUTCMonth(),today=Math.floor(now/day)*day;
 return {today,week:today-(date.getUTCDay()+6)%7*day,month:Date.UTC(y,m,1),previous:Date.UTC(y,m-1,1)};
}
export function positions(db:DB){
 return new Map(db.prepare(`SELECT u.id,coalesce(sum(delta),0) points FROM users u
 LEFT JOIN ranked_games g ON g.user_id=u.id LEFT JOIN finishes f USING(match_id,user_id)
 GROUP BY u.id ORDER BY points DESC,coalesce(sum(win),0) DESC,
 coalesce(avg(CASE WHEN g.user_id IS NOT NULL THEN 1.0-coalesce(lost,0) END),0) DESC,u.id`).all().map((r,i)=>[String(r.id),{rank:i+1,points:Number(r.points)}]));
}
export function scoreMatch(db:DB,id:string,match:string,time:number,place:number,size:number,lost:boolean,covered:boolean,left:boolean,previous:ReturnType<typeof positions>,opponents:string[]){
 const {today}=periods(time);
 const prev=previous.get(id);
 if(!prev)return;
 const recent=db.prepare(`SELECT win FROM ranked_games LEFT JOIN finishes USING(match_id,user_id)
 WHERE user_id=? ORDER BY played DESC,ranked_games.rowid DESC LIMIT 10`).all(id);
 const repeated=left && !!db.prepare("SELECT 1 FROM finishes JOIN ranked_games USING(match_id,user_id) WHERE user_id=? AND departed=1 AND played>=?").get(id,today);
 let delta=rankedChange(place,lost,covered||left,left,size,repeated);
 const win=!lost&&!covered&&!left&&place===1;
 if(win){
   // Track repeated wins against the same registered opponent for review.
   for(const other of new Set(opponents))if(other&&other!==id&&previous.has(other)){
    db.prepare("INSERT INTO recurring_opponents VALUES(?,?,?,1) ON CONFLICT(day,player,opponent) DO UPDATE SET wins=wins+1").run(today,id,other);
    if(db.prepare("SELECT 1 FROM recurring_opponents WHERE day=? AND player=? AND opponent=? AND wins=10").get(today,id,other))
     console.warn("Ranked rematches flagged for review",{day:today,player:id,opponent:other});
   }
   if(!db.prepare("SELECT 1 FROM ranked_games WHERE user_id=? AND played>=? AND win=1").get(id,today))delta+=10;
   const streak=recent.findIndex(r=>!r.win);
   delta+=({3:15,5:30,10:75} as Record<number,number>)[1+(streak<0?recent.length:streak)]??0;
   if(opponents.some(other=>(previous.get(other)?.points??0)>=prev.points+500))delta+=10;
 }
 if(!covered&&!left&&!lost&&!db.prepare("SELECT 1 FROM table_stats WHERE match_id=? AND user_id=? AND received>0").get(match,id))delta+=5;
 delta=Math.max(-prev.points,delta);
 if(!db.prepare("INSERT OR IGNORE INTO ranked_games VALUES(?,?,?,?,?)").run(match,id,time,delta,Number(win)).changes)return;
 const career=prev.points+delta,tier=rankTier(career);
 const bonus=tier.min>prev.points&&db.prepare("INSERT OR IGNORE INTO promotions VALUES(?,?,?)").run(id,tier.name,time).changes?500:0;
 if(bonus)db.prepare("UPDATE users SET coins=coins+500 WHERE id=?").run(id);
 if(bonus)bookReward(db,id,bonus,"League promotion",time);
 db.prepare("INSERT INTO finishes VALUES(?,?,?,?,?,?,?,?)").run(match,id,Number(lost),Number(left),prev.rank,null,career,bonus);
}
export function prize(db:DB,user:string,now:number,weekly:boolean){
 const p=periods(now),end=weekly?p.week:p.month,start=weekly?end-7*day:p.previous,key=weekly?-start:start;
 if(db.prepare("SELECT 1 FROM season_claims WHERE user_id=? AND season=?").get(user,key))return 0;
 const winners=db.prepare(`SELECT user_id FROM ranked_games LEFT JOIN finishes USING(match_id,user_id) WHERE played>=? AND played<?
 GROUP BY user_id HAVING sum(delta)>0 ORDER BY sum(delta) DESC,sum(win) DESC,avg(1.0-coalesce(lost,0)) DESC,user_id LIMIT 100`).all(start,end);
 const rank=winners.findIndex(r=>r.user_id===user)+1;
 if(!rank)return 0;
 return (weekly?[10000,7500,5000,2500,1000,500]:[50000,30000,20000,10000,5000,2500])[rank<=3?rank-1:rank<=10?3:rank<=50?4:5]!;
}
export function claim(db:DB,id:string,now:number,weekly:boolean){
 db.exec("BEGIN IMMEDIATE");
 try{
  const amount=prize(db,id,now,weekly),p=periods(now);
  if(amount){
   db.prepare("INSERT INTO season_claims VALUES(?,?,?)").run(weekly?7*day-p.week:p.previous,id,amount);
   db.prepare("UPDATE users SET coins=coins+? WHERE id=?").run(amount,id);
   bookReward(db,id,amount,weekly?"Weekly rankings":"Monthly rankings",now);
   if(amount===(weekly?10000:50000)){
    db.prepare("INSERT OR IGNORE INTO collection VALUES(?,?,?,0)").run(id,weekly?"amber":"monarch",weekly?"light":"back");
   }
  }
  db.exec("COMMIT");return amount;
 }catch(e){db.exec("ROLLBACK");throw e}
}
function hall(db:DB,now:number){
 const records:string[]=[];
 for(const [name,expr] of [["Month","strftime('%Y-%m',played/1000,'unixepoch')"],["Week","date(played/1000,'unixepoch','-6 days','weekday 1')"]]){
  for(const row of db.prepare(`WITH season AS (SELECT ${expr} period,user_id,sum(delta) rp,
  row_number() OVER(PARTITION BY ${expr} ORDER BY sum(delta) DESC,sum(win) DESC,avg(1.0-coalesce(lost,0)) DESC,user_id) place
  FROM ranked_games LEFT JOIN finishes USING(match_id,user_id) WHERE played<? GROUP BY period,user_id HAVING sum(delta)>0)
  SELECT period,username,rp FROM season JOIN users ON id=user_id WHERE place=1 ORDER BY period DESC LIMIT 12`).all(name==="Week"?periods(now).week:periods(now).month))
   records.push(name+" · "+row.period+"   @"+row.username+" · "+row.rp+" RP");
 }
 for(const [label,stat] of [["Career RP","sum(delta)"],["First escapes","sum(win)"],["Thullas given","sum(given)"],["Matches","count(*)"]]){
  const record=db.prepare(`SELECT username,${stat} n FROM ranked_games LEFT JOIN table_stats USING(match_id,user_id) JOIN users ON id=user_id GROUP BY user_id HAVING n>0 ORDER BY n DESC,user_id LIMIT 1`).get();
  if(record)records.push(label+" · @"+record.username+" · "+record.n);
 }
 const royal=db.prepare("SELECT username FROM promotions JOIN users ON id=player WHERE tier='Royal Champion' ORDER BY at LIMIT 1").get();
 if(royal)records.unshift("First Royal Champion · @"+royal.username);
 return records;
}
export function world(db:DB,id:string,q:Record<string,unknown>,now=Date.now()):WorldBoard{
 const p=periods(now),metric=q.metric,scope=q.scope;
 const start=metric==="Rising"||q.period==="Week"?p.week:q.period==="Month"?p.month:q.period==="Today"?p.today:0;
 if(q.summary==="1"){
  const r=positions(db).get(id)!;
  const me:WorldPlayer={id,mine:true,username:"",country:"",friend:false,avatar:"",career:r.points,world:r.rank,title:r.points?worldTitle(r.rank):"",games:0,wins:0,lost:0,best:0,given:0,received:0,points:r.points,local:0,place:r.rank,movement:0,value:String(r.points)};
  return {entries:[],total:0,history:[],me,weekly:prize(db,id,now,true),monthly:prize(db,id,now,false)};
 }
 const friends=new Set(db.prepare("SELECT requester_user_id a,addressee_user_id b FROM friendships WHERE status='accepted' AND (requester_user_id=? OR addressee_user_id=?)").all(id,id).map(r=>r.a===id?r.b:r.a));
 const ranks=positions(db),locals=new Map<string,number>();
 const data=db.prepare(`WITH games AS (
 SELECT g.*,coalesce(lost,0) loss,coalesce(given,0) sent,coalesce(received,0) got,
 sum(1-win) OVER(PARTITION BY g.user_id ORDER BY played,g.rowid) run,
 coalesce(s.returned-s.amount,0) net
 FROM ranked_games g LEFT JOIN finishes USING(match_id,user_id) LEFT JOIN table_stats USING(match_id,user_id)
 LEFT JOIN stake_slips s ON s.owner=g.user_id AND s.matchId=g.match_id AND s.status='finished' WHERE played>=?
 ), runs AS (SELECT *,sum(win) OVER(PARTITION BY user_id,run) streak FROM games)
 SELECT u.id,u.username,u.country,u.avatar_id,count(r.user_id) games,sum(win) wins,sum(loss) lost,sum(delta) points,
 sum(sent) given,sum(got) received,max(streak) best,sum(net) earnings
 FROM users u LEFT JOIN runs r ON u.id=r.user_id GROUP BY u.id`).all(start);
 const yesterday=new Map(db.prepare(`SELECT u.id FROM users u LEFT JOIN ranked_games g ON g.user_id=u.id AND played<?
 LEFT JOIN finishes USING(match_id,user_id) WHERE u.created_at<? GROUP BY u.id ORDER BY coalesce(sum(delta),0) DESC,coalesce(sum(win),0) DESC,coalesce(avg(CASE WHEN g.user_id IS NOT NULL THEN 1.0-coalesce(lost,0) END),0) DESC,u.id`).all(p.today,p.today).map((r,i)=>[r.id,i+1]));
 const rows=data.map(r=>{
  const uid=String(r.id),rank=ranks.get(uid)!,career=rank.points,world=rank.rank;
  const games=Number(r.games),lost=Number(r.lost),rate=games?(games-lost)/games:0;
  const points=Number(r.points),wins=Number(r.wins),best=Number(r.best),given=Number(r.given);
  const score=metric==="Activity"?games:metric==="Thullas"?given:metric==="Streak"?best:metric==="Firsts"?wins:metric==="Earnings"?Number(r.earnings):metric==="Escape %"||metric==="Lowest loss"?rate:points;
  const value=metric==="Earnings"?"Private":metric==="Escape %"? (100*rate).toFixed(1)+"%":metric==="Lowest loss"?(100*(1-rate)).toFixed(1)+"%":String(score);
  const player:WorldPlayer={id:uid,username:String(r.username),country:Object.hasOwn(countries,String(r.country))?String(r.country):"",avatar:String(r.avatar_id),friend:friends.has(uid),mine:id===uid,world,local:0,place:0,movement:(yesterday.get(uid)??world)-world,career,points,games,wins,lost,given,received:Number(r.received),best,value,title:career>0?worldTitle(world):""};
  return {player,score,rate};
 }).sort((a,b)=>a.player.world-b.player.world);
 for(const {player:r} of rows)if(r.country){r.local=(locals.get(r.country)??0)+1;locals.set(r.country,r.local)}
 const mine=rows.find(r=>r.player.mine)!.player;
 const all=rows.filter(({player:r})=>(scope==="Friends"?r.mine||r.friend:scope==="Country"?!!r.country&&r.country===(q.country||mine.country):scope==="League"?rankTier(r.career)===rankTier(mine.career):true)
 &&(metric==="Escape %"||metric==="Lowest loss"?r.games>=30:!start||r.games>0))
 .sort((a,b)=>b.score-a.score||b.player.wins-a.player.wins||b.rate-a.rate||(a.player.id<b.player.id?-1:1));
 all.forEach(({player},i)=>player.place=i+1);
 const search=String(q.search??"").trim().toLowerCase().slice(0,50);
 const found=all.filter(r=>r.player.username.toLowerCase().includes(search));
 const offset=Math.max(0,Math.floor(Number(q.page)||0))*25;
 return {entries:found.slice(offset,offset+25).map(r=>r.player),me:mine,total:found.length,weekly:prize(db,id,now,true),monthly:prize(db,id,now,false),history:scope==="Hall"?hall(db,now):[]};
}
