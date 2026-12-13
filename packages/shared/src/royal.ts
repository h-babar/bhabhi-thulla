export const royalCatalog = [
  {id:"lagoon",kind:"back",name:"Peacock Court",price:90,color:"#64ffdc",base:"#086265"},
  {id:"opal",kind:"back",name:"Midnight Opal",price:140,color:"#f6ccff",base:"#64349c"},
  {id:"sun",kind:"back",name:"Sun Dynasty",price:220,color:"#ffdf83",base:"#ad4020"},
  {id:"ice",kind:"light",name:"Glacier",price:70,color:"#90fcff",base:"#146596"},
  {id:"rose",kind:"light",name:"Wild Rose",price:110,color:"#ff69aa",base:"#92144a"},
  {id:"feast",kind:"reactions",name:"Royal Feast",price:85,color:"#ffdb88",base:"#8d4322",icons:["👑","🥂","🍰","🍇","🍕","🎁"]},
  {id:"monarch",kind:"back",name:"Crimson Monarch",price:160,color:"#ffd09a",base:"#a0163f"},
  {id:"eclipse",kind:"back",name:"Solar Eclipse",price:210,color:"#ffbe54",base:"#342049"},
  {id:"lotus",kind:"back",name:"Lotus Garden",price:140,color:"#ffc5ec",base:"#006859"},
  {id:"sapphire",kind:"back",name:"Sapphire Vault",price:185,color:"#8fe8ff",base:"#1845a2"},
  {id:"lime",kind:"light",name:"Firefly",price:60,color:"#baff26",base:"#427523"},
  {id:"lilac",kind:"light",name:"Amethyst Mist",price:95,color:"#c490ff",base:"#643295"},
  {id:"amber",kind:"light",name:"Molten Gold",price:120,color:"#ff9822",base:"#a64519"},
  {id:"arctic",kind:"reactions",name:"Polar Club",price:75,color:"#a9edff",base:"#18527b",icons:["🐧","❄️","🧊","⛄","🐻‍❄️","🏔️"]},
  {id:"jungle",kind:"reactions",name:"Wild Table",price:100,color:"#d8ff8b",base:"#28613c",icons:["🦁","🐒","🐯","🦜","🐍","🐘"]},
  {id:"cosmos",kind:"reactions",name:"Orbit Crew",price:130,color:"#eeb2ff",base:"#482974",icons:["🚀","🪐","👽","🌍","☄️","🌟"]},
  {id:"party",kind:"reactions",name:"Encore",price:120,color:"#ffbffa",base:"#512894",icons:["🎉","🪩","🕺","🎤","🎸","🎆"]}
] as const;
export type ClubAction = {op:"create"|"add";name?:string;group?:string;ids:string[]}
 | {op:"accept"|"leave";group:string}
 | {op:"buy"|"equip"|"claim";id:string};
export interface Club {
  day:number;coins:number;owned:string[];active:string[];
  groups:{id:string;name:string;owner:string;pending:boolean;members:{id:string;name:string;pending:boolean}[]}[];
  goals:{id:string;name:string;count:number;target:number;reward:number;claimed:boolean}[];
}
export function dailyGoals(day:number, games:number, positive:number, wins:number, claimed:string[]){
  const target=2+day%2;
  const tasks=[
    {id:"first",name:"Finish a ranked game",count:games,target:1,reward:15},
    {id:"run",name:"Finish ranked games",count:games,target,reward:target*15},
    {id:"podium",name:day%2?"Gain rating in a game":"Win a ranked game",count:day%2?positive:wins,target:1,reward:day%2?30:50}
  ];
  tasks.push({id:"chest",name:"Daily treasure",count:tasks.filter(t=>claimed.includes(t.id)).length,target:3,reward:50+10*(day%5)});
  return tasks.map(t=>({...t,count:Math.min(t.target,t.count),claimed:claimed.includes(t.id)}));
}
