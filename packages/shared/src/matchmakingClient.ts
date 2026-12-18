import { createId } from "./rules.js";
import { ONLINE_MATCH_PROTOCOL, type MatchmakingFound, type MatchmakingJoinPayload, type MatchmakingResponse, type MatchmakingUpdate } from "./matchmaking.js";
import type { PlayerProfilePayload } from "./socket.js";

export interface OnlineSearchState {
  phase: "connecting" | "searching" | "matched" | "error";
  requestId: string;
  update?: MatchmakingUpdate;
  found?: MatchmakingFound;
  error?: string;
}
export interface MatchmakingTransport {
  connected: () => boolean;
  connect: () => void;
  join: (payload: MatchmakingJoinPayload, ack: (response: MatchmakingResponse) => void) => void;
  leave: (payload: { requestId: string; ticketId?: string }, ack: (response: MatchmakingResponse) => void) => void;
}
export interface MatchmakingClientTimeouts {
  connectionMs?: number;
  matchStartGraceMs?: number;
}

// Shared request lifecycle for web and native. Never sends buffered joins while
// disconnected, and accepts events only for the current user-initiated request.
export class OnlineMatchmakingClient {
  private state?: OnlineSearchState;
  private profile?: PlayerProfilePayload;
  private timer?: ReturnType<typeof setTimeout>;
  private joining = false;
  private retryingRequest?: string;
  private ticketId?: string;
  constructor(
    private transport: MatchmakingTransport,
    private changed: (state: OnlineSearchState | undefined) => void,
    private matched: (found: MatchmakingFound) => void,
    private timeouts: MatchmakingClientTimeouts = {}
  ) {}

  prepare(profile: PlayerProfilePayload): void {
    this.profile = {...this.profile,...profile};
    if (!this.state) return;
    if (this.transport.connected()) this.connected();
    else this.transport.connect();
  }

  start(profile: PlayerProfilePayload): void {
    if (this.state && this.state.phase !== "error") return;
    if (this.state && this.transport.connected()) {
      const requestId = this.state.requestId;
      if (this.retryingRequest === requestId) return;
      this.retryingRequest = requestId;
      this.transport.leave({ requestId, ticketId: this.state.update?.ticketId }, response => {
        if (this.state?.requestId !== requestId || this.retryingRequest !== requestId) return;
        this.retryingRequest = undefined;
        if (response.found) { this.found(response.found); return; }
        if (!response.ok) { this.error(requestId, response.error ?? "Could not reset the previous search."); return; }
        this.begin(profile);
      });
      return;
    }
    this.begin(profile);
  }
  private begin(profile: PlayerProfilePayload): void {
    this.retryingRequest = undefined;
    this.ticketId = undefined;
    this.profile = profile;
    this.joining = false;
    this.set({ phase: "connecting", requestId: createId("search") });
    this.deadline();
    if (this.transport.connected()) this.connected();
    else this.transport.connect();
  }
  connected(): void {
    if (!this.state || !this.profile || this.state.phase === "matched" || this.joining || this.retryingRequest) return;
    const requestId = this.state.requestId;
    this.joining = true;
    this.deadline();
    this.transport.join({ ...this.profile, requestId, protocolVersion: ONLINE_MATCH_PROTOCOL }, response => {
      if (this.state?.requestId !== requestId) return;
      this.joining = false;
      this.response(response);
    });
  }
  disconnected(): void {
    this.joining = false;
    this.retryingRequest = undefined;
    if (!this.state) return;
    clearTimeout(this.timer);
    // The process may have restarted while the socket was away. Allow the
    // reconnect handshake to adopt its replacement ticket authoritatively.
    this.ticketId = undefined;
    if (this.state.phase === "matched") {
      this.set({ ...this.state, phase: "error", error: "Connection lost. Reconnect or try again to return to your match." });
    } else {
      // Searching tickets are removed by the server on disconnect. Forget the
      // previous ticket so the same request can adopt the server's replacement.
      this.set({ phase: "error", requestId: this.state.requestId, error: "Connection lost. Reconnect or try again to return to your match." });
    }
  }
  update(update: MatchmakingUpdate): void {
    const state = this.state;
    if (!state || !this.accepts(update) || state.phase === "matched") return;
    clearTimeout(this.timer);
    if (update.status === "cancelled") {
      // The server sends this event before acknowledging leave. Keep the retry
      // screen mounted until that acknowledgement starts the replacement search.
      if (this.retryingRequest !== update.requestId) this.set(undefined);
      return;
    }
    this.set({ ...state, phase: "searching", update, found: undefined, error: undefined });
  }
  found(found: MatchmakingFound): void {
    const state = this.state;
    if (!state || !this.accepts(found)) return;
    clearTimeout(this.timer);
    this.joining = false;
    const first = state.found?.room.roomCode !== found.room.roomCode;
    this.set({ ...state, phase: "matched", update: found, found, error: undefined });
    const countdownRemaining = Math.max(0, found.startsAt - found.serverNow);
    this.timer = setTimeout(() => {
      if (this.state?.phase === "matched" && this.state.found?.ticketId === found.ticketId) {
        this.set({ ...this.state, phase: "error", error: "The match did not start. Reconnect or try again." });
      }
    }, countdownRemaining + (this.timeouts.matchStartGraceMs ?? 15_000));
    if (first) this.matched(found);
  }
  error(requestId: string, error: string): void {
    if (this.state?.requestId !== requestId) return;
    clearTimeout(this.timer);
    this.set({ ...this.state, phase: "error", error });
  }
  cancel(): void {
    if (!this.state) return;
    if (this.state.phase === "matched") return;
    this.retryingRequest = undefined;
    clearTimeout(this.timer);
    const requestId = this.state.requestId;
    if (!this.transport.connected()) { this.set(undefined); return; }
    this.transport.leave({ requestId, ticketId: this.state.update?.ticketId }, response => {
      if (this.state?.requestId !== requestId) return;
      if (response.found) this.found(response.found);
      else if (response.ok) this.set(undefined);
      else this.error(requestId, response.error ?? "Could not cancel. Try again.");
    });
  }
  finish(): void { clearTimeout(this.timer); this.retryingRequest = undefined; this.set(undefined); }
  resumeRematch(requestId: string): void {
    clearTimeout(this.timer);
    this.joining = false;
    this.ticketId = undefined;
    this.set({ phase: "searching", requestId });
    if (!this.profile) return;
    if (this.transport.connected()) this.connected();
    else this.transport.connect();
  }
  private response(response: MatchmakingResponse): void {
    if (response.found) this.found(response.found);
    else if (response.update) this.update(response.update);
    else if (!response.ok && this.state) this.error(this.state.requestId, response.error ?? "Unable to connect to online server.");
  }
  private deadline(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (this.state?.phase === "connecting") this.error(this.state.requestId, "Unable to connect to online server. Try again or go back.");
    }, this.timeouts.connectionMs ?? 15_000);
  }
  private accepts(update: Pick<MatchmakingUpdate, "requestId" | "ticketId">): boolean {
    if (update.requestId !== this.state?.requestId) return false;
    if (this.ticketId && update.ticketId !== this.ticketId) return false;
    this.ticketId = update.ticketId;
    return true;
  }
  private set(state: OnlineSearchState | undefined): void {
    this.state = state;
    if (!state) this.ticketId = undefined;
    this.changed(state);
  }
}
