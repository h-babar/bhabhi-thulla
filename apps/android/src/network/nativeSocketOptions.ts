// Start with HTTPS polling, then upgrade when WebSockets are available.
// Also allow the inverse fallback on networks which reject polling.
export function createNativeSocketOptions() {
  return {
    autoConnect: false,
    auth: { backgroundResultsOnly: true },
    transports: ["polling", "websocket"],
    tryAllTransports: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 650,
    reconnectionDelayMax: 8_000,
    timeout: 15_000
  };
}
