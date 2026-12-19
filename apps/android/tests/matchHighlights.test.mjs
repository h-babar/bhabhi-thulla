import test from "node:test";
import assert from "node:assert/strict";
import {createHighlights} from "../src/game/matchHighlights.ts";

const players=[{id:"a",username:"Ada",isYou:true},{id:"b",username:"Bea"},{id:"c",username:"Cal"}];
const table={matchId:"one",roomCode:"A",round:1,status:"playing",players,escapeOrder:[]};
const thulla={id:"pickup",plays:[{playerId:"b",offSuit:true}],cardCount:3,pickedUpById:"a",hasThulla:true};
const end={...table,status:"game_over",escapeOrder:["a","b"],bhabhiId:"c",lastTrick:{id:"end",cleared:true,winnerId:"b"}};
test("duplicate states and trick removal never double count awards",()=>{
  const log=createHighlights();
  log.observe(table,1);
  log.observe({...table,lastTrick:thulla},2);
  log.observe(table,3);
  log.observe({...table,lastTrick:thulla},4);
  log.observe(end,5);
  log.observe(end,6);
  const result=log.read(end);
  assert.equal(result.tricks,2);
  assert.equal(result.thullas,1);
  assert.equal(result.earnedAt,5);
  assert.equal(result.streak,1);
  assert.ok(result.highlights.some(row=>row.detail==="Bea → Ada · 3 cards"));
  assert.ok(result.highlights.some(row=>row.detail==="Ada escaped after picking up 3 cards"));
  assert.ok(result.highlights.some(row=>row.detail==="Ada · trick 2"));
});
test("streaks track only seated first finishes and reset across accounts",()=>{
  const log=createHighlights();
  log.observe(end,1);
  log.observe({...end,matchId:"two",players:[]},2);
  log.observe({...end,matchId:"three"},3);
  assert.equal(log.read({...table,matchId:"three"}).streak,2);
  log.observe({...end,matchId:"four",escapeOrder:["b","a"]},4);
  assert.equal(log.read({...table,matchId:"four"}).streak,0);
  log.reset();
  assert.equal(log.read(end).tricks,0);
});
test("partial games label missing turns and do not give timeout Thullas to an opponent",()=>{
  const log=createHighlights();
  log.observe({...table,lastTrick:{...thulla,plays:[]}},1);
  log.interrupt(table);
  log.observe(end,2);
  const result=log.read(end);
  assert.equal(result.partial,true);
  assert.equal(result.highlights.some(row=>["First escape","Thulla ace"].includes(row.title)),false);
});

test("replay links the biggest pickup to the eventual escape",()=>{
 const log=createHighlights();
 log.observe(table,0);
 log.observe({...table,lastTrick:thulla},1);
 const result={...end,lastTrick:{...end.lastTrick,plays:[{playerId:"a"}]}};
 log.observe(result,2);
 const clips=log.read(result);
 assert.equal(clips.fastest.id,"end");
 assert.equal(clips.recovery.id,"pickup");
 assert.equal(clips.resolution.id,"end");
});
