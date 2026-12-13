/** Render original textile and inlaid lacquer patterns at build time. No per-frame drawing. */
import {writeFileSync} from "node:fs";
import {deflateSync,crc32} from "node:zlib";
const w=1200,h=600;
const themes="casino royal crimson amethyst obsidian sapphire championship jungle platinum neon".split(" ");
const colors="165445 244577 722236 553468 2b3644 11516b 764521 244c34 4c6574 232355".split(" ");
const accents="edbc6e e3ba72 ffae77 efb0cf dbc792 92e5e9 ffe291 d4c170 d8edff 67f4ff".split(" ");
function rgb(s){return s.match(/../g).map(c=>parseInt(c,16))}
function u32(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(name,data){const body=Buffer.concat([Buffer.from(name),data]);return Buffer.concat([u32(data.length),body,u32(crc32(body))])}
const {sin,cos,abs,PI,exp,min,max,hypot,atan2}=Math;
const dist=(s,p)=>abs(s-p*Math.round(s/p));
const edge=(s,n=1)=>max(0,1-abs(s)/n);
for (const deco of [false,true]) for(const [i,theme] of themes.entries()){
  const data=Buffer.alloc((3*w+1)*h),base=rgb(colors[i]),gold=rgb(accents[i]);
  const pitch=64+i%4*8;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=min(x,w-x-1),b=min(y,h-y-1),d=min(a,b),r=hypot(a,b),phi=atan2(a,b);
    const noise=((Math.imul(x+417*y,1597334677)^Math.imul(y+3*x,3812015801))>>>25)/128;
    let light=.62+.14*cos(x*.025)+.26*exp(-((b-64)**2)/4800)+noise*.075;
    let metal=0;
    if(!deco){
      const u=dist(a+b*1.32,pitch),v=dist(a-b*1.32,pitch);
      const seam=min(u,v),pin=hypot(u,v);
      light*=.48+.5*(1-exp(-seam/7))+.16*edge(seam-3,2);
      metal=.10*edge(seam,1.4)+.65*edge(pin-3,1.6)+.85*edge(pin,2);
      const ring=abs(r-119);
      if(r<119) light*=.56;
      metal+=.56*edge(ring,2)+.35*edge(ring-6,1.5)+.40*edge(r-94-8*cos(16*phi),1.6);
      if(r<102) metal+=.18*edge(sin(12*phi),.14);
    }else{
      const dx=dist(a,200),dy=b%122,T=atan2(dx,125-dy),R=hypot(dx,125-dy);
      const form=i%5;
      const line=[R,dx+125-dy,max(dx,125-dy),R+11*cos(T*6),dx*.6+Math.ceil((125-dy)/14)*14][form];
      const ray=sin((10+i)*T);
      light*=.46+.29*abs(ray)+.22*cos(line*.17);
      metal=.42*edge(dist(line,32),1.6)+.24*edge(dist(line+5,32),1.1)+.29*edge(ray,.16);
      if(r<218){
        const facet=[r,a+b,max(a,b),r+14*cos(phi*8),max(a,b)+min(a,b)*.43][form];
        const fan=sin(phi*(14+i*2));
        light=.31+.46*abs(fan)+.16*cos(facet*.1);
        metal=.52*edge(fan,.12)+.83*edge(dist(facet,51),2)+.36*edge(dist(facet+7,51),1.5)+.6*edge(r-215,3);
      }
    }
    if(d<17){light=.21+.15*cos(d*.63);metal=.7*edge(d-6,2)+.45*edge(d-13,1.6)}
    const shine=.84+.17*sin(.044*(a+b))+.11*cos(.14*b);
    const pos=y*(3*w+1)+1+x*3;
    for(let k=0;k<3;k++)data[pos+k]=min(255,max(0,base[k]*light+metal*gold[k]*shine));
  }
  const file=(deco?"deco-":"simple-")+theme+".png";
  writeFileSync(new URL("../assets/"+file,import.meta.url),Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),chunk("IHDR",Buffer.concat([u32(w),u32(h),Buffer.from([8,2,0,0,0])])),chunk("IDAT",deflateSync(data)),chunk("IEND",Buffer.alloc(0))]));
}
