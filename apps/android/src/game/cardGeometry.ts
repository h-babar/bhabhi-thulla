export const CARD_ASPECT_RATIO = 1.4;
export const SELECTED_CARD_SCALE = 1.03;

/** Explicit image and index boxes keep suit artwork independent of font metrics. */
export function getCardFaceGeometry(width: number, indexScale = 1, rank = "A") {
  const scale = Math.min(1.2, Math.max(0.9, indexScale));
  const rankSize = width * (rank === "10" ? 0.208 : 0.246) * scale;
  const rankHeight = rankSize * 1.15;
  const indexWidth = width * 0.282;
  const indexSuitSize = width * 0.19 * scale;
  const indexGap = width * 0.005;
  const indexInset = width * 0.042;
  const indexHeight = rankHeight + indexGap + indexSuitSize;
  const emblemSize = width * (rank === "A" ? 0.73 : 0.64);

  return {
    width,
    height: width * CARD_ASPECT_RATIO,
    radius: Math.max(4, width * 0.075),
    indexInset,
    indexWidth,
    indexHeight,
    rankSize,
    rankHeight,
    indexGap,
    indexSuitSize,
    emblem: {
      left: (width - emblemSize) / 2,
      top: (width * CARD_ASPECT_RATIO - emblemSize) / 2,
      size: emblemSize
    }
  };
}

export function getRotatedCardBounds(width: number, rotation: number, scale = 1) {
  const radians = Math.abs(rotation) * Math.PI / 180;
  const height = width * CARD_ASPECT_RATIO;
  const rotatedWidth = scale * (width * Math.cos(radians) + height * Math.sin(radians));
  const rotatedHeight = scale * (height * Math.cos(radians) + width * Math.sin(radians));
  return {
    width: rotatedWidth,
    height: rotatedHeight,
    horizontalOverhang: (rotatedWidth - width) / 2,
    verticalOverhang: (rotatedHeight - height) / 2
  };
}

/** The declared fan bounds include the final card, its rotation and selection scale. */
export function getHandFanGeometry(cardWidth: number, count: number, availableWidth: number, compact: boolean) {
  const cardCount = Math.max(0, Math.floor(count));
  const maxRotation = compact ? 4 : 8;
  const transformed = getRotatedCardBounds(cardWidth, maxRotation, SELECTED_CARD_SCALE);
  const padding = Math.ceil(transformed.horizontalOverhang) + 2;
  const maxStep = cardWidth * (compact ? 0.84 : 0.72);
  const step = cardCount > 1
    ? Math.max(0, Math.min(maxStep, (availableWidth - cardWidth - padding * 2) / (cardCount - 1)))
    : 0;
  const width = cardCount ? cardWidth + Math.max(0, cardCount - 1) * step + padding * 2 : 0;
  const topPadding = compact ? 12 : 18;
  const arcHeight = compact ? 4 : 12;
  const height = topPadding + arcHeight + cardWidth * CARD_ASPECT_RATIO + transformed.verticalOverhang + 3;

  return { width, height, step, padding, topPadding, arcHeight, maxRotation };
}

/** Face coordinates as fractions of card width. Keep the two index columns clear. */
export function pipLayout(count:number){
  if(!Number.isInteger(count) || count<2 || count>10)return [];
  const rows=count<=3?count:Math.floor(count/2);
  const size=count<=3 ? .24 : count===9 ? .148 : .16;
  return Array.from({length:count},(_,i)=>{
    const extra=count>3 && count%2===1 && i===count-1;
    const row=count<=3?i:Math.floor(i/2);
    const x=count<=3 || extra ? .5 : i%2 ? .59 : .41;
    const y=extra ? (count===7 ? .5 : .7) : count===9 ? [.28,.54,.86,1.12][row]! : .3+.8*row/(rows-1);
    return {x,y,size};
  });
}
