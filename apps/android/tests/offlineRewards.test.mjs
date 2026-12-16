import assert from "node:assert/strict";
import test from "node:test";
import { settleOffline, winProgress } from "../src/game/offlineRewards.ts";

const monday = Date.UTC(2026, 11, 7);
const day = 86400000;
const ids = ["a","b","c","d","e","f"];
function finish(matchId, id="a", seats=6) {
  const players = ids.slice(0,seats).map(player => ({id:player,isYou:id===player}));
  return {status:"game_over",roomCode:"OFFLINE",matchId,players,bhabhiId:players.at(-1).id,escapeOrder:ids.slice(0,seats-1)};
}
test("offline payouts follow finish order at every table size, with zero for Bhabhi",()=>{
  for(let n=2;n<=6;n++) for(let i=0;i<n;i++){
    const result=settleOffline(undefined,finish("m",ids[i],n),ids[i],monday);
    assert.equal(result?.coins??0,i===n-1?0:[40,25,15,10,5][i]);
    assert.equal(result?.dailyWins??0,i===0?1:0);
  }
});
test("no payout on replayed finish, abandoned table, online table or another identity",()=>{
  const table=finish("one");
  const saved=JSON.parse(JSON.stringify(settleOffline(undefined,table,"a",monday)));
  for(const update of [table,{...finish("next"),status:"playing"},{...finish("next"),roomCode:"ONLINE"},finish("next","b"),{...finish("next"),bhabhiId:"a"}])
    assert.equal(settleOffline(saved,update,"a",monday),saved);
});
test("first place bonuses stack once per milestone and reset by UTC day and Monday",()=>{
  let wallet;
  for(let i=1;i<=20;i++) wallet=settleOffline(wallet,finish(String(i)),"a",monday);
  assert.equal(wallet.coins,20*40+10+25+50+40+90+180);
  assert.equal(winProgress(wallet,monday+day).dailyWins,0);
  assert.equal(winProgress(wallet,monday+7*day-1).weeklyWins,20);
  assert.equal(winProgress(wallet,monday+7*day).weeklyWins,0);
  wallet=settleOffline(wallet,finish("new"),"a",monday+day*7);
  assert.equal(wallet.receipt.total,40);
  assert.equal(wallet.weeklyWins,1);
});

test("six-seat turbo doubles placement coins only and still gives the loser zero",()=>{
 const table={...finish("dash"),settings:{funMode:"turbo",turnSeconds:10}};
 assert.equal(settleOffline(undefined,table,"a",monday).receipt.base,80);
 assert.equal(settleOffline(undefined,{...table,...finish("small","a",4)},"a",monday).receipt.base,40);
 assert.equal(settleOffline(undefined,{...table,...finish("loss","f")},"f",monday),undefined);
});
