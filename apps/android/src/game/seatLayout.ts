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
  topLeft: { slot: "topLeft", x: 25, y: 7, fanRotation: -7, fanSide: "below" },
  topCenter: { slot: "topCenter", x: 50, y: 3, fanRotation: 0, fanSide: "below" },
  topRight: { slot: "topRight", x: 75, y: 7, fanRotation: 7, fanSide: "below" },
  left: { slot: "left", x: 4, y: 50, fanRotation: 90, fanSide: "right" },
  right: { slot: "right", x: 96, y: 50, fanRotation: -90, fanSide: "left" },
  bottomLeft: { slot: "bottomLeft", x: 20, y: 82, fanRotation: 5, fanSide: "above" },
  bottomCenter: { slot: "bottomCenter", x: 50, y: 96, fanRotation: 0, fanSide: "above" },
  bottomRight: { slot: "bottomRight", x: 80, y: 82, fanRotation: -5, fanSide: "above" }
};

export interface SeatPlan {
  local: SeatGeometry;
  opponents: SeatGeometry[];
}

export function getSeatPlan(playerCount: number): SeatPlan {
  const count = Math.min(6, Math.max(2, playerCount));

  if (count === 2) {
    return { local: GEOMETRY.bottomCenter, opponents: [GEOMETRY.topCenter] };
  }

  if (count === 3) {
    return {
      local: GEOMETRY.bottomCenter,
      opponents: [GEOMETRY.topRight, GEOMETRY.topLeft]
    };
  }

  if (count === 4) {
    return {
      local: GEOMETRY.bottomCenter,
      opponents: [GEOMETRY.right, GEOMETRY.topCenter, GEOMETRY.left]
    };
  }

  if (count === 5) {
    return {
      local: GEOMETRY.bottomCenter,
      opponents: [
        GEOMETRY.right,
        GEOMETRY.topRight,
        GEOMETRY.topLeft,
        GEOMETRY.left
      ]
    };
  }

  return {
    local: GEOMETRY.bottomCenter,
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
