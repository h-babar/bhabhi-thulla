export const RANK_TIERS=[
  {name:"Bronze",min:0,color:"#eda878"},
  {name:"Silver",min:500,color:"#cddced"},
  {name:"Gold",min:1500,color:"#ffcf69"},
  {name:"Platinum",min:3000,color:"#8be7dc"},
  {name:"Diamond",min:5000,color:"#7eceff"},
  {name:"Master",min:8000,color:"#c1a1ff"},
  {name:"Grandmaster",min:12000,color:"#fdacdd"},
  {name:"Royal Champion",min:18000,color:"#ff9971"}
] as const;
export function rankTier(points:number){
  return [...RANK_TIERS].reverse().find(t=>points>=t.min)??RANK_TIERS[0];
}
export type RankingScope="global"|"weekly"|"season"|"country";
export interface RankingEntry {
  username:string; place:number; games:number; wins:number; points:number; career:number; mine:boolean;
}
export interface RankedFinish {matchId:string; delta:number; career:number; before?:number; after?:number; promotion?:number}
export interface Rankings {
  scope:RankingScope; entries:RankingEntry[]; me?:RankingEntry; career:number;
  season:string; country?:string; prize:number;
}
export function rankedChange(position:number,lost:boolean,covered:boolean,left:boolean,size=4,repeated=false){

  const scale=size===6?[50,25,15,10,5,-30]:size===5?[40,20,10,5,-25]:[30,15,5,-20];
  return (lost?scale[scale.length-1]!:covered?0:scale[position-1]??0)-(left?(repeated?15:10):0);
}
export function worldTitle(place:number){
 return ["World Champion","Royal Challenger","Elite Champion"][place-1]??(place<=10?"World’s Elite":place<=50?"Legendary Player":place<=100?"Global Master":place<=500?"Royal Contender":place<=1000?"Rising Star":"");
}
export type WorldPlayer={id:string;username:string;country:string;friend:boolean;mine:boolean;world:number;local:number;place:number;movement:number;career:number;points:number;games:number;wins:number;lost:number;given:number;received:number;best:number;value:string;title:string;avatar:string};
export type WorldBoard={entries:WorldPlayer[];me?:WorldPlayer;total:number;weekly:number;monthly:number;history:string[]};
export {countries,flag} from "./regions.js";
