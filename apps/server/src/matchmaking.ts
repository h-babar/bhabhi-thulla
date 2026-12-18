import { randomUUID } from "node:crypto";
import { ONLINE_MATCH_PROTOCOL, type MatchmakingFound, type MatchmakingResponse, type MatchmakingUpdate } from "@getaway-cards/shared";
import type { TrustedPlayerProfile } from "./auth.js";
import type { RoomManager } from "./roomManager.js";

export interface QueueTicket {
  stake?:number; seats?:number;
  ticketId: string;
  requestId: string;
  socketId: string;
  identityKey: string;
  profile: TrustedPlayerProfile;
  joinedAt: number;
  status: "searching" | "reserved" | "matched";
  found?: MatchmakingFound;
}
interface MatchmakingOptions {
  botFillDelayMs?: number;
  countdownMs?: number;
  connected: (socketId: string) => boolean;
  update: (socketId: string, update: MatchmakingUpdate) => void;
  found: (socketId: string, found: MatchmakingFound) => void;
  error: (socketId: string, requestId: string, error: string) => void;
  attach: (socketId: string, roomCode: string, playerId: string) => void;
  rematch?: (socketId: string, roomCode: string, requestId: string) => void;
  log?: (event: string, details: Record<string, number | string>) => void;
}

// One persistent server owns both this FIFO and RoomManager. All reservations and
// room creation are synchronous: no await is allowed between selecting and reserving.
export class MatchmakingService {
  private tickets = new Map<string, QueueTicket>();
  private timer?: ReturnType<typeof setTimeout>;
  private countdowns = new Set<ReturnType<typeof setTimeout>>();
  private readonly delay: number;
  private readonly countdown: number;

  constructor(private rooms: RoomManager, private options: MatchmakingOptions) {
    this.delay = options.botFillDelayMs ?? 10_000;
    this.countdown = options.countdownMs ?? 2_500;
  }

  join(socketId: string, requestId: string, protocol: number, profile: TrustedPlayerProfile,stake=0,seats:number=4): MatchmakingResponse {
    if (![4,5,6].includes(seats)) return {ok:false,error:"Select 4, 5 or 6 players."};
    if (protocol !== ONLINE_MATCH_PROTOCOL) return { ok: false, error: "Update the app to join online matches." };
    if (!requestId || requestId.length > 100 || !profile.sessionId || !this.options.connected(socketId)) return { ok: false, error: "A connected player session is required." };
    const key = `${profile.accountType}:${profile.identityId}`;
    const existing = this.tickets.get(key);
    if (existing) {
      if (profile.accountType === "guest" && existing.profile.sessionId !== profile.sessionId) return { ok: false, error: "This guest is already using another session." };
      const finished = existing.found && this.rooms.getPublicState(existing.found.room.roomCode!)?.status === "game_over";
      const gone = existing.found && !this.rooms.getPublicState(existing.found.room.roomCode!);
      const left = existing.found && !this.rooms.findActiveGames(profile.profileId, profile.sessionId).some(g=>g.roomCode === existing.found!.room.roomCode && (!g.covered || existing.requestId === requestId));
      if (finished || gone || left) this.tickets.delete(key);
      else {
        if (existing.socketId !== socketId && this.options.connected(existing.socketId)) return { ok: false, error: "This player is already searching or playing on another connection." };
        existing.socketId = socketId;
        existing.requestId = requestId;
        if (existing.found) {
          const previous = existing.found.room;
          const seat = this.rooms.getSocketSeat(socketId);
          const room = seat && seat.roomCode === previous.roomCode && seat.participantId === previous.playerId
            ? { ...previous, state: this.rooms.getPublicState(previous.roomCode!, previous.playerId!) }
            : this.rooms.joinRoom({ ...profile, roomCode: previous.roomCode! });
          if (!room.ok) return { ok: false, error: room.error };
          existing.found = { ...existing.found, requestId, serverNow: Date.now(), room };
          this.options.attach(socketId, room.roomCode!, room.playerId!);
          return { ok: true, found: existing.found };
        }
        return { ok: true, update: this.snapshot(existing) };
      }
    }
    const sameSession = [...this.tickets.values()].find(ticket =>
      ticket.identityKey !== key
      && ticket.profile.sessionId === profile.sessionId
      && (!ticket.found || Boolean(this.rooms.findActiveGame(ticket.profile.profileId, ticket.profile.sessionId)))
    );
    if (sameSession) return { ok: false, error: "This player session is already searching or playing." };
    if ([...this.tickets.values()].some(t => t.socketId === socketId)) return { ok: false, error: "Cancel the current search before starting another." };
    const error = this.rooms.entryError(profile.profileId, profile.sessionId);
    if (error) return {ok:false,error};
    this.tickets.set(key, { identityKey: key, ticketId: randomUUID(), requestId, socketId, profile,stake,seats, joinedAt: Date.now(), status: "searching" });
    this.options.log?.("queued", { searching: this.waiting().length });
    this.process();
    const ticket = this.tickets.get(key);
    return ticket?.found ? { ok: true, found: ticket.found } : ticket ? { ok: true, update: this.snapshot(ticket) } : { ok: false, error: "Could not create the match. Try again." };
  }

  leave(socketId: string, requestId: string, ticketId?: string): MatchmakingResponse {
    const ticket = [...this.tickets.values()].find(t => t.socketId === socketId && t.requestId === requestId);
    if (!ticket) return { ok: true };
    if (ticketId && ticketId !== ticket.ticketId) return { ok: false, error: "That search is no longer current." };
    if (ticket.found) {
      const previous = ticket.found.room;
      const state = this.rooms.getPublicState(previous.roomCode!, previous.playerId!);
      const active = this.rooms.findActiveGames(ticket.profile.profileId, ticket.profile.sessionId).find(g=>g.roomCode === previous.roomCode);
      if (!state || state.status === "game_over" || active?.roomCode !== previous.roomCode) {
        this.tickets.delete(ticket.identityKey);
        this.process();
        return { ok: true };
      }
      const seat = this.rooms.getSocketSeat(socketId);
      const room = seat && seat.roomCode === previous.roomCode && seat.participantId === previous.playerId
        ? { ...previous, state }
        : this.rooms.joinRoom({ ...ticket.profile, roomCode: previous.roomCode! });
      if (!room.ok) {
        this.tickets.delete(ticket.identityKey);
        this.process();
        return { ok: true };
      }
      ticket.found = { ...ticket.found, requestId, serverNow: Date.now(), room };
      this.options.attach(socketId, room.roomCode!, room.playerId!);
      return { ok: true, found: ticket.found };
    }
    if (ticket.status !== "searching") return { ok: false, error: "The match is already reserved." };
    const update = { ...this.snapshot(ticket), status: "cancelled" as const };
    this.tickets.delete(ticket.identityKey);
    this.options.update(socketId, update);
    this.options.log?.("cancelled", { searching: this.waiting().length });
    this.process();
    return { ok: true, update };
  }

  disconnect(socketId: string): void {
    for (const ticket of this.tickets.values()) {
      if (ticket.socketId === socketId && ticket.status === "searching") this.tickets.delete(ticket.identityKey);
    }
    this.process();
  }

  isSearching(socketId: string): boolean {
    return [...this.tickets.values()].some(t => t.socketId === socketId && t.status === "searching");
  }

  requeueRematch(roomCode: string): void {
    const members = this.rooms.getOnlineRematchPlayers(roomCode).filter(m => this.options.connected(m.socketId));
    if (!members.length || members.some(m => this.isSearching(m.socketId))) return;
    const now = Date.now();
    for (const member of members) {
      const profile = member.profile as TrustedPlayerProfile;
      const key = `${profile.accountType}:${profile.identityId}`;
      const requestId = randomUUID();
      this.tickets.set(key, { identityKey: key, ticketId: randomUUID(), requestId, socketId: member.socketId, profile, seats:this.rooms.getPublicState(roomCode)?.settings.maxPlayers??4, joinedAt: now, status: "searching" });
      this.options.rematch?.(member.socketId, roomCode, requestId);
    }
    this.process();
  }

  dispose(): void {
    clearTimeout(this.timer);
    for (const timer of this.countdowns) clearTimeout(timer);
    this.countdowns.clear();
    this.tickets.clear();
  }

  private waiting(): QueueTicket[] { return [...this.tickets.values()].filter(t => t.status === "searching").sort((a, b) => a.joinedAt - b.joinedAt); }
  private snapshot(ticket: QueueTicket): MatchmakingUpdate {
    const size=ticket.seats??4;
    const waiting = this.waiting().filter(t=>(t.seats??4)===size);
    const groupStart = Math.floor(waiting.indexOf(ticket) / size) * size;
    const group = waiting.slice(Math.max(0, groupStart), groupStart + size);
    return {
      requestId: ticket.requestId, ticketId: ticket.ticketId, status: "searching",
      humansFound: group.length, targetPlayers: size,
      players: group.map(t => ({ id: t.ticketId, username: t.profile.username, avatar: t.profile.profileImageVisibility === "everyone" ? t.profile.avatar : "initials", avatarUrl: t.profile.profileImageVisibility === "everyone" ? t.profile.avatarUrl : undefined, isBot: false })),
      fillAt: (group[0]?.joinedAt ?? ticket.joinedAt) + this.delay, serverNow: Date.now()
    };
  }

  private process(): void {
    clearTimeout(this.timer);
    for (const ticket of this.tickets.values()) {
      if (ticket.status === "searching" && !this.options.connected(ticket.socketId)) this.tickets.delete(ticket.identityKey);
      if (ticket.found && !this.rooms.getPublicState(ticket.found.room.roomCode!)) this.tickets.delete(ticket.identityKey);
    }
    for(const size of [4,5,6]){
    let waiting = this.waiting().filter(t=>(t.seats??4)===size);
    while (waiting.length && (waiting.length >= size || waiting[0]!.joinedAt + this.delay <= Date.now())) {
      const group = waiting.slice(0, size);
      for (const ticket of group) this.options.update(ticket.socketId, this.snapshot(ticket));
      for (const ticket of group) ticket.status = "reserved";
      try {
        const startsAt = Date.now() + this.countdown;
        const responses = this.rooms.createOnlineMatch(group.map(t => t.profile), startsAt,group.map(t=>t.stake??0),size);
        for (const [index, ticket] of group.entries()) {
          const room = responses[index]!;
          const publicState = room.state!;
          ticket.status = "matched";
          ticket.found = { ...this.snapshot(ticket), status: "matched", humansFound: group.length, startsAt,
            players: publicState.players.map(p => ({ id: p.id, username: p.username, avatar: p.avatar, avatarUrl: p.avatarUrl, isBot: p.isBot })), room };
          this.options.attach(ticket.socketId, room.roomCode!, room.playerId!);
          this.options.found(ticket.socketId, ticket.found);
        }
        const roomCode = responses[0]!.roomCode!;
        const timer = setTimeout(() => {
          this.countdowns.delete(timer);
          try {
            this.rooms.startOnlineMatch(roomCode);
            this.options.log?.("started", { humans: group.length, bots: size - group.length });
          } catch {
            this.rooms.abortOnlineMatch(roomCode);
            for (const ticket of group) {
              if (this.tickets.get(ticket.identityKey) === ticket) this.tickets.delete(ticket.identityKey);
            }
            this.process();
            for (const ticket of group) {
              this.options.error(ticket.socketId, ticket.requestId, "The match could not start. Please try again.");
            }
            this.options.log?.("start_failed", { humans: group.length, bots: size - group.length });
          }
        }, this.countdown);
        this.countdowns.add(timer);
        this.options.log?.("matched", { humans: group.length, bots: size - group.length, waitMs: Date.now() - group[0]!.joinedAt });
      } catch (failure) {
        for (const ticket of group) {
          this.tickets.delete(ticket.identityKey);
          this.options.error(ticket.socketId, ticket.requestId, group.length===1 && ticket.stake?"No human opponent yet. Retry or select Free to play with bots.":"Could not start. Check your available balance and try again.");
        }
      }
      waiting = this.waiting().filter(t=>(t.seats??4)===size);
    }
    }
    const waiting=this.waiting();
    for (const ticket of waiting) this.options.update(ticket.socketId, this.snapshot(ticket));
    if (waiting[0]) this.timer = setTimeout(() => this.process(), Math.max(1, waiting[0].joinedAt + this.delay - Date.now()));
  }
}
