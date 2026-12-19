import type { PublicGameState } from "@getaway-cards/shared";

type Table=Pick<PublicGameState,"matchId"|"roomCode"|"round"|"status"|"players"|"escapeOrder"|"lastTrick"|"bhabhiId">;
export type Highlight={title:string; detail:string; icon:"fire"|"cards-playing"|"crown"|"shield-star"|"rocket-launch"};
type Stats={finishes:Map<string,Table["lastTrick"]>;pickupsBy:Map<string,Table["lastTrick"]>;replay?:Table["lastTrick"];final?:Table["lastTrick"];last?:string; tricks:number; pickups:number; biggest?:{count:number;from?:string;to:string};
  clears:Map<string,number>; given:Map<string,number>; received:Map<string,number>; firstAt?:number;
  finishedAt?:number; streak?:number; partial:boolean; round:number};

export function createHighlights(){
  const games=new Map<string,Stats>();
  let streak=0;
  const id=(table:Table)=>table.roomCode+"/"+table.matchId;
  function observe(table:Table,now:number){
    if(table.status==="lobby") return;
    const key=id(table);
    let stats=games.get(key);
    if(!stats || stats.round!==table.round){
      stats={finishes:new Map(),pickupsBy:new Map(),round:table.round,tricks:0,pickups:0,clears:new Map(),given:new Map(),received:new Map(),
        partial:!!table.lastTrick || table.escapeOrder.length>0 || table.status!=="playing"};
      games.set(key,stats);
      if(games.size>16) games.delete(games.keys().next().value!);
    }
    if(stats.finishedAt!==undefined) return;
    const trick=table.lastTrick;
    if(trick && stats.last!==trick.id){
      stats.final=trick;
      if(trick.hasThulla && (!stats.replay || stats.replay.cardCount<trick.cardCount))stats.replay=trick;
      stats.last=trick.id;
      stats.tricks++;
      if(trick.hasThulla && trick.pickedUpById){
        const from=trick.plays.find(play=>play.offSuit)?.playerId;
        const to=trick.pickedUpById;
        stats.pickups++;
        if((stats.pickupsBy.get(to)?.cardCount??0)<trick.cardCount)stats.pickupsBy.set(to,trick);
        stats.received.set(to,(stats.received.get(to)??0)+trick.cardCount);
        if(from && from!==to) stats.given.set(from,(stats.given.get(from)??0)+1);
        if(!stats.biggest || trick.cardCount>stats.biggest.count) stats.biggest={from,to,count:trick.cardCount};
      }else if(trick.cleared){
        stats.clears.set(trick.winnerId,(stats.clears.get(trick.winnerId)??0)+1);
      }
    }
    if(trick)for(const pid of table.escapeOrder)if(!stats.finishes.has(pid)&&trick.plays?.some(p=>p.playerId===pid))stats.finishes.set(pid,trick);
    if(table.escapeOrder.length && stats.firstAt===undefined && !stats.partial) stats.firstAt=stats.tricks;
    if(table.status==="game_over"){
      stats.finishedAt=now;
      const self=table.players.find(p=>p.isYou);
      if(self){
        streak=self.id===table.escapeOrder[0] && self.id!==table.bhabhiId ? streak+1:0;
        stats.streak=streak;
      }
    }
  }
  function read(table:Table){
    const stats=games.get(id(table));
    const highlights:Highlight[]=[];
    const name=(pid:string)=>table.players.find(p=>p.id===pid)?.username??"Player";
    const best=(values:Map<string,number>)=>[...values].sort((a,b)=>b[1]-a[1])[0];
    const first=table.escapeOrder[0];
    let recovery:Table["lastTrick"],resolution:Table["lastTrick"];
    if(stats){
      const big=stats.biggest;
      const king=best(stats.given);
      const clear=best(stats.clears);
      const comeback=best(new Map([...stats.received].filter(([pid])=>table.escapeOrder.includes(pid) && pid!==table.bhabhiId)));
      if(comeback){recovery=stats.pickupsBy.get(comeback[0]);resolution=stats.finishes.get(comeback[0])}
      if(big) highlights.push({icon:"fire",title:"Biggest Thulla",detail:(big.from && big.from!==big.to ? name(big.from)+" → ":"")+name(big.to)+" · "+big.count+" cards"});
      if(king) highlights.push({icon:"crown",title:"Thulla ace",detail:name(king[0])+" · "+king[1]+" given"});
      if(comeback) highlights.push({icon:"shield-star",title:"Comeback",detail:name(comeback[0])+" escaped after picking up "+comeback[1]+" cards"});
      if(clear) highlights.push({icon:"cards-playing",title:"Trick leader",detail:name(clear[0])+" · "+clear[1]+" cleared"});
      if(first && stats.firstAt) highlights.push({icon:"rocket-launch",title:"First escape",detail:name(first)+" · trick "+stats.firstAt});
    }
    return {fastest:first&&!stats?.partial?stats?.finishes.get(first):undefined,recovery,resolution,replay:stats?.replay,final:stats?.final,highlights,earnedAt:stats?.finishedAt,streak:stats?.streak??0,tricks:stats?.tricks??0,thullas:stats?.pickups??0,partial:stats?.partial??true};
  }
  return {observe,read,interrupt(table:Table){const stats=games.get(id(table));if(stats && !stats.finishedAt)stats.partial=true;},
    reset(){games.clear();streak=0;}};
}
