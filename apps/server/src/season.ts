import type {DatabaseSync} from "node:sqlite";
import {randomInt} from "node:crypto";
import {drawTreasure,wheelAwards,royalCatalog,type ClubAction,type GameState,type SeasonBoard} from "@getaway-cards/shared";

const DAY=86400000;
export const seasonSchema=`
CREATE TABLE IF NOT EXISTS season_claim(player TEXT,id TEXT,amount INTEGER,PRIMARY KEY(player,id));
CREATE TABLE IF NOT EXISTS club_visit(player TEXT PRIMARY KEY,day INTEGER,return_day INTEGER);
CREATE TABLE IF NOT EXISTS sponsor(player TEXT PRIMARY KEY,inviter TEXT,joined INTEGER);
CREATE TABLE IF NOT EXISTS conduct(player TEXT,target TEXT,reason TEXT,day INTEGER,PRIMARY KEY(player,target,day));
CREATE TABLE IF NOT EXISTS table_stats(match_id TEXT, user_id TEXT,plays INTEGER DEFAULT 0,given INTEGER DEFAULT 0,received INTEGER DEFAULT 0,finish INTEGER DEFAULT 0,PRIMARY KEY(match_id,user_id));
CREATE TABLE IF NOT EXISTS observed_trick(match_id TEXT,trick TEXT,PRIMARY KEY(match_id,trick));
CREATE INDEX IF NOT EXISTS sponsor_lookup ON sponsor(inviter);
`;

export function observeRanked(db:DatabaseSync,s:GameState){
 const t=s.lastTrick;
 if(!t || s.roomMode!=="online_quick_match")return;
 if(!db.prepare("INSERT OR IGNORE INTO observed_trick VALUES(?,?)").run(s.matchId,t.id).changes)return;
 const giver=t.hasThulla?t.plays.find(p=>p.offSuit)?.playerId:undefined;
 for(const p of s.players){
  if(!p.profileId || p.accountType!=="registered")continue;
  if(giver===p.id)db.prepare("INSERT INTO pass_record(player,largest) VALUES(?,?) ON CONFLICT(player) DO UPDATE SET largest=max(largest,excluded.largest)").run(p.profileId,t.cardCount);
  db.prepare("INSERT OR IGNORE INTO table_stats(match_id,user_id) VALUES(?,?)").run(s.matchId,p.profileId);
  db.prepare("UPDATE table_stats SET plays=plays+1,given=given+?,received=received+?,finish=CASE WHEN finish=0 AND ? THEN plays+1 ELSE finish END WHERE match_id=? AND user_id=?")
    .run(Number(p.id===giver),Number(p.id===t.pickedUpById),Number(s.escapeOrder.includes(p.id)),s.matchId,p.profileId);
 }
}

// Monday–Thursday seed the bracket. Friday through Sunday decide one round per UTC day.
export function cup(db:DatabaseSync,week:number,day:number,size=8){
 const rounds=Math.log2(size),qualify=7-rounds;
 const rows=db.prepare(`SELECT user_id,username,CAST((played-?)/86400000 AS INTEGER) AS slot,SUM(delta) AS points
 FROM ranked_games JOIN daily_eligible USING(match_id,user_id) JOIN users ON users.id=user_id
 WHERE played>=? AND played<? GROUP BY user_id,slot`).all(week*DAY,week*DAY,(week+7)*DAY);
 const scores=new Map<string,number[]>(),names=new Map<string,string>();
 for(const r of rows){
   const u=String(r.user_id),v=scores.get(u)??[0,...Array<number>(rounds).fill(-1)];
   const slot=Math.max(0,Number(r.slot)-qualify+1);
   v[slot]=slot===0?v[0]!+Number(r.points):Math.max(0,Number(r.points));
   if(slot===0)names.set(u,String(r.username));
   scores.set(u,v);
 }
 let ids=[...names.keys()].sort((a,b)=>scores.get(b)![0]!-scores.get(a)![0]! || a.localeCompare(b)).slice(0,size);
 const lines:string[]=[];
 if(day<week+qualify)return {lines:ids.map((id,i)=>(i+1)+". "+names.get(id)+" · "+scores.get(id)![0]),winner:undefined};
 const seeds=ids.slice();
 let order=[0,1];
 while(order.length<size){const max=order.length*2-1;order=order.flatMap(i=>[i,max-i])}
 let bracket=order.map(i=>ids[i]);
 for(let round=1;round<=rounds;round++){
   const next:(string|undefined)[]=[];
   for(let j=0;j<bracket.length;j+=2){
     const a=bracket[j],b=bracket[j+1];
     if(!a&&!b){next.push(undefined);continue;}
     const score=(u?:string)=>u?scores.get(u)![round]!:-2;
     const winner=score(a)>score(b) || (score(a)===score(b) && seeds.indexOf(a!)<seeds.indexOf(b!))?a:b;
     const label=(u?:string)=>u?names.get(u)+" "+Math.max(0,score(u)):"Bye";
     lines.push(["Final","SF","QF","R16","R32"][rounds-round]+"   "+label(a)+"  /  "+label(b));
     next.push(day>=week+qualify+round&&Math.max(score(a),score(b))<0?undefined:winner);
   }
   if(day<week+qualify+round)return {lines,winner:undefined};
   bracket=next;
 }
 return {lines,winner:seeds.length>=2?bracket[0]:undefined};
}

export function seasonBoard(db:DatabaseSync,user:string,action:ClubAction|undefined,now:number):SeasonBoard{
 const day=Math.floor(now/DAY),week=day-(day+3)%7,season=new Date(now).toISOString().slice(0,7);
 const start=Date.parse(season+"-01T00:00:00Z");
 const profile=db.prepare("SELECT username,created_at FROM users WHERE id=?").get(user)!;
 const games=db.prepare(`SELECT played,win,delta,coalesce(given,0) given,coalesce(received,0) received,coalesce(finish,0) finish FROM ranked_games LEFT JOIN table_stats USING(match_id,user_id) WHERE user_id=? ORDER BY played,match_id`).all(user);
 const eligible=db.prepare("SELECT played,win FROM ranked_games JOIN daily_eligible USING(match_id,user_id) WHERE user_id=? AND played>=?").all(user,start);
 const xp=eligible.reduce((n,g)=>n+10+Number(g.win)*15,0);
 const career={games:games.length,wins:0,given:0,received:0,best:0,streak:0,fastest:0,regular:"—",escapes:0};
 for(const g of games){
   career.given+=Number(g.given);career.received+=Number(g.received);career.wins+=Number(g.win);
   career.streak=g.win?career.streak+1:0;career.best=Math.max(career.streak,career.best);
   if(g.finish){career.escapes++;career.fastest=Math.min(career.fastest||Infinity,Number(g.finish));}
 }
 const rival=db.prepare("SELECT username,count(*) n FROM ranked_games a JOIN ranked_games b ON a.match_id=b.match_id AND a.user_id<>b.user_id JOIN users ON b.user_id=users.id WHERE a.user_id=? GROUP BY b.user_id ORDER BY n DESC,username LIMIT 1").get(user);
 if(rival)career.regular=String(rival.username);
 const titles=[career.wins>=1?"First Crown":"",career.given>=10?"Thulla King":"",career.escapes>=10?"Escape Artist":"",career.best>=3?"Untouchable":""].filter(Boolean);
 if(action?.op==="refer"){
   const inviter=db.prepare("SELECT id,created_at FROM users WHERE username=? AND auth_provider='google'").get(String(action.code).trim().replace(/^@/,""));
   if(!inviter || inviter.id===user || Number(inviter.created_at)>=Number(profile.created_at) || now-Number(profile.created_at)>7*DAY || games.length || !db.prepare("INSERT OR IGNORE INTO sponsor VALUES(?,?,?)").run(user,String(inviter.id),now))throw Error("Use an older account’s code before your first ranked game, within seven days.");
 }
 if(action?.op==="report"){
   const target=db.prepare("SELECT id FROM users WHERE username=?").get(String(action.target).trim().replace(/^@/,""));
   if(!target || target.id===user || !["Name","Chat","Voice","Cheating"].includes(action.reason))throw Error("Check the username and reason.");
   if(!db.prepare("INSERT OR IGNORE INTO conduct VALUES(?,?,?,?)").run(user,String(target.id),action.reason,day).changes)throw Error("Already reported today.");
 }
 db.prepare("INSERT INTO club_visit VALUES(?,?,-1) ON CONFLICT(player) DO UPDATE SET return_day=CASE WHEN excluded.day-day>=7 THEN excluded.day ELSE return_day END,day=excluded.day WHERE day<>excluded.day").run(user,day);
 const back=db.prepare("SELECT return_day FROM club_visit WHERE player=?").get(user)?.return_day===day;
 const owned=new Set(db.prepare("SELECT item FROM collection WHERE player=?").all(user).map(r=>String(r.item)));
 const claimed=new Set(db.prepare("SELECT id FROM season_claim WHERE player=?").all(user).map(r=>String(r.id)));
 const prizes:SeasonBoard["prizes"]=[];
 const add=(id:string,name:string,amount:number,progress=1,target=1,item?:string)=>prizes.push({id,name,amount,progress:Math.min(progress,target),target,item,claimed:claimed.has(id)});
 const bonus="bonus-"+day;
 const unlocked=claimed.has("ticket-"+day);
 add("chest-"+day,"Lucky chest",0);add("spin-"+day,"Daily spin",0);
 if(claimed.has("video-"+day))add("bonus-video-"+day,"Video spin",0);
 if(unlocked)add(bonus,"Bonus spin",0);
 if(back)add("return-"+day,"Welcome back",80);
 const today=eligible.filter(r=>Number(r.played)>=day*DAY && r.win).length;
 add("double-"+day,"First ranked win today",30,today);
 const festival=new Intl.DateTimeFormat("en-US-u-ca-islamic-umalqura",{month:"numeric",timeZone:"UTC"}).format(now);
 const lunarDay=Number(new Intl.DateTimeFormat("en-US-u-ca-islamic-umalqura",{day:"numeric",timeZone:"UTC"}).format(now));
 const theme=festival==="9"?"Ramadan Nights":(festival==="10" && lunarDay<=3 || festival==="12" && lunarDay>=10 && lunarDay<=13)?"Eid Festival":season.endsWith("-12")?"Christmas Cup":season.endsWith("-01")?"New Year Rush":"Royal Circuit";
 add(season+theme,theme+" · 5 ranked games",90,eligible.length,5);
 [20,50,100,175,250].forEach((n,i)=>add("pass-"+season+"-"+n,"Royal Pass · "+n+" XP",i===4?120:(i+1)*20,xp,n,i===4?["imperial","phoenix","dragon","storm","nebula","reef"][Number(season.slice(-2))%6]:undefined));
 for(const kind of ["back","light","reactions"]){
   const set=royalCatalog.filter(i=>i.kind===kind);
   add("set-"+kind,"Complete · "+kind,150,set.filter(i=>owned.has(i.id)).length,set.length);
 }
 const refs=db.prepare("SELECT player FROM sponsor WHERE inviter=? AND (SELECT COUNT(*) FROM daily_eligible WHERE user_id=player)>=3 ORDER BY joined LIMIT 20").all(user);
 refs.forEach((r,i)=>add("ref-"+r.player,"Referral "+(i+1),75));
 const referred=!!db.prepare("SELECT 1 FROM sponsor WHERE player=?").get(user);
 if(referred)add("newcomer","Invited player",50,Number(db.prepare("SELECT count(*) n FROM daily_eligible WHERE user_id=?").get(user)?.n),3);
 if(cup(db,week-7,day).winner===user)add("cup-"+week,"Last week’s champion",300);
 let receipt:SeasonBoard["receipt"];
 if(action?.op==="prize"){
   const p=prizes.find(p=>p.id===action.id);
   if(!p || p.claimed || p.progress<p.target)throw Error("Prize unavailable");
   const amount=p.amount || drawTreasure(randomInt(1000));
   const chest=p.id.startsWith("chest-");
   const extraSpin=chest && randomInt(10)===0;
   if(extraSpin){
    db.prepare("INSERT INTO season_claim VALUES(?,?,0)").run(user,"ticket-"+day);
    add(bonus,"Bonus spin",0);
   }
   const pool=royalCatalog.filter(i=>!owned.has(i.id));
   const item=p.item || (chest && pool.length && randomInt(12)===0?pool[randomInt(pool.length)]!.id:undefined);
   db.prepare("INSERT INTO season_claim VALUES(?,?,?)").run(user,p.id,amount);
   db.prepare("UPDATE users SET coins=coins+? WHERE id=?").run(amount,user);
   if(item)db.prepare("INSERT OR IGNORE INTO collection VALUES(?,?,?,0)").run(user,item,royalCatalog.find(i=>i.id===item)!.kind);
   p.claimed=true;claimed.add(p.id);receipt={label:p.name,amount,item,extraSpin};
 }
 return {wheel:wheelAwards,season,festival:theme,career,titles,prizes,receipt,cup:cup(db,week,day).lines,trophies:[...claimed].filter(x=>x.startsWith("cup-")).length,xp,code:String(profile.username),referred};
}
