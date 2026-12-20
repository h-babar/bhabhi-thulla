import type {DatabaseSync} from "node:sqlite";
import {randomInt} from "node:crypto";
import {bookReward} from "./journey.js";
const DAY=86400000;
const boxPrizes=[15,20,25,35,50,75,100];
const styles=["Jade Ace","Night Owl","Sky Pirate","Coral King","Moon Dancer","Star Gazer","Golden Phoenix"];
const bands=[3,5,10,20];
export const passSchema=`
 CREATE TABLE IF NOT EXISTS pass_record(player TEXT PRIMARY KEY,largest INTEGER DEFAULT 0,title TEXT);
 CREATE INDEX IF NOT EXISTS pass_history ON ranked_games(user_id,played);
`;
export function streaks(wins:boolean[]){
 let current=0,best=0,run=0;
 for(const win of wins){run=win?run+1:0;best=Math.max(best,run)}
 while(wins[current])current++;
 return {best,current};
}
export function passport(db:DatabaseSync,id:string,action?:string,now=Date.now()){
 db.exec("BEGIN IMMEDIATE");
 try{
 const date=new Date(now),day=Math.floor(now/DAY),weekday=date.getUTCDay();
 const start=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),1);
 const end=Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1);
 const weekend=weekday===0||weekday===6, saturday=day-Number(weekday===0);
 const games=db.prepare(`SELECT win,played,lost,departed,given,finish FROM ranked_games
 LEFT JOIN finishes USING(match_id,user_id) LEFT JOIN table_stats USING(match_id,user_id)
 WHERE user_id=? ORDER BY played DESC,ranked_games.rowid DESC`).all(id);
 const {best,current}=streaks(games.map(g=>!!g.win));
 const month=games.filter(g=>Number(g.played)>=start&&!g.departed);
 const points=month.reduce((v,g)=>v+(g.win?30:10)*([0,6].includes(new Date(Number(g.played)).getUTCDay())?2:1),0);
 const wins=games.filter(g=>g.win).length;
 const given=games.reduce((n,g)=>n+Number(g.given??0),0);
 const fastest=games.filter(g=>g.win&&Number(g.finish)>0).reduce((n,g)=>Math.min(n,Number(g.finish)),Infinity);
 const rival=db.prepare(`SELECT u.username name,count(*) games,sum(a.win) wins,sum(b.win) losses
 FROM ranked_games a JOIN ranked_games b USING(match_id) JOIN users u ON u.id=b.user_id
 WHERE a.user_id=? AND a.user_id<>b.user_id GROUP BY b.user_id HAVING count(*)>=2
 ORDER BY losses DESC,games DESC,name LIMIT 1`).get(id);
 const record=db.prepare("SELECT * FROM pass_record WHERE player=?").get(id);
 const labels=new Set([...claimsForBox(db,id)]);
 const previous=db.prepare("SELECT 1 FROM season_claim WHERE player=? AND id LIKE 'pass:%:1600' LIMIT 1").get(id);
 const titles=["Rookie","Escape Artist","Thulla Master","Royal Champion","Unstoppable","Crown Keeper",...styles];
 const eligible=[true,wins>=5,given>=10,wins>=25,best>=10,!!previous,...styles.map((_,i)=>labels.has(boxPrizes[i]!))];
 let title=String(record?.title||titles[0]);
 const claims=new Map(db.prepare("SELECT id,amount FROM season_claim WHERE player=? AND id LIKE 'pass:%'").all(id).map(r=>[String(r.id),Number(r.amount)]));
 const key=(name:string)=>"pass:"+name;
 const days=[...claims.keys()].filter(s=>s.startsWith("pass:login:")).length;
 const login=key("login:"+day);
 const visits=days-Number(claims.has(login));
 const position=visits%30+1;
 const cycle=Math.floor(visits/30);
 const daily=(d:number)=>d===30?500:d%7===0?150:d%5===0?75:20;
 const wallet=()=>Number(db.prepare("SELECT coins FROM users WHERE id=?").get(id)?.coins);
 const tiers=[30,80,150,240,360,500,700,950,1250,1600].map((goal,i)=>({goal,amount:[25,35,50,60,80,100,125,150,200,300][i]!,id:key(start+":"+goal)}));
 const recent=games.slice(0,3);
 const eligibleComeback=wallet()<100 && recent.length===3 && recent.every(g=>g.lost&&!g.departed&&Number(g.played)>now-7*DAY);
 const comeback=key("relief:"+Math.floor((day+3)/7));
 const mystery=key("box:"+day);
 const event=key("weekend:"+saturday);
 const weekendGames=weekend?games.filter(g=>Number(g.played)>=saturday*DAY&&!g.departed).length:0;
 const milestones=bands.map(n=>({n,id:key("streak:"+n),amount:n*10}));
 let awarded=0;
 if(action){
   if(action.startsWith("title:")){
    const next=action.slice(6);
    if(!eligible[titles.indexOf(next)])throw Error("Title is locked.");
    title=next;
    db.prepare("INSERT INTO pass_record(player,title) VALUES(?,?) ON CONFLICT(player) DO UPDATE SET title=excluded.title").run(id,title);
   }else{
    const t=tiers.find(t=>t.id===action&&points>=t.goal);
    const m=milestones.find(m=>m.id===action&&best>=m.n);
    if(claims.has(action))throw Error("Already collected.");
    let label="Royal Pass";
    if(t)awarded=t.amount;
    else if(m){awarded=m.amount;label="Win streak"}
    else if(action===login){awarded=daily(position);label="Calendar day "+position}
    else if(action===mystery){awarded=boxPrizes[randomInt(7)]!;label="Mystery box"}
    else if(action===event&&weekendGames>=3){awarded=100;label="Weekend challenge"}
    else if(action===comeback&&eligibleComeback){awarded=75;label="Comeback gift"}
    else throw Error("This reward is not available.");
    db.prepare("INSERT INTO season_claim VALUES(?,?,?)").run(id,action,awarded);
    db.prepare("UPDATE users SET coins=coins+? WHERE id=?").run(awarded,id);
    bookReward(db,id,awarded,label,now);
    claims.set(action,awarded);
    if(action===mystery)eligible[6+boxPrizes.indexOf(awarded)]=true;
    if(t?.goal===1600)eligible[5]=true;
   }
 }
 const withState=<T extends {id:string}>(t:T)=>({...t,claimed:claims.has(t.id)});
 const data={start,end,now,points,tiers:tiers.map(withState),awarded,coins:wallet(),best,current,wins,played:games.length,
   fastest:Number.isFinite(fastest)?fastest:null,largest:Number(record?.largest??0),given,rival,title,
   titles:titles.map((name,i)=>({name,earned:eligible[i],goal:["Available","5 wins","Give 10 Thullas","25 wins","10 wins in a row","Complete tier 10"][i]??"Daily mystery box"})),
   calendar:{position,cycle,days:Array.from({length:30},(_,i)=>daily(i+1)),...withState({id:login})},
   box:{...withState({id:mystery}),amount:claims.get(mystery),title:styles[boxPrizes.indexOf(claims.get(mystery)??0)]},weekend:{active:weekend,games:weekendGames,...withState({id:event})},
   comeback:{eligible:eligibleComeback,...withState({id:comeback})},milestones:milestones.map(withState)};
 db.exec("COMMIT");return data;
 }catch(e){db.exec("ROLLBACK");throw e}
}

function claimsForBox(db:DatabaseSync,id:string){
 return db.prepare("SELECT DISTINCT amount FROM season_claim WHERE player=? AND id LIKE 'pass:box:%'").all(id).map(r=>Number(r.amount));
}
