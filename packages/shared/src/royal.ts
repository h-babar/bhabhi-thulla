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
  {id:"phoenix",kind:"back",name:"Phoenix Rising",price:350,color:"#ffbb66",base:"#b52615"},
  {id:"dragon",kind:"back",name:"Jade Dragon",price:350,color:"#adff91",base:"#006049"},
  {id:"storm",kind:"back",name:"Lightning Crown",price:350,color:"#bbddff",base:"#2957b0"},
  {id:"nebula",kind:"back",name:"Galaxy Spiral",price:350,color:"#e1afff",base:"#6321a2"},
  {id:"reef",kind:"back",name:"Coral Kingdom",price:350,color:"#7bf5ff",base:"#006299"},
  {id:"imperial",kind:"back",name:"Imperial Gold",price:350,color:"#ffe694",base:"#996006"},
  {id:"solar-frame",kind:"frame",name:"Sun King",price:0,color:"#ffe495",base:"#8c4a27"},
  {id:"pearl-table",kind:"table",name:"Pearl Inlay",price:0,color:"#84ffe8",base:"#145252"},
  {id:"nova-aura",kind:"aura",name:"Starfire",price:0,color:"#ffb5df",base:"#642051"},
  {id:"party",kind:"reactions",name:"Encore",price:120,color:"#ffbffa",base:"#512894",icons:["🎉","🪩","🕺","🎤","🎸","🎆"]}
] as const;
export type SeasonAction={op:"prize";id:string}|{op:"refer";code:string}|{op:"report";target:string;reason:string};
export const wheelAwards=[25,150,50,500,75,2000,100,750] as const;
export const wheelOdds=[34,6,28,2,17,0.2,12,0.8] as const;
export function drawTreasure(ticket:number){
 if(!Number.isInteger(ticket)||ticket<0||ticket>=1000)throw Error("Invalid prize draw");
 let threshold=0;
 for(const [i,weight] of wheelOdds.entries()){
  threshold+=Math.round(weight*10);
  if(ticket<threshold)return wheelAwards[i]!;
 }
 throw Error("Incomplete prize pool");
}
export interface SeasonBoard{
  wheel?:readonly number[];

  season:string;festival:string;xp:number;code:string;referred:boolean;
  career:{games:number;wins:number;given:number;received:number;best:number;streak:number;fastest:number;regular:string;escapes:number};
  titles:string[];cup:string[];trophies:number;
  prizes:{id:string;name:string;amount:number;progress:number;target:number;claimed:boolean;item?:string}[];
  receipt?:{label:string;amount:number;item?:string;extraSpin?:boolean};
}
export const journeyLevels=["Rookie","Apprentice","Card Scout","Challenger","Strategist","Expert","Ace","Master","Grandmaster","Royal Legend"] as const;
export type JourneyAction={op:"journey";task:"read"|"level"|"vault"|"pack"|"showcase"|"cup"|"crest"|"mission"|"gift";ids?:string[];size?:number;key?:string};
export type Journey={
 level:number;xp:number;prestige:number;next:number;milestone:number;showcase:string[];
 weeks:{games:number;wins:number}[];rivals:{name:string;wins:number;losses:number}[];
 vault:number;ready:number;gift:number;packLeft:number;packs:number;
 cups:{size:number;lines:string[];claim:boolean;prize:number}[];
 trophies:string[];crests:string[];season:string;crestReady:boolean;required:number;
 missions:{key:string;label:string;count:number;target:number;amount:number;claimed:boolean}[];
 receipt?:{label:string;amount:number;item?:string}
};
export type ClubAction = JourneyAction | SeasonAction | {op:"create"|"add";name?:string;group?:string;ids:string[]}
 | {op:"accept"|"leave";group:string}
 | {op:"buy"|"equip"|"claim";id:string};
export interface Club {
  journey?:Journey;
  seasonBoard?:SeasonBoard;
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
