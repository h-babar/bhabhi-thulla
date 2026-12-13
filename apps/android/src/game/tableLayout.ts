import type { SeatSlot } from "./seatLayout";

export interface CompactTableLayout {
  handCardWidth: number;
  handTop: number;
  handSafeTop: number;
  handBottom: number;
  localSeatTop: number;
  trickCardWidth: number;
  trickTop: number;
  trickBottom: number;
  columnStep: number;
  centerX: number;
}

// All coordinates use the felt's content box, not physical screen pixels.
// Reserve the bottom-centre seat and the selected hand's lift before fitting the trick.
export function getCompactTableLayout(width: number, height: number): CompactTableLayout {
  const handCardWidth = Math.max(32, Math.min(98, height * 0.15, width * 0.083));
  const localSeatTop = height - 19;
  const handBottom = localSeatTop - (height >= 360 ? 24 : 10);
  const handTop = handBottom - handCardWidth * 1.4 - 6;
  const handSafeTop = handTop - Math.max(8, handCardWidth * 0.14) - 4;
  const safeTop = height >= 360 ? 84 : 50;
  const safeBottom = handSafeTop - (height > 360 ? 18 : 8);
  const rowGap = height < 240 ? 5 : 8;
  const trickCardWidth = Math.min(96, width * 0.105, (safeBottom - safeTop - rowGap) / 2.8);
  const cardHeight = trickCardWidth * 1.4;
  const blockTop = safeTop + (safeBottom - safeTop - (cardHeight * 2 + rowGap)) / 2;

  return {
    handCardWidth,
    handTop,
    handSafeTop,
    handBottom,
    localSeatTop,
    trickCardWidth,
    trickTop: blockTop + cardHeight / 2,
    trickBottom: blockTop + cardHeight * 1.5 + rowGap,
    columnStep: trickCardWidth + 10,
    centerX: width / 2
  };
}

export function getCompactTrickPoint(slot: SeatSlot, playerCount: number, layout: CompactTableLayout): { x: number; y: number } {
  const { centerX, columnStep, trickTop, trickBottom } = layout;
  const sideColumns = playerCount >= 6 ? 2 : playerCount === 5 ? 1.5 : 1;
  const topColumns = playerCount >= 6 ? 1 : 0.5;
  switch (slot) {
    case "topLeft": return { x: centerX - columnStep * topColumns, y: trickTop };
    case "topCenter": return { x: centerX, y: trickTop };
    case "topRight": return { x: centerX + columnStep * topColumns, y: trickTop };
    case "left": return { x: centerX - columnStep * sideColumns, y: (trickTop + trickBottom) / 2 };
    case "right": return { x: centerX + columnStep * sideColumns, y: (trickTop + trickBottom) / 2 };
    case "bottomLeft": return { x: centerX - columnStep, y: trickBottom };
    case "bottomRight": return { x: centerX + columnStep, y: trickBottom };
    default: return { x: centerX, y: trickBottom };
  }
}
