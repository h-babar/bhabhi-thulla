import type { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";

export function adminAllowed(user:{email?:string,email_verified?:boolean,firebase?:{sign_in_provider?:string}}){
  return user.email_verified===true && user.firebase?.sign_in_provider==="google.com" &&
    createHash("sha256").update(user.email?.trim().toLowerCase()??"").digest("hex")==="30128fd7a9e5a967cf0a8b520265cf96272bf7920688cb25761d3f52750658e4";
}

const day=86400000;
export class Operations {
  constructor(private db:DatabaseSync){
    db.exec(`
      CREATE TABLE IF NOT EXISTS tickets(
        id INTEGER PRIMARY KEY, owner TEXT NOT NULL, category TEXT NOT NULL,
        message TEXT NOT NULL, created INTEGER NOT NULL, status TEXT DEFAULT 'Open'
      );
      CREATE INDEX IF NOT EXISTS ticket_lookup ON tickets(owner,created);
      CREATE INDEX IF NOT EXISTS ledger_time ON coin_log(at);
      CREATE INDEX IF NOT EXISTS ranked_time ON ranked_games(played);
    `);
  }
  submit(owner:string,category:unknown,body:unknown,now=Date.now()){
    const message=typeof body==="string"?body.trim():"";
    if((category!=="Problem" && category!=="Feedback") || message.length<8 || message.length>1000)
      return "Choose a category and enter 8 to 1,000 characters.";
    const recent=this.db.prepare("SELECT message FROM tickets WHERE owner=? AND created>? LIMIT 5").all(owner,now-3600000);
    if(recent.length>=5)return "You can send five requests per hour. Please try later.";
    if(recent.some(row=>row.message===message))return "This message is already in your inbox.";
    this.db.prepare("INSERT INTO tickets(owner,category,message,created) VALUES(?,?,?,?)").run(owner,category,message,now);
  }
  history(owner:string){
    return this.db.prepare("SELECT id,category,message,created,status FROM tickets WHERE owner=? ORDER BY id DESC LIMIT 20").all(owner);
  }
  resolve(id:number){
    return Number.isSafeInteger(id) && this.db.prepare("UPDATE tickets SET status='Resolved' WHERE id=? AND status='Open'").run(id).changes===1;
  }
  dashboard(now=Date.now()){
    const since=now-day;
    const wallet=this.db.prepare("SELECT count(*) accounts,coalesce(sum(coins),0) coins FROM users").get();
    const flow=this.db.prepare(`SELECT total(max(delta,0)) credits,total(max(-delta,0)) debits FROM coin_log WHERE at>=?`).get(since);
    const tickets=this.db.prepare(`SELECT t.id,username,category,message,created,status FROM tickets t JOIN users u ON t.owner=u.id
      WHERE status='Open' ORDER BY t.id LIMIT 50`).all();
    const reports=this.db.prepare(`SELECT u.username,reason,count(distinct player) reporters,max(day)*86400000 created
      FROM conduct JOIN users u ON target=u.id GROUP BY target,reason ORDER BY created DESC,reporters DESC LIMIT 50`).all();
    // Evidence for manual review only. Neither a disconnect nor a streak proves abuse.
    const flags=this.db.prepare(`
      WITH recent AS (
        SELECT g.match_id,g.user_id,g.win,f.lost,f.departed FROM ranked_games g
        JOIN finishes f USING(match_id,user_id) WHERE g.played>=?
      ), pairs AS (
        SELECT w.user_id winner,l.user_id loser,count(*) games
        FROM recent w JOIN recent l ON w.match_id=l.match_id AND w.user_id<>l.user_id
        WHERE w.win=1 AND l.lost=1 GROUP BY w.user_id,l.user_id HAVING count(*)>=6
      ), gains AS (
        SELECT owner,total(delta) net FROM coin_log WHERE at>=? GROUP BY owner
      )
      SELECT u.username,'Repeated wins over '||v.username||' · '||games||' games · '||cast(coalesce(net,0) as int)||' net coins' evidence,
        CASE WHEN net>=500 THEN 'Possible coin farming' ELSE 'Suspicious pairing' END category
        FROM pairs JOIN users u ON winner=u.id JOIN users v ON loser=v.id LEFT JOIN gains ON owner=winner
      UNION ALL
      SELECT u.username,sum(lost)||' losses in '||count(*)||' games · '||sum(departed)||' departures','Possible deliberate losses'
        FROM recent JOIN users u ON u.id=user_id GROUP BY user_id
        HAVING sum(lost)>=6 AND sum(lost)>=count(*)*0.85 AND sum(departed)>=3
      UNION ALL
      SELECT u.username,count(*)||' credits in 10 minutes · '||sum(delta)||' coins','Unusual coin activity'
        FROM coin_log JOIN users u ON owner=u.id WHERE at>=? AND delta>0 GROUP BY owner
        HAVING count(*)>=12 AND sum(delta)>=1000 LIMIT 100
    `).all(since,since,now-600000);
    return {...wallet,...flow,tickets,reports,flags};
  }
}
