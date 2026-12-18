import type { PlayerProfilePayload, RoomJoinResponse } from "./socket.js";

export const ONLINE_MATCH_PROTOCOL = 1;
export const ONLINE_QUICK_MATCH_PLAYER_COUNT = 4;

export interface MatchmakingJoinPayload extends PlayerProfilePayload {
  stake?: number;
  seats?: number;
  requestId: string;
  protocolVersion: number;
}
export interface MatchmakingPlayer {
  id: string;
  username: string;
  avatar: string;
  avatarUrl?: string;
  isBot: boolean;
}
export interface MatchmakingUpdate {
  requestId: string;
  ticketId: string;
  status: "searching" | "matched" | "cancelled";
  humansFound: number;
  targetPlayers: number;
  players: MatchmakingPlayer[];
  fillAt: number;
  serverNow: number;
}
export interface MatchmakingFound extends MatchmakingUpdate {
  status: "matched";
  startsAt: number;
  room: RoomJoinResponse;
}
export interface MatchmakingResponse {
  ok: boolean;
  error?: string;
  update?: MatchmakingUpdate;
  found?: MatchmakingFound;
}
