export const RANK_TIERS=[
  {name:"Bronze",min:0,color:"#eda878"},
  {name:"Silver",min:500,color:"#cddced"},
  {name:"Gold",min:1000,color:"#ffcf69"},
  {name:"Platinum",min:2000,color:"#8be7dc"},
  {name:"Diamond",min:3500,color:"#7eceff"},
  {name:"Master",min:5000,color:"#c1a1ff"},
  {name:"Royal Champion",min:7500,color:"#ff9971"}
] as const;
export function rankTier(points:number){
  return [...RANK_TIERS].reverse().find(t=>points>=t.min)??RANK_TIERS[0];
}
export type RankingScope="global"|"weekly"|"season"|"country";
export interface RankingEntry {
  username:string; place:number; games:number; wins:number; points:number; career:number; mine:boolean;
}
export interface RankedFinish {matchId:string; delta:number; career:number}
export interface Rankings {
  scope:RankingScope; entries:RankingEntry[]; me?:RankingEntry; career:number;
  season:string; country?:string; prize:number;
}
export function rankedChange(position:number,lost:boolean,covered:boolean,left:boolean){
  const score=lost?-20:covered?0:position===1?100:position===2?50:25;
  return score-(left?5:0);
}
