import {validStake} from "@getaway-cards/shared";
import type { ClientToServerEvents, ServerToClientEvents } from "@getaway-cards/shared";
import type { Server, Socket } from "socket.io";
import { trustedPlayerPayload } from "./auth.js";
import type { GameDatabase } from "./db.js";
import type { MatchmakingService } from "./matchmaking.js";

export function installMatchmakingSocket(socket: Socket<ClientToServerEvents, ServerToClientEvents>, service: MatchmakingService, db: GameDatabase): void {
  let pending: { requestId: string; cancelled: boolean } | undefined;
  socket.on("matchmaking:join", async (payload, ack) => {
    if (typeof ack !== "function") return;
    if (!payload || typeof payload.requestId !== "string" || typeof payload.username !== "string" || typeof payload.avatar !== "string") return ack({ ok: false, error: "Invalid matchmaking request." });
    if (pending && !pending.cancelled) return ack({ ok: false, error: "A matchmaking request is already being verified." });
    const attempt = { requestId: payload.requestId, cancelled: false };
    pending = attempt;
    try {
      const trusted = await trustedPlayerPayload(db, payload);
      if (attempt.cancelled || !socket.connected) return ack({ ok: false, error: "Search cancelled." });
      const amount=payload.stake??0;
      if(!validStake(amount) || amount && (!trusted.profileId || (db.getPlayerProfile(trusted.profileId)?.coins??0)<amount))return ack({ok:false,error:"Sign in and select an amount within your available balance."});
      ack(service.join(socket.id, payload.requestId, payload.protocolVersion, trusted,amount,payload.seats));
    } catch {
      ack({ ok: false, error: "Could not verify your session. Please sign in again or retry as a guest." });
    } finally {
      if (pending === attempt) pending = undefined;
    }
  });
  socket.on("matchmaking:leave", (payload, ack) => {
    if (!payload || typeof payload.requestId !== "string" || typeof ack !== "function") return;
    if (pending?.requestId === payload.requestId) pending.cancelled = true;
    ack(service.leave(socket.id, payload.requestId, payload.ticketId));
  });
  socket.on("disconnect", () => {
    if (pending) pending.cancelled = true;
    service.disconnect(socket.id);
  });
}
