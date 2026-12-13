import assert from "node:assert/strict";
import test from "node:test";

import { pipLayout, CARD_ASPECT_RATIO, SELECTED_CARD_SCALE, getCardFaceGeometry, getHandFanGeometry, getRotatedCardBounds } from "../src/game/cardGeometry.ts";

test("every card size reserves complete art and mirrored corner indices", () => {
  for (let width = 36; width <= 100; width += 1) {
    for (const scale of [0.96, 1, 1.08, 1.12, 1.2]) {
      for (const rank of ["A", "10", "J", "Q", "K"]) {
        const face = getCardFaceGeometry(width, scale, rank);
        assert.ok(face.emblem.left >= width * 0.1);
        assert.ok(face.emblem.left + face.emblem.size <= width * 0.9);
        assert.ok(face.emblem.top > face.indexInset);
        assert.ok(face.emblem.top + face.emblem.size < face.height - face.indexInset);
        assert.ok(face.indexInset + face.indexWidth < width / 2);
        assert.ok(face.indexInset + face.indexHeight < face.height / 2);
        assert.ok(face.rankHeight >= face.rankSize * 1.14, "Rank ascent and descent need room on Android");
        assert.ok(face.indexSuitSize <= face.indexWidth);
      }
    }
  }
});

test("fans reserve the rightmost card's rotated and selected extent", () => {
  for (const compact of [true, false]) {
    for (let cardWidth = 36; cardWidth <= 100; cardWidth += 4) {
      for (const count of [1, 2, 6, 13, 26, 52]) {
        const availableWidth = 440;
        const fan = getHandFanGeometry(cardWidth, count, availableWidth, compact);
        const midpoint = (count - 1) / 2;
        assert.ok(fan.width <= availableWidth + 1e-6);
        for (let index = 0; index < count; index += 1) {
          const offset = (index - midpoint) / Math.max(midpoint, 1);
          const bounds = getRotatedCardBounds(cardWidth, offset * fan.maxRotation, SELECTED_CARD_SCALE);
          const left = fan.padding + index * fan.step - bounds.horizontalOverhang;
          const right = fan.padding + index * fan.step + cardWidth + bounds.horizontalOverhang;
          const bottom = fan.topPadding + Math.abs(offset) ** 1.7 * fan.arcHeight + cardWidth * CARD_ASPECT_RATIO + bounds.verticalOverhang;
          assert.ok(left >= 0, `Left card extent escaped at ${cardWidth}px / ${count} cards`);
          assert.ok(right <= fan.width, `Right card extent escaped at ${cardWidth}px / ${count} cards`);
          assert.ok(bottom <= fan.height, `Bottom card extent escaped at ${cardWidth}px / ${count} cards`);
        }
      }
    }
  }
});

test("traditional deck pips match the rank and never intersect one another or either corner column",()=>{
  for(let count=2;count<=10;count++){
    const marks=pipLayout(count);
    assert.equal(marks.length,count);
    marks.forEach(({x,y,size},i)=>{
      assert.ok(x-size/2>.324 && x+size/2<.676);
      assert.ok(y-size/2>0 && y+size/2<1.4);
      for(const other of marks.slice(0,i))assert.ok(Math.max(Math.abs(x-other.x),Math.abs(y-other.y))>=(size+other.size)/2);
    });
  }
});
