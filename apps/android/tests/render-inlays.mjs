/** Render original textile and inlaid lacquer patterns at build time. No per-frame drawing. */
import {writeFileSync} from "node:fs";
import {deflateSync,crc32} from "node:zlib";
const w=960,h=480;
const themes="casino royal crimson amethyst obsidian sapphire championship jungle platinum neon".split(" ");
const colors="08524f 152d63 671733 462060 242330 075372 743619 114637 334357 251653".split(" ");
const accents="edbc6e e3ba72 ffae77 efb0cf dbc792 92e5e9 ffe291 d4c170 d8edff 67f4ff".split(" ");
function rgb(s){return s.match(/../g).map(c=>parseInt(c,16))}
function u32(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(name,data){const body=Buffer.concat([Buffer.from(name),data]);return Buffer.concat([u32(data.length),body,u32(crc32(body))])}
const {sin,cos,abs,PI,exp,min,max,hypot,atan2}=Math;
const dist=(s,p)=>abs(s-p*Math.round(s/p));
const edge=(s,n=1)=>max(0,1-abs(s)/n);

const glass="32c5a5 388eff ff5665 bc65ff a88763 16cdec ffa02e 76ca50 b6deff f133bf".split(" ");
// Inside each rail leave the central trick unpatterned. All engraving is baked at build time.
for(const [i,theme] of themes.entries()){
 const data=Buffer.alloc((3*w+1)*h),base=rgb(colors[i]),gold=rgb(accents[i]),gem=rgb(glass[i]);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=abs(x-w/2)/h*2,v=abs(y-h/2)/h*2;
   const r=hypot(max(0,u-1),v), d=1-r, a=atan2(v,u-1);
   const X=u-1.78,Y=v,R=hypot(X,Y),p=atan2(Y,X);
   const n=[11,8,6,5,12,7,16,4,9,10][i];
   const fade=min(1,max(0,(u-.42)*1.6+v*.6));
   const petal=abs(cos(p*n/2)), fan=abs(sin(a*n));
   const f=[
     R-.74*petal, dist(a,PI/8)-.11*dist(r,.32)*7,
     R-.55-.22*cos(6*p),dist(u+v,.34)-dist(u-v,.34),
     max(abs(X),Y)-.55, dist(hypot(X,Y+.1),.20)-.055*cos(7*p),
     sin(p*16)*R,abs(X)+Y-.54,dist(u,.35)+dist(v,.35)-.18,
     dist(v+.11*cos(9*u),.23)-.07
   ][i];
   const light=.44+.51*exp(-.6*u*u-1.65*v*v)+.065*cos(4*u+2*v);
   const facets=fade*(.09+.22*petal+.12*fan+.15*(f<0))*(.25+.75*min(1,r));
   const line=fade*(.43*edge(f,.012)+.3*edge(R-.76,.009)+.21*edge(R-.795,.006));
   const trim=.84*edge(d-.032,.009)+.47*edge(d-.051,.006)+.54*edge(d-.138,.007);
   const arc=u>1?a*16:PI*8+(1-u)*16;
   const mosaic=d>.056&&d<.124?edge(abs(d-.09)*13+dist(arc,1)-.425,.085):0;
   const pos=y*(3*w+1)+1+x*3;
   for(let k=0;k<3;k++)data[pos+k]=min(255,max(0,base[k]*light+gem[k]*facets+gold[k]*(line+trim+mosaic*.65)*(.85+.15*cos(u*13+v*8))));
 }
 const file="inlay-"+theme+".png";
 writeFileSync(new URL("../assets/"+file,import.meta.url),Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),chunk("IHDR",Buffer.concat([u32(w),u32(h),Buffer.from([8,2,0,0,0])])),chunk("IDAT",deflateSync(data)),chunk("IEND",Buffer.alloc(0))]));
}
