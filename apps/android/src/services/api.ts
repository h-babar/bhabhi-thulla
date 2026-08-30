import type {
  AuthProfileResponse,
  DailyRewardResponse,
  GuestProgressTransfer,
  UpdatePlayerProfileInput
} from "@getaway-cards/shared";

import { API_URL } from "@/config/env";

export async function exchangeGoogleToken(token: string): Promise<AuthProfileResponse> {
  return request<AuthProfileResponse>("/api/auth/google", token, { method: "POST" });
}

export async function loadMyProfile(token: string): Promise<AuthProfileResponse> {
  return request<AuthProfileResponse>("/api/profile/me", token);
}

export async function updateMyProfile(
  token: string,
  input: UpdatePlayerProfileInput
): Promise<AuthProfileResponse> {
  return request<AuthProfileResponse>("/api/profile/me", token, {
    method: "PATCH",
    body: JSON.stringify(input)
  });
}

export async function mergeGuestProgress(
  token: string,
  input: GuestProgressTransfer
): Promise<AuthProfileResponse> {
  return request<AuthProfileResponse>("/api/profile/merge-guest", token, {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function loadDailyReward(token: string): Promise<DailyRewardResponse> {
  return request<DailyRewardResponse>("/api/rewards/daily", token);
}

export async function claimDailyReward(token: string): Promise<DailyRewardResponse> {
  return request<DailyRewardResponse>("/api/rewards/daily/claim", token, { method: "POST" });
}

export async function registerPushToken(token: string, pushToken: string, deviceId: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>("/api/notifications/register", token, {
    method: "POST",
    body: JSON.stringify({ token: pushToken, deviceId, platform: "android" })
  });
}

export async function unregisterPushToken(token: string, pushToken: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>("/api/notifications/unregister", token, {
    method: "POST",
    body: JSON.stringify({ token: pushToken })
  });
}

async function request<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...init.headers
      }
    });
    const data = (await response.json()) as T & { error?: string };
    if (!response.ok) throw new Error(data.error ?? "The account request could not be completed.");
    return data;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("The server is taking too long to respond. Try again.");
    }
    if (error instanceof TypeError && /fetch|network|load/i.test(error.message)) {
      throw new Error("Could not reach the game server. Check your connection and try again.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
