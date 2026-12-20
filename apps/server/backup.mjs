import {neon} from '@neondatabase/serverless';
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {readFileSync,writeFileSync,readdirSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {GameDatabase} from './dist/db.js';
import {NeonStore} from './dist/neonStore.js';
async function backup(){
 const folder=join(process.env.LOCALAPPDATA,'ThullaPrivate');
 const [url,keyText]=readFileSync(0,'utf8').trim().split('|');
 const key=Buffer.from(keyText,'base64');
 if(key.length!==32||new URL(url).username!=='thulla_backup'||!new URL(url).hostname.endsWith('.neon.tech'))throw Error();
 const sql=neon(url);
 const head=async()=>Number((await sql`select revision from thulla.head`)[0].revision);
 const revision=await head();
 const rows=[];
 for(;;){
  const last=rows.at(-1);
  const page=await sql`select kind,pos,body from thulla.records where (kind,pos)>(${last?.kind??''},${last?.pos??0}::bigint) order by kind,pos limit 100`;
  for(const r of page)rows.push({...r,pos:Number(r.pos)});
  if(page.length<100)break;
 }
 if(!Number.isSafeInteger(revision)||revision!==await head())throw Error();
 const iv=randomBytes(12);
 const cipher=createCipheriv('aes-256-gcm',key,iv);
 const data=Buffer.concat([cipher.update(gzipSync(JSON.stringify({revision,rows}))),cipher.final()]);
 const file=join(folder,"thulla-"+new Date().toISOString().replace(/[:.]/g,"-")+".gcm");
 writeFileSync(file,Buffer.concat([iv,cipher.getAuthTag(),data]),{flag:"wx"});
 const bytes=readFileSync(file);
 const dec=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
 dec.setAuthTag(bytes.subarray(12,28));
 const restored=JSON.parse(gunzipSync(Buffer.concat([dec.update(bytes.subarray(28)),dec.final()])));
 if(restored.revision!==revision||restored.rows.length!==rows.length)throw Error();
 const store=new NeonStore({load:async()=>restored});
 const db=new GameDatabase(':memory:',await store.prepare());
 db.close();
 const archives=readdirSync(folder).filter(f=>/^thulla-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z\.gcm$/.test(f)).sort();
 for(const expired of archives.slice(0,-14))unlinkSync(join(folder,expired));
 console.log('Backup verified',revision,rows.length);
}
backup().catch(()=>{console.error('Encrypted backup unavailable or inconsistent. Retry when writes pause.');process.exitCode=1});
