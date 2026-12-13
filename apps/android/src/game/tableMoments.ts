import type { PublicGameState, ThullaEventPayload } from "@getaway-cards/shared";

export const THULLA_LANDING_MS = 340;
export const THULLA_MOMENT_MS = 2_900;
export const THULLA_SOUND_GAP_MS = 1_050;
export function thullaSoundDelay(resolvedAt: number, lastPlayAt: number, now: number) {
  return Math.max(0, Math.max(resolvedAt, lastPlayAt) + THULLA_SOUND_GAP_MS - now);
}
export const ESCAPE_MOMENT_MS = 2_000;

type MomentState = Pick<PublicGameState, "roomCode" | "matchId" | "round" | "players" | "escapeOrder" | "bhabhiId" | "lastTrick" | "winCelebration" | "history">;

interface MomentTiming { id: string; startedAt: number; endsAt: number }
export interface ThullaMoment extends MomentTiming {
  kind: "thulla";
  giverId: string;
  giverName: string;
  receiverId: string;
  receiverName: string;
  cardCount: number;
}
export interface EscapeMoment extends MomentTiming {
  kind: "escape";
  playerId: string;
  name: string;
  rank: number;
}
export type TableMoment = ThullaMoment | EscapeMoment;
export interface TableMomentCursor {
  tableKey: string;
  seenThulla: string[];
  lastImpact?: string;
  seenEscapes: string[];
}

const tableKey = (state: MomentState) => `${state.roomCode}:${state.matchId}:${state.round}`;

// A mount/rejoin establishes the baseline. Historical escapes must not burst
// again merely because the match screen or its socket listeners remounted.
export function createTableMomentCursor(state: MomentState, thulla?: ThullaEventPayload): TableMomentCursor {
  return { tableKey: tableKey(state), lastImpact: state.lastTrick?.id, seenThulla: thulla ? [thulla.eventId] : [], seenEscapes: [...state.escapeOrder] };
}

function isCurrent(startedAt: number, endsAt: number, now: number): boolean {
  return Number.isFinite(startedAt) && Number.isFinite(endsAt) && startedAt <= now + 500 && endsAt > now;
}

export function collectTableMoments(
  previous: TableMomentCursor | undefined,
  state: MomentState,
  thulla: ThullaEventPayload | undefined,
  now = Date.now()
): { cursor: TableMomentCursor; moments: TableMoment[] } {
  if (!previous || previous.tableKey !== tableKey(state)) {
    return { cursor: createTableMomentCursor(state, thulla), moments: [] };
  }
  const cursor = { ...previous, seenThulla: [...previous.seenThulla], seenEscapes: [...previous.seenEscapes] };
  const moments: TableMoment[] = [];
  const trick = state.lastTrick;
  if (thulla && cursor.lastImpact !== thulla.trickId && !cursor.seenThulla.includes(thulla.eventId)
    && thulla.roomId === state.roomCode && thulla.trickId === trick?.id
    && trick.hasThulla && trick.pickedUpById === thulla.receiverPlayerId
    && isCurrent(thulla.at, thulla.at + THULLA_MOMENT_MS, now)) {
    const giver = state.players.find(player => player.id === thulla.giverPlayerId);
    const receiver = state.players.find(player => player.id === thulla.receiverPlayerId);
    if (giver && receiver) {
      cursor.lastImpact = trick.id;
      cursor.seenThulla = [...cursor.seenThulla.slice(-11), thulla.eventId];
      moments.push({
        kind: "thulla", id: thulla.eventId, startedAt: now, endsAt: thulla.at + THULLA_MOMENT_MS,
        giverId: giver.id, giverName: giver.username, receiverId: receiver.id, receiverName: receiver.username,
        cardCount: trick.cardCount
      });
    }
  }
  // An escape is proven by the public escape order and empty hand. The
  // authoritative celebration/history timestamps prevent delayed snapshots
  // from replaying it; the final remaining player is never celebrated.
  for (const [index, playerId] of state.escapeOrder.entries()) {
    if (cursor.seenEscapes.includes(playerId) || playerId === state.bhabhiId || index >= state.players.length - 1) continue;
    const player = state.players.find(candidate => candidate.id === playerId);
    if (!player || player.handCount !== 0) continue;
    const win = state.winCelebration?.playerId === playerId && state.winCelebration.rank === index + 1
      ? state.winCelebration : undefined;
    const history = [...state.history].reverse().find(event => event.type === "round" && event.playerId === playerId);
    const startedAt = win?.startedAt ?? history?.at;
    const endsAt = win?.endsAt ?? (startedAt === undefined ? undefined : startedAt + ESCAPE_MOMENT_MS);
    if (startedAt === undefined || endsAt === undefined || !isCurrent(startedAt, endsAt, now)) continue;
    cursor.seenEscapes.push(playerId);
    moments.push({ kind: "escape", id: win?.id ?? `escape:${cursor.tableKey}:${playerId}`, playerId, name: player.username,
      rank: index + 1, startedAt: now, endsAt: Math.min(endsAt,now + ESCAPE_MOMENT_MS) });
  }
  return { cursor, moments };
}

// A shuffled pass shows each design once and avoids a repeat at the boundary.
export function celebrationQueue(count:number,random=Math.random){
  let pool:number[]=[],last=-1;
  return ()=>{
    if(!pool.length){
      pool=Array.from({length:count},(_,i)=>i);
      for(let i=count-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [pool[i],pool[j]]=[pool[j]!,pool[i]!];
      }
      if(count>1 && pool[count-1]===last)[pool[0],pool[count-1]]=[pool[count-1]!,pool[0]!];
    }
    last=pool.pop()!;
    return last;
  };
}
