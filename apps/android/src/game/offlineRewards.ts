export interface OfflineWallet {
  doubled?:string[];
  coins: number;
  day: number;
  week: number;
  dailyWins: number;
  weeklyWins: number;
  history?:{at:number;matchId:string;delta:number;balance:number}[];
  receipt: { lucky?:number;matchId: string; place: number; base: number; daily: number; weekly: number; total: number };
}
export const dailyTargets = [[2, 10], [4, 25], [6, 50]] as const;
export const weeklyTargets = [[5, 40], [12, 90], [20, 180]] as const;

export function winProgress(wallet: OfflineWallet | undefined, now: number) {
  const day = Math.floor(now / 86400000);
  const week = Math.floor((day + 3) / 7); // Monday UTC
  return { day, week, dailyWins: wallet?.day === day ? wallet.dailyWins : 0,
    weeklyWins: wallet?.week === week ? wallet.weeklyWins : 0 };
}

interface Finish {
  luckySeatId?:string;
  settings?:{funMode?:string;turnSeconds?:number};
  matchId: string; status: string; roomCode: string; bhabhiId?: string;
  escapeOrder: string[]; players: { id: string; isYou?: boolean }[];
}
export function settleOffline(wallet: OfflineWallet | undefined, table: Finish, id: string, now: number): OfflineWallet | undefined {
  if (table.status !== "game_over" || table.roomCode !== "OFFLINE" || !table.bhabhiId ||
      !table.matchId || wallet?.receipt.matchId === table.matchId ||
      !table.players.some(p => p.id === id && p.isYou)) return wallet;
  const lost=id===table.bhabhiId;
  const place=lost?table.players.length:table.escapeOrder.indexOf(id)+1;
  if(!place || (!lost && place>=table.players.length) || (lost && table.escapeOrder.includes(id)) || wallet?.history?.some(r=>r.matchId===table.matchId))return wallet;
  const base=lost?-Math.min(50,wallet?.coins??0):[100,50,25,10,5][place-1]!;
  const progress = winProgress(wallet, now);
  let daily = 0, weekly = 0;
  if (place === 1) {
    progress.dailyWins++;
    progress.weeklyWins++;
    daily = dailyTargets.find(([n]) => n === progress.dailyWins)?.[1] ?? 0;
    weekly = weeklyTargets.find(([n]) => n === progress.weeklyWins)?.[1] ?? 0;
  }
  const lucky=table.luckySeatId===id&&!lost&&place<=Math.floor(table.players.length/2)?25:0;
  const total = base + daily + weekly + lucky;
  const coins=(wallet?.coins??0)+total;
  return { ...progress, doubled:wallet?.doubled, coins,history:[{at:now,matchId:table.matchId,delta:total,balance:coins},...(wallet?.history??[])].slice(0,200),
    receipt: { matchId: table.matchId, place, base, daily, weekly, total,...(lucky?{lucky}:{}) } };
}
