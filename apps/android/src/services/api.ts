import type {RankedFinish, Rankings, RankingScope, PlayerProfile} from "@getaway-cards/shared";
import type {
  AuthProfileResponse,
  DailyRewardResponse,
  GuestProgressTransfer,
  UpdatePlayerProfileInput
} from "@getaway-cards/shared";

import { API_URL } from "@/config/env";
import { getFirebaseSessionUserId, getFreshFirebaseToken } from "@/services/firebase";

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

async function request<T>(path: string, _token: string, init: RequestInit = {}): Promise<T> {
  try {
    // A saved ID token is only a cache. The persisted Firebase user owns the
    // refresh credential; obtain its current token at each account request.
    const userId = await getFirebaseSessionUserId();
    if (!userId) throw new Error("Sign in with Google to restore your account session.");
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await getFreshFirebaseToken(attempt === 1, userId);
      if (!token) throw new Error("Sign in with Google to restore your account session.");
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15_000);
      try {
        const response = await fetch(`${API_URL}${path}`, {
          ...init,
          signal: controller.signal,
          headers: {
            ...init.headers,
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          }
        });
        const data = (await response.json()) as T & { error?: string };
        if (response.status === 401 && attempt === 0) continue;
        if (!response.ok) throw new Error(data.error ?? "The account request could not be completed.");
        return data;
      } finally {
        clearTimeout(timeout);
      }
    }
    throw new Error("Your sign-in session could not be refreshed. Please sign in again.");
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("The server is taking too long to respond. Try again.");
    }
    if (error instanceof TypeError && /fetch|network|load/i.test(error.message)) {
      throw new Error("Could not reach the game server. Check your connection and try again.");
    }
    throw error;
  }
}

export const loadRankings=(scope:RankingScope,token:string)=>request<Rankings>("/api/rankings?scope="+scope,token);
export const claimSeason=(token:string,week=false)=>request<{coins:number;profile:PlayerProfile}>("/api/rankings/claim?period="+(week?"week":"month"),token,{method:"POST"});

export const rankedFinish=(matchId:string,token:string)=>request<{finish:RankedFinish|null}>("/api/rankings/finish?matchId="+encodeURIComponent(matchId),token);

export const clubRequest=(token:string,action?:import("@getaway-cards/shared").ClubAction)=>request<import("@getaway-cards/shared").Club>("/api/club",token,action?{method:"POST",body:JSON.stringify(action)}:{});

export const walletRequest=(token:string)=>request<import("@getaway-cards/shared").CoinWallet>("/api/wallet",token);

export const loadWorld=(token:string,params:Record<string,string>={})=>request<import("@getaway-cards/shared").WorldBoard>("/api/world?"+Object.entries(params).map(([key,v])=>key+"="+encodeURIComponent(v)).join("&"),token);

type Ticket={id:number;category:string;message:string;created:number;status:string};
export type Inbox={admin:boolean;tickets:Ticket[]};
export type Dashboard={storage?:{state:string;revision:number;saved?:number};maintenance:boolean;discrepancies:{username:string}[];reviews:{username:string;reason:string;action:string;at:number}[];players:number;matches:number;accounts:number;coins:number;credits:number;debits:number;
  flags:{username:string;category:string;evidence:string}[];
  reports:{username:string;reason:string;reporters:number;created:number}[];
  tickets:(Ticket & {username:string})[]};
export function supportInbox(token:string,body?:{message:string;category:string}){
  return request<Inbox>("/api/support",token,body?{method:"POST",body:JSON.stringify(body)}:{});
}
export function reviewDashboard(token:string,id?:number|{maintenance:boolean}|{username:string;reason:string;action:string}){
  return request<Dashboard>("/api/admin",token,id?{method:"POST",body:JSON.stringify(typeof id==="number"?{id}:id)}:{});
}

export function eraseAccount(token:string){return request<{ok:boolean}>("/api/account/delete",token,{method:"POST",body:JSON.stringify({confirm:"DELETE"})})}
export function fetchNotice(token:string){return request<{notice?:{reason:string};integrity?:{project:string;hash:string}}>("/api/account/notice",token)}

export function reportPlay(token:string,proof:string){return request<{verified:boolean}>("/api/account/integrity",token,{method:"POST",body:JSON.stringify({proof})})}

type PassReward={id:string;claimed:boolean};
export type PassBoard={
 start:number;end:number;now:number;points:number;tiers:(PassReward&{goal:number;amount:number})[];
 awarded:number;coins:number;best:number;current:number;wins:number;played:number;fastest:number|null;largest:number;given:number;
 rival?:{name:string;games:number;wins:number;losses:number};title:string;titles:{name:string;earned:boolean;goal:string}[];
 calendar:PassReward&{position:number;days:number[];cycle:number};box:PassReward&{amount?:number;title?:string};weekend:PassReward&{active:boolean;games:number};
 comeback:PassReward&{eligible:boolean};milestones:(PassReward&{n:number;amount:number})[]
};
export function royalPass(token:string,action?:string){
 return request<PassBoard>("/api/royal-pass",token,action?{method:"POST",body:JSON.stringify({action})}:{})
}

export type AdLimits={retryMs:number;remaining:number};
export const startAd=()=>request<AdLimits & {token:string;amount:number;unit:string}>("/api/ads/ticket","",{method:"POST",body:"{}"});
export const checkAd=(token:string)=>request<AdLimits & {paid:number}>("/api/ads/status","",{method:"POST",body:JSON.stringify({token})});
