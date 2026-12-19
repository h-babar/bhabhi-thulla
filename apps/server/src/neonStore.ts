import {neon} from "@neondatabase/serverless";
import {randomUUID} from "node:crypto";
import type {DatabaseSync,SQLInputValue} from "node:sqlite";

type RecordImage={kind:string,pos:number,body:Record<string,SQLInputValue>|null};
export interface Storage {
  load():Promise<{revision:number,rows:RecordImage[]}>;
  commit(revision:number,token:string,batch:RecordImage[]):Promise<number>;
}

export function connectNeon(url:string):Storage {
  const parsed=new URL(url);
  if(!parsed.hostname.endsWith(".neon.tech") || parsed.username!=="thulla_server" ||
      !["postgresql:","postgres:"].includes(parsed.protocol))throw Error("Expected restricted Neon game connection");
  const sql=neon(url);
  const query=(text:string,params:unknown[]=[])=>sql.query(text,params,{fetchOptions:{signal:AbortSignal.timeout(12000)}});
  async function version(){
    const result=await query("SELECT revision FROM thulla.head WHERE singleton");
    const value=Number(result[0]?.revision);
    if(!Number.isSafeInteger(value)||value<0)throw Error("Invalid save revision");
    return value;
  }
  return {
    async load(){
      const revision=await version();
      const rows:RecordImage[]=[];
      while(true){
        const last=rows.at(-1);
        const page=await query("SELECT kind,pos,body FROM thulla.records WHERE (kind,pos)>($1,$2::bigint) ORDER BY kind,pos LIMIT 100",[last?.kind??"",last?.pos??0]);
        for(const row of page)rows.push({kind:row.kind,pos:Number(row.pos),body:row.body});
        if(page.length<100)break;
      }
      if(revision!==await version())throw Error("Save changed during recovery");
      // Claim this revision before opening the HTTP port. An old process cannot
      // overwrite a newer generation during a rolling deployment.
      const claimed=await this.commit(revision,randomUUID(),[]);
      if(claimed!==revision+1)throw Error("Cloud writer not ready");
      return {revision:claimed,rows};
    },
    async commit(revision,token,batch){
      const result=await query("SELECT thulla.commit_batch($1::bigint,$2::uuid,$3::jsonb) AS rev",[revision,token,JSON.stringify(batch)]);
      return Number(result[0]?.rev);
    }
  };
}

const quote=(name:string)=>'"'+name.replaceAll('"','""')+'"';

// SQLite executes the existing game rules in memory. Postgres holds the durable records.
// The temporary queue participates in every SQLite transaction, including rollbacks.
export class NeonStore {
  private db!:DatabaseSync;
  private revision=0;
  private inflight?:Promise<void>;
  private pending?:{token:string,batch:RecordImage[]};
  private failed=false;
  private saved?:number;
  private timer?:ReturnType<typeof setInterval>;
  private resume?:()=>void;
  constructor(private storage:Storage){}
  async prepare(){
    const {revision,rows}=await this.storage.load();
    this.revision=revision;
    return (db:DatabaseSync)=>{
      this.db=db;
      const tables=new Map<string,string[]>();
      for(const {name} of db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()){
        const table=String(name);
        if(!/^\w+$/.test(table))throw Error("Invalid table");
        tables.set(table,db.prepare("SELECT name FROM pragma_table_info(?)").all(table).map(r=>String(r.name)));
      }
      db.exec("PRAGMA foreign_keys=OFF; PRAGMA recursive_triggers=ON; BEGIN");
      try{
        // Start with a fresh schema only. Schema-owned achievements are seeded by the build.
        for(const row of rows){
          const cols=tables.get(row.kind);
          const body=row.body;
          if(!cols || !body || !Number.isSafeInteger(row.pos))throw Error("Invalid cloud record");
          const keys=Object.keys(body);
          if(!keys.length || keys.some(k=>!cols.includes(k)))throw Error("Unknown saved column");
          const fields=["rowid",...keys];
          db.prepare("INSERT INTO "+quote(row.kind)+" ("+fields.map(quote).join(",")+") VALUES ("+fields.map(()=>"?").join(",")+")")
            .run(row.pos,...keys.map(k=>body[k]!));
        }
        if(db.prepare("PRAGMA foreign_key_check").get())throw Error("Invalid saved relationships");
        db.exec("COMMIT; PRAGMA foreign_keys=ON");
      }catch(error){db.exec("ROLLBACK");throw error}
      db.exec("CREATE TEMP TABLE dirty(kind TEXT,pos INTEGER,PRIMARY KEY(kind,pos))");
      for(const [kind] of tables){
        if(kind==='achievements')continue;
        for(const op of ["INSERT","UPDATE","DELETE"]){
          const refs=op==="INSERT"?["NEW"]:op==="DELETE"?["OLD"]:["NEW","OLD"];
          db.exec("CREATE TEMP TRIGGER track_"+kind+"_"+op+" AFTER "+op+" ON "+quote(kind)+" BEGIN "+
            refs.map(ref=>"INSERT INTO dirty VALUES('"+kind+"',"+ref+".rowid) ON CONFLICT DO NOTHING;").join(" ")+" END;");
        }
      }
    };
  }
  private collect(){
    const batch:RecordImage[]=[];
    for(const row of this.db.prepare("SELECT kind,pos FROM dirty").all()){
      const kind=String(row.kind),pos=Number(row.pos);
      const body=this.db.prepare("SELECT * FROM "+quote(kind)+" WHERE rowid=?").get(pos)??null;
      batch.push({kind,pos,body});
    }
    if(batch.length)this.db.exec("DELETE FROM dirty");
    return batch;
  }
  private async drain(){
    for(;;){
      if(!this.pending){
        const batch=this.collect();
        if(!batch.length)return;
        this.pending={batch,token:randomUUID()};
      }
      const next=await this.storage.commit(this.revision,this.pending.token,this.pending.batch);
      if(next!==this.revision+1)throw Error("Unexpected revision");
      this.revision=next;
      this.saved=Date.now();
      this.pending=undefined;
    }
  }
  flush(){
    if(!this.inflight){
      this.inflight=this.drain().then(()=>{
        if(this.failed){this.failed=false;this.resume?.()}
      }).catch(()=>{
        if(!this.failed)console.error("Cloud save unavailable. Waiting for recovery.");
        this.failed=true;
        throw Error("Cloud save unavailable");
      }).finally(()=>{this.inflight=undefined});
    }
    return this.inflight;
  }
  async barrier(){
    do{await this.flush()}while(this.pending || this.db.prepare("SELECT 1 FROM dirty LIMIT 1").get());
  }
  start(resume:()=>void){
    this.resume=resume;
    let tick=0;
    this.timer=setInterval(()=>{
      if(!this.failed || ++tick%20===0)void this.flush().catch(()=>{});
    },250);
  }
  get unavailable(){return this.failed}
  status(){return {state:this.failed?"retrying":this.pending?"saving":"ready",revision:this.revision,saved:this.saved}}
  async stop(){clearInterval(this.timer);await this.barrier()}
}
