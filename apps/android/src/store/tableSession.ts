import { create } from "zustand";
import type { ActiveGameSummary, ActiveGameResponse } from "@getaway-cards/shared";
import { useNativeAuthStore as auth } from "./authStore";
import { listTables, useNativeGameStore as game } from "./gameStore";

type Result = NonNullable<ActiveGameResponse["receipts"]>[number];
const started = Date.now();
const owner = () => auth.getState().profile?.id ?? auth.getState().guest?.id;
export const useTables = create<{games:ActiveGameSummary[]; results:Result[]}>(()=>({games:[],results:[]}));
auth.subscribe((s,old)=>{
  if ((s.profile?.id ?? s.guest?.id)!==(old.profile?.id ?? old.guest?.id)) useTables.setState({games:[],results:[]});
});
game.subscribe(({roomState:t,localMatch},prev)=>{
  if (!t || t.status!=="game_over" || prev.roomState?.status==="game_over" || !t.players.some(p=>p.isYou)) return;
  const name=(id?:string)=>t.players.find(p=>p.id===id)?.username ?? "Unknown";
  const result={matchId:t.matchId,roomCode:localMatch?"Offline":t.roomCode,finished:Date.now(),cost:0,
    summary:"Winner "+name(t.championId)+" / Bhabhi "+name(t.bhabhiId)};
  useTables.setState(s=>({results:[result,...s.results.filter(r=>r.matchId!==t.matchId)]}));
});

let pending=false;
export async function refreshTables(){
  const id=owner();
  if(!id || pending) return;
  pending=true;
  try {
    const data=await listTables();
    if (!data.ok || !data.games || owner()!==id) return;
    const receipts=data.receipts ?? [];
    const {profile,guest,paidFees,offlineWallets}=auth.getState();
    if (profile && data.coins!=null && profile.coins!==data.coins) auth.setState({profile:{...profile,coins:data.coins}});
    if(!profile && guest){
      const paid={...paidFees};
      let fee=0;
      for(const r of receipts){
        const key=id+"/"+r.matchId;
        if(r.cost>(paid[key]??0)){fee+=r.cost-(paid[key]??0);paid[key]=r.cost;}
      }
      const wallet=offlineWallets[id];
      if(fee) auth.setState({paidFees:paid,guest:{...guest,coins:Math.max(0,guest.coins-fee)},
        offlineWallets:wallet && fee>guest.coins ? {...offlineWallets,[id]:{...wallet,coins:Math.max(0,wallet.coins-fee+guest.coins)}}:offlineWallets});
    }
    const previous=useTables.getState();
    const results=new Map(previous.results.map(r=>[r.matchId,r]));
    for(const r of receipts) if(r.finished && (r.finished>=started || results.has(r.matchId) || previous.games.some(g=>g.matchId===r.matchId))) results.set(r.matchId,r);
    useTables.setState({games:data.games,results:[...results.values()].sort((a,b)=>b.finished-a.finished)});
    const away=game.getState().awaySeat;
    if(away && receipts.some(r=>r.finished && r.matchId===away.matchId)) game.setState({awaySeat:undefined,activeGame:undefined});
  } catch { /* Keep the last snapshot while reconnecting. */ }
  finally {pending=false;}
}
