export const stakeRates:Record<number,readonly number[]>={
  2:[100,-100],3:[100,0,-100],4:[100,40,0,-100],
  5:[100,40,25,0,-100],6:[100,40,25,10,0,-100]
};
export function validStake(n:unknown):n is number{
 return typeof n==="number" && Number.isSafeInteger(n) && (n===0 || (n>=10 && n<=Math.floor(Number.MAX_SAFE_INTEGER/100)));
}
export function stakeReturn(amount:number,size:number,place:number){
 const rate=stakeRates[size]?.[place-1];
 if(!validStake(amount) || rate===undefined)throw Error("Invalid stake or placement");
 return amount+Math.floor(amount*rate/100);
}
export interface CoinEntry{at:number;kind:string;delta:number;balance:number;matchId:string|null;room:string|null}
export interface StakeSlip{matchId:string;room:string;amount:number;seats:number;place:number|null;returned:number|null;status:string;balance:number|null}
export interface CoinWallet{coins:number;reserved:number;transactions:CoinEntry[];slips:StakeSlip[]}
