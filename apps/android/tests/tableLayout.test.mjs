import assert from "node:assert/strict";
import test from "node:test";

import { getSeatPlan } from "../src/game/seatLayout.ts";
import { getCompactTableLayout, getCompactTrickPoint } from "../src/game/tableLayout.ts";
import { dealFrame, dealTiming, seatFlight, DEAL_RUN_MS, getTablePhase, TABLE_CLEAR_HOLD_MS, TABLE_CLEAR_STAGGER_MS, TABLE_CLEAR_SWEEP_MS } from "../src/game/tableMotion.ts";
import { TRICK_REVEAL_MS } from "../../../packages/shared/src/constants.ts";

const phones = [
  [640, 360], [803, 360], [917, 411], [974, 540], [1204, 540], [1024, 600],
  // The same phone while transient system controls consume part of the view.
  [893, 387]
];

test("six-card cleanup finishes inside the server reveal window", () => {
  const latestCardFinish = TABLE_CLEAR_HOLD_MS + TABLE_CLEAR_STAGGER_MS * 5 + TABLE_CLEAR_SWEEP_MS;
  assert.ok(latestCardFinish < TRICK_REVEAL_MS, `${latestCardFinish}ms must fit inside ${TRICK_REVEAL_MS}ms`);
  assert.ok(TRICK_REVEAL_MS - latestCardFinish >= 500, "Leave enough time for the cleared table to settle");
});

test("the table reviews all cards for three seconds, clears, then releases the turn", () => {
  const state = { lastTrick: { resolvedAt: 1_000 } };
  assert.equal(TABLE_CLEAR_HOLD_MS, 3_000);
  assert.equal(getTablePhase(state, 1_000), "reviewing");
  assert.equal(getTablePhase(state, 3_999), "reviewing");
  assert.equal(getTablePhase(state, 4_000), "clearing");
  assert.equal(getTablePhase(state, 1_000 + TRICK_REVEAL_MS - 1), "clearing");
  assert.equal(getTablePhase(state, 1_000 + TRICK_REVEAL_MS), undefined);
});

test("a celebration keeps the table busy after cleanup until its own deadline", () => {
  const cleanupEndsAt = 1_000 + TRICK_REVEAL_MS;
  const state = {
    lastTrick: { resolvedAt: 1_000 },
    winCelebration: { endsAt: cleanupEndsAt + 500 }
  };
  assert.equal(getTablePhase(state, cleanupEndsAt - 1), "clearing");
  assert.equal(getTablePhase(state, cleanupEndsAt), "celebrating");
  assert.equal(getTablePhase(state, cleanupEndsAt + 500), undefined);
});

test("dealing releases the table at the exact deadline", () => {
  const state = { dealEndsAt: 3_000 };
  assert.equal(getTablePhase(state, 2_999), "dealing");
  assert.equal(getTablePhase(state, 3_000), undefined);
  assert.equal(getTablePhase({}, 3_000), undefined);
});

for (const [width, height] of phones) {
  for (let count = 2; count <= 6; count += 1) {
    test(`${count} players at ${width}x${height}: the complete trick clears the selected hand`, () => {
      const layout = getCompactTableLayout(width - 52, height - 94);
      const { local, opponents } = getSeatPlan(count);
      const cards = [local, ...opponents].map(({ slot }) => {
        const point = getCompactTrickPoint(slot, count, layout);
        return {
          left: point.x - layout.trickCardWidth / 2,
          right: point.x + layout.trickCardWidth / 2,
          top: point.y - layout.trickCardWidth * 0.7,
          bottom: point.y + layout.trickCardWidth * 0.7
        };
      });

      assert.ok(layout.trickCardWidth >= 30);
      assert.ok(Math.abs(layout.centerX - (width - 52) / 2) < 0.001);
      assert.ok(layout.handBottom <= layout.localSeatTop - 10);
      for (const [index, card] of cards.entries()) {
        assert.ok(card.left > 0 && card.right < width - 52);
        assert.ok(card.top >= 46 - 1e-6);
        assert.ok(card.bottom <= layout.handSafeTop - 7.9);
        for (const other of cards.slice(index + 1)) {
          const overlapX = Math.min(card.right, other.right) - Math.max(card.left, other.left);
          const overlapY = Math.min(card.bottom, other.bottom) - Math.max(card.top, other.top);
          assert.ok(overlapX <= 0 || overlapY <= 0, `Played cards overlap by ${overlapX}x${overlapY}`);
        }
      }
    });
  }
}

test("edge seats leave the phone action dock and tablet portraits clear", () => {
  for (const [width, height] of [[568,320], [640,360], [844,390], [985,414], [1024,700], [1180,760], [1366,1024]]) {
    const phone = height <= 600;
    const inset = Math.min(54, Math.max(24, width * 0.041)) + (phone ? 8 : 12) + 18;
    const feltWidth = width - 2 * inset;
    const feltHeight = height - (phone ? 102 : 240);
    const layout = getCompactTableLayout(feltWidth, feltHeight);
    for (let count = 2; count <= 6; count++) {
      const { local, opponents } = getSeatPlan(count, phone ? { viewportWidth: width, feltWidth } : undefined);
      if (phone) assert.ok(inset + local.x * feltWidth / 100 + 73 <= width - 229);
      assert.ok(opponents.every(seat => seat.y === 0 || seat.x === 0 || seat.x === 100));
      assert.ok(layout.trickTop - layout.trickCardWidth * 0.7 >= (phone ? 49 : 83));
      assert.ok(layout.trickBottom + layout.trickCardWidth * 0.7 <= layout.handSafeTop - 7);
      assert.ok(layout.trickCardWidth >= 22);
    }
  }
});

test("the loading window and flights fit inside the shared deal even on late mounts", () => {
  assert.deepEqual(dealTiming(3000, 0), {prepare:1000, elapsed:0, duration:2000});
  assert.deepEqual(dealTiming(3000, 2600), {prepare:0, elapsed:1600, duration:400});
  assert.equal(dealTiming(3000,3100).duration, 0);
  for (const seats of [2,3,4,5,6]) for (const passes of [2,3]) {
    for (let seat=0; seat<seats; seat++) {
      let flights=0, moving=false;
      for (let t=-10; t<=DEAL_RUN_MS; t+=5) {
        const v = seatFlight(t,seat,seats,passes);
        assert.ok(v>=0 && v<=1);
        const active = v>0 && v<1;
        if (active && !moving) flights++;
        moving=active;
      }
      assert.equal(flights,passes);
      assert.equal(moving,false);
    }
  }
});

test("premium flights show every card in round-robin order on the common deal clock",()=>{
 for(const seats of [4,5,6])for(const lanes of [2,6]){
  const total=lanes===6?52:seats*2;
  const seen=new Set();
  for(let ms=0;ms<DEAL_RUN_MS;ms+=16){
   for(let lane=0;lane<lanes;lane++){
    const {index,progress}=dealFrame(ms,lane,lanes,total);
    if(progress>0&&progress<1)seen.add(index);
   }
  }
  assert.deepEqual([...seen],Array.from({length:total},(_,i)=>i));
  for(let lane=0;lane<lanes;lane++){
   assert.equal(dealFrame(-1,lane,lanes,total).progress,0);
   assert.equal(dealFrame(DEAL_RUN_MS,lane,lanes,total).progress,1);
  }
 }
});
