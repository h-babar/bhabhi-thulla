export type SeatSlot =
  | "topLeft"
  | "topCenter"
  | "topRight"
  | "left"
  | "right"
  | "bottomLeft"
  | "bottomCenter"
  | "bottomRight";

export interface SeatGeometry {
  slot: SeatSlot;
  x: number;
  y: number;
  fanRotation: number;
  fanSide: "above" | "below" | "left" | "right";
}

const GEOMETRY: Record<SeatSlot, SeatGeometry> = {
  topLeft: { slot: "topLeft", x: 25, y: 0, fanRotation: -7, fanSide: "below" },
  topCenter: { slot: "topCenter", x: 50, y: 0, fanRotation: 0, fanSide: "below" },
  topRight: { slot: "topRight", x: 75, y: 0, fanRotation: 7, fanSide: "below" },
  left: { slot: "left", x: 0, y: 46, fanRotation: 90, fanSide: "right" },
  right: { slot: "right", x: 100, y: 46, fanRotation: -90, fanSide: "left" },
  bottomLeft: { slot: "bottomLeft", x: 20, y: 82, fanRotation: 5, fanSide: "above" },
  bottomCenter: { slot: "bottomCenter", x: 50, y: 100, fanRotation: 0, fanSide: "above" },
  bottomRight: { slot: "bottomRight", x: 80, y: 82, fanRotation: -5, fanSide: "above" }
};

export interface SeatPlan {
  local: SeatGeometry;
  opponents: SeatGeometry[];
}

export function getSeatPlan(playerCount: number, phone?: { viewportWidth: number; feltWidth: number }): SeatPlan {
  // Keep the 146px badge clear of the widest bottom action dock, including Take Control.
  const shift = phone ? Math.max(0, 230 + 73 - phone.viewportWidth / 2) : 0;
  const local = phone && shift ? { ...GEOMETRY.bottomCenter, x: 50 - shift * 100 / phone.feltWidth } : GEOMETRY.bottomCenter;
  const count = Math.min(6, Math.max(2, playerCount));

  if (count === 2) {
    return { local, opponents: [GEOMETRY.topCenter] };
  }

  if (count === 3) {
    return {
      local,
      opponents: [GEOMETRY.topRight, GEOMETRY.topLeft]
    };
  }

  if (count === 4) {
    return {
      local,
      opponents: [GEOMETRY.right, GEOMETRY.topCenter, GEOMETRY.left]
    };
  }

  if (count === 5) {
    return {
      local,
      opponents: [
        GEOMETRY.right,
        GEOMETRY.topRight,
        GEOMETRY.topLeft,
        GEOMETRY.left
      ]
    };
  }

  return {
    local,
    opponents: [
      GEOMETRY.right,
      GEOMETRY.topRight,
      GEOMETRY.topCenter,
      GEOMETRY.topLeft,
      GEOMETRY.left
    ]
  };
}

export interface TrickGeometry {
  x: number;
  y: number;
}

export function getTrickGeometry(slot: SeatSlot, playerCount: number): TrickGeometry {
  if (playerCount === 2) {
    return slot === "topCenter" ? { x: 50, y: 38 } : { x: 50, y: 62 };
  }

  const crowded = playerCount >= 5;
  const points: Record<SeatSlot, TrickGeometry> = {
    topLeft: { x: crowded ? 39 : 42, y: crowded ? 38 : 40 },
    topCenter: { x: 50, y: crowded ? 38 : 36 },
    topRight: { x: crowded ? 61 : 58, y: crowded ? 38 : 40 },
    left: { x: 41, y: 51 },
    right: { x: 59, y: 51 },
    bottomLeft: { x: crowded ? 39 : 44, y: crowded ? 62 : 61 },
    bottomCenter: { x: 50, y: crowded ? 62 : 65 },
    bottomRight: { x: crowded ? 61 : 56, y: crowded ? 62 : 61 }
  };

  return points[slot];
}
