import "dotenv/config";
import { resolve } from "node:path";

function numberFromEnv(name: string, fallback: number): number {
  const value = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(value) ? value : fallback;
}

function originsFromEnv(): string[] {
  const raw = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
  const configured = raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  // Expo's web preview commonly moves between these ports during local QA.
  // Keep them available even when production CLIENT_ORIGIN values are set.
  return [...new Set([
    ...configured,
    "http://localhost:5173",
    "http://localhost:8081",
    "http://localhost:8082",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:8081",
    "http://127.0.0.1:8082"
  ])];
}

function listFromEnv(name: string, fallback: string[] = []): string[] {
  const value = process.env[name]?.trim();
  return value
    ? value.split(",").map((item) => item.trim()).filter(Boolean)
    : fallback;
}

export const config = {
  matchmaking: {
    botFillDelayMs: Math.max(1_000, numberFromEnv("ONLINE_BOT_FILL_DELAY_MS", 10_000)),
    countdownMs: Math.max(0, numberFromEnv("ONLINE_MATCH_COUNTDOWN_MS", 2_500))
  },
  port: numberFromEnv("PORT", 4000),
  clientOrigins: originsFromEnv(),
  sqlitePath: resolve(process.env.SQLITE_PATH ?? "./data/bhabhi-thulla.sqlite"),
  seedDemo: (process.env.SEED_DEMO ?? "true").toLowerCase() === "true",
  nodeEnv: process.env.NODE_ENV ?? "development",
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID?.trim(),
  voice: {
    stunUrls: listFromEnv("VOICE_STUN_URLS", [
      "stun:stun.l.google.com:19302",
      "stun:stun1.l.google.com:19302"
    ]),
    turnUrls: listFromEnv("VOICE_TURN_URLS"),
    turnUsername: process.env.VOICE_TURN_USERNAME?.trim(),
    turnCredential: process.env.VOICE_TURN_CREDENTIAL?.trim(),
    turnRestSecret: process.env.VOICE_TURN_REST_SECRET?.trim(),
    turnCredentialTtlSeconds: numberFromEnv("VOICE_TURN_CREDENTIAL_TTL_SECONDS", 3600)
  }
};
