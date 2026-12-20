import {verifyReward} from "./adRewards.js";
import {challenge,checkPlay} from "./integrity.js";
import {adminAllowed} from "./operations.js";
import type {
  AuthProfileResponse,
  DailyRewardResponse,
  GuestProgressTransfer,
  PlayerPreferences,
  UpdatePlayerProfileInput,
  UsernameAvailabilityResponse
} from "@getaway-cards/shared";
import { BUILT_IN_AVATAR_IDS } from "@getaway-cards/shared";
import { Router, type NextFunction, type Request, type Response } from "express";
import { isGoogleAuthEnabled, profileForDecodedUser, requireAuth, type AuthenticatedRequest } from "./auth.js";
import type { GameDatabase } from "./db.js";

const blockedNameFragments = ["admin", "moderator", "support", "fuck", "shit", "nazi"];
const tableThemes = new Set(["casino", "emerald", "midnight", "royal", "neon", "mahogany", "velvet", "ice", "obsidian", "sapphire", "crimson", "platinum", "jungle", "aurora", "monaco", "blackGold", "oxford", "amethyst", "championship", "bordeaux", "carbon", "pearl"]);
const cardStyles = new Set(["classic", "royal", "midnight", "neon", "minimal", "heritage", "carbon", "championship"]);
const profileFrames = new Set(["default", "bronze", "silver", "gold", "platinum", "diamond", "master", "tournament_champion"]);
const imageTypes = new Set(["avatar", "google", "initials"]);
const imageVisibilities = new Set(["everyone", "friends", "nobody"]);

export function createProfileRouter(db: GameDatabase,activity=()=>({players:0,matches:0})): Router {
  const router = Router();
  router.post("/account/delete",requireAuth(),createRateLimiter(5,60000),(req:AuthenticatedRequest,res)=>{
    const user=req.authUser!;
    if(req.body?.confirm!=="DELETE" || !user.auth_time || Date.now()/1000-user.auth_time>270){
      res.status(403).json({error:"Sign out and sign back in before deleting your account."});return;
    }
    if(!db.care.erase(user.uid)){res.status(409).json({error:"Please wait for your active tables and stakes to finish."});return;}
    res.json({ok:true});
  });
  router.get("/account/notice",requireAuth(),(req:AuthenticatedRequest,res)=>res.json({notice:db.care.notice(req.authUser!.uid),integrity:challenge(req.authUser!.uid)}));
  router.post("/account/integrity",requireAuth(),createRateLimiter(10,60000),async(req:AuthenticatedRequest,res)=>{
    try{
      const verified=await checkPlay(req.authUser!.uid,req.body?.proof);
      if(!verified)console.warn("Unverified Play installation");
      res.json({verified});
    }catch{res.status(503).json({error:"Verification currently unavailable"})}
  });
  router.route("/royal-pass").get(requireAuth(),pass).post(requireAuth(),createRateLimiter(40,60000),pass);
  function pass(req:AuthenticatedRequest,res:Response){
    res.set("Cache-Control","no-store");
    const user=db.findProfileByProviderUserId(req.authUser!.uid);
    if(!user){res.status(404).json({error:"Sign in again to load your profile."});return}
    const action=req.method==="POST"?req.body?.action:undefined;
    if(req.method==="POST" && (typeof action!=="string"||!action||action.length>80)){res.status(400).json({error:"Invalid reward."});return}
    try{res.json(db.pass(user.id,action))}
    catch(err){res.status(409).json({error:err instanceof Error&&["Already collected.","Title is locked.","This reward is not available."].includes(err.message)?err.message:"Please refresh your Royal Pass."})}
  }
  router.route("/support").get(requireAuth(),support).post(requireAuth(),support);
  function support(req:AuthenticatedRequest,res:Response){
    res.set("Cache-Control","no-store");
    const user=req.authUser!;
    const viewer=db.findProfileByProviderUserId(user.uid)??profileForDecodedUser(db,user);
    if(req.method==="POST"){
      const error=db.operations.submit(viewer.id,req.body?.category,req.body?.message);
      if(error){res.status(400).json({error});return;}
    }
    res.json({admin:adminAllowed(user),tickets:db.operations.history(viewer.id)});
  }
  router.route("/admin").get(requireAuth(),admin).post(requireAuth(),admin);
  function admin(req:AuthenticatedRequest,res:Response){
    res.set("Cache-Control","no-store");
    if(!adminAllowed(req.authUser!)){res.status(403).json({error:"Administrator access required."});return;}
    if(req.method==="POST" && typeof req.body?.maintenance==="boolean"){
      db.care.setMaintenance(req.body.maintenance);
    }else if(req.method==="POST" && req.body?.action){
      if(!db.care.review(String(req.body.username??""),String(req.body.action),String(req.body.reason??""),req.authUser!.uid)){
        res.status(400).json({error:"Check the username and enter a reason (5–180 characters)."});return;
      }
    }else if(req.method==="POST" && !db.operations.resolve(req.body?.id)){
      res.status(409).json({error:"Ticket no longer open. Refresh the dashboard."});return;
    }
    res.json({...activity(),...db.operations.dashboard(),...db.care.summary()});
  }
  const usernameLimit = createRateLimiter(20, 60_000);
  const updateLimit = createRateLimiter(12, 60_000);

  router.get("/auth/status", (_request, response) => {
    response.json({ googleEnabled: isGoogleAuthEnabled() });
  });

  router.post("/auth/google", requireAuth(), (request: AuthenticatedRequest, response: Response<AuthProfileResponse>) => {
    const profile = profileForDecodedUser(db, request.authUser!);
    response.json({ ok: true, profile });
  });

  router.post("/notifications/register", requireAuth(), (request: AuthenticatedRequest, response) => {
    const profile = db.findProfileByProviderUserId(request.authUser!.uid) ?? profileForDecodedUser(db, request.authUser!);
    const token = typeof request.body?.token === "string" ? request.body.token.trim() : "";
    const deviceId = typeof request.body?.deviceId === "string" ? request.body.deviceId.trim().slice(0, 100) : "";
    const platform = typeof request.body?.platform === "string" ? request.body.platform.trim().slice(0, 20) : "android";
    if (!/^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$/.test(token) || !deviceId) {
      response.status(400).json({ ok: false, error: "This device notification token is invalid." });
      return;
    }
    db.registerPushToken(profile.id, token, deviceId, platform);
    response.json({ ok: true });
  });

  router.post("/notifications/unregister", requireAuth(), (request: AuthenticatedRequest, response) => {
    const profile = db.findProfileByProviderUserId(request.authUser!.uid) ?? profileForDecodedUser(db, request.authUser!);
    const token = typeof request.body?.token === "string" ? request.body.token.trim() : "";
    if (token) db.removePushToken(profile.id, token);
    response.json({ ok: true });
  });

  router.get("/profile/me", requireAuth(), (request: AuthenticatedRequest, response: Response<AuthProfileResponse>) => {
    const profile = db.findProfileByProviderUserId(request.authUser!.uid) ?? profileForDecodedUser(db, request.authUser!);
    response.json({ ok: true, profile });
  });

  router.post("/diagnostic",requireAuth(),createRateLimiter(3,60000),(req,res)=>{
    const data=req.body;
    if(!data || !["TypeError","RangeError","Error","ReferenceError"].includes(data.kind) || !/^[0-9a-f]{8}$/.test(String(data.signature)))return res.sendStatus(400);
    console.warn("Android 5.0 exception",data.kind,String(data.signature),Boolean(data.fatal));
    res.sendStatus(204);
  });
  router.post("/ads/ticket",requireAuth(),createRateLimiter(12,60000),(req:AuthenticatedRequest,res)=>{
    const user=db.findProfileByProviderUserId(req.authUser!.uid);
    if(!user)return res.sendStatus(403);
    res.set("Cache-Control","no-store").json(db.ads.issue(user.id));
  });
  router.post("/ads/status",requireAuth(),(req:AuthenticatedRequest,res)=>{
    const user=db.findProfileByProviderUserId(req.authUser!.uid);
    if(!user)return res.sendStatus(403);
    res.set("Cache-Control","no-store").json(db.ads.status(user.id,String(req.body?.token)));
  });
  router.get("/ads/reward",async(req,res)=>{
    try{
      res.set("Cache-Control","no-store");
      // AdMob's URL verifier has no game-issued ticket. Acknowledge it without touching a wallet.
      const query=req.originalUrl.slice(req.originalUrl.indexOf("?")+1);
      const tickets=new URLSearchParams(query).getAll("custom_data");
      if(tickets.length!==1 || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(tickets[0]!))
        return res.status(200).send("OK");
      const reward=await verifyReward(query);
      if(!reward)return res.status(400).send("Invalid reward");
      db.ads.credit(reward.token,reward.tx);
      return res.status(200).send("OK");
    }catch{return res.status(503).send("Retry later")}
  });
  router.get("/wallet",requireAuth(),(request:AuthenticatedRequest,response)=>{
    const user=db.findProfileByProviderUserId(request.authUser!.uid)??profileForDecodedUser(db,request.authUser!);
    response.set("Cache-Control","no-store").json(db.stakes.wallet(user.id));
  });
  const clubRequest=(request:AuthenticatedRequest,response:import("express").Response)=>{
    const viewer=db.findProfileByProviderUserId(request.authUser!.uid)??profileForDecodedUser(db,request.authUser!);
    try {response.set("Cache-Control","no-store").json(db.club(viewer.id,request.method==="GET"?undefined:request.body));}
    catch(error){response.status(400).json({error:error instanceof Error?error.message:"Club unavailable"});}
  };
  router.get("/club",requireAuth(),clubRequest);
  router.post("/club",requireAuth(),createRateLimiter(30,60000),clubRequest);
  router.get("/world",requireAuth(),(request:AuthenticatedRequest,response)=>{
    const viewer=db.findProfileByProviderUserId(request.authUser!.uid)??profileForDecodedUser(db,request.authUser!);
    response.json(db.world(viewer.id,request.query));
  });
  router.get("/rankings",requireAuth(),(request:AuthenticatedRequest,response)=>{
    const viewer=db.findProfileByProviderUserId(request.authUser!.uid)??profileForDecodedUser(db,request.authUser!);
    const scope=request.query.scope;
    response.json(db.rankings(viewer.id,scope==="country" || scope==="weekly" || scope==="season"?scope:"global"));
  });
  router.get("/rankings/finish",requireAuth(),(request:AuthenticatedRequest,response)=>{
    const viewer=db.findProfileByProviderUserId(request.authUser!.uid)??profileForDecodedUser(db,request.authUser!);
    response.json({finish:db.rankedFinish(viewer.id,String(request.query.matchId??"").slice(0,120))});
  });
  router.post("/rankings/claim",requireAuth(),updateLimit,(request:AuthenticatedRequest,response)=>{
    const viewer=db.findProfileByProviderUserId(request.authUser!.uid)??profileForDecodedUser(db,request.authUser!);
    const coins=db.claimSeason(viewer.id,Date.now(),request.query.period==="week");
    response.json({coins,profile:db.getPlayerProfile(viewer.id)});
  });

  router.get("/rewards/daily", requireAuth(), (request: AuthenticatedRequest, response: Response<DailyRewardResponse>) => {
    const profile = db.findProfileByProviderUserId(request.authUser!.uid) ?? profileForDecodedUser(db, request.authUser!);
    response.json(db.getDailyReward(profile.id));
  });

  router.post(
    "/rewards/daily/claim",
    requireAuth(),
    updateLimit,
    (request: AuthenticatedRequest, response: Response<DailyRewardResponse>) => {
      const profile = db.findProfileByProviderUserId(request.authUser!.uid) ?? profileForDecodedUser(db, request.authUser!);
      response.json(db.claimDailyReward(profile.id));
    }
  );

  router.get(
    "/profile/username/:username",
    requireAuth(),
    usernameLimit,
    (request: AuthenticatedRequest, response: Response<UsernameAvailabilityResponse>) => {
      const rawUsername = request.params.username;
      const normalized = normalizeUsername(Array.isArray(rawUsername) ? rawUsername[0] ?? "" : rawUsername ?? "");
      const validation = validateUsername(normalized);
      if (validation) {
        response.json({ available: false, normalized, reason: validation });
        return;
      }
      const current = db.findProfileByProviderUserId(request.authUser!.uid);
      response.json({
        available: db.isUsernameAvailable(normalized, current?.id),
        normalized,
        reason: db.isUsernameAvailable(normalized, current?.id) ? undefined : "That username is already taken."
      });
    }
  );

  router.patch(
    "/profile/me",
    requireAuth(),
    updateLimit,
    (request: AuthenticatedRequest, response: Response<AuthProfileResponse>) => {
      const current = db.findProfileByProviderUserId(request.authUser!.uid) ?? profileForDecodedUser(db, request.authUser!);
      const parsed = parseProfileUpdate(request.body as UpdatePlayerProfileInput);
      if (parsed.error) {
        response.status(400).json({ ok: false, error: parsed.error });
        return;
      }
      if (parsed.value.username && !db.isUsernameAvailable(parsed.value.username, current.id)) {
        response.status(409).json({ ok: false, error: "That username is already taken." });
        return;
      }
      if (parsed.value.profileFrameId && !isFrameUnlocked(parsed.value.profileFrameId, current.level, current.stats.tournamentWins)) {
        response.status(403).json({ ok: false, error: "That profile frame has not been unlocked yet." });
        return;
      }
      response.json({ ok: true, profile: db.updatePlayerProfile(current.id, parsed.value) });
    }
  );

  router.post(
    "/profile/merge-guest",
    requireAuth(),
    updateLimit,
    (request: AuthenticatedRequest, response: Response<AuthProfileResponse>) => {
      const current = db.findProfileByProviderUserId(request.authUser!.uid) ?? profileForDecodedUser(db, request.authUser!);
      const guest = parseGuestTransfer(request.body);
      if (!guest) {
        response.status(400).json({ ok: false, error: "Guest progress could not be verified." });
        return;
      }
      response.json({ ok: true, profile: db.mergeGuestProgress(current.id, guest) });
    }
  );

  return router;
}

function normalizeUsername(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 16);
}

function validateUsername(value: string): string | undefined {
  if (!/^[a-z0-9_]{3,16}$/.test(value)) return "Use 3-16 letters, numbers, or underscores.";
  if (blockedNameFragments.some((fragment) => value.includes(fragment))) return "Choose a different username.";
  return undefined;
}

function parseProfileUpdate(input: UpdatePlayerProfileInput | null | undefined): { value: UpdatePlayerProfileInput; error?: string } {
  const source = input && typeof input === "object" ? input : {};
  const value: UpdatePlayerProfileInput = {};
  if (source.displayName !== undefined) {
    const displayName = cleanText(source.displayName, 24);
    if (displayName.length < 2) return { value, error: "Display name must be at least 2 characters." };
    if (blockedNameFragments.some((fragment) => displayName.toLowerCase().includes(fragment))) {
      return { value, error: "Choose a different display name." };
    }
    value.displayName = displayName;
  }
  if (source.username !== undefined) {
    const username = normalizeUsername(source.username);
    const error = validateUsername(username);
    if (error) return { value, error };
    value.username = username;
  }
  const selectedAvatarId = source.selectedAvatarId ?? source.avatarId;
  if (selectedAvatarId !== undefined) {
    if (!BUILT_IN_AVATAR_IDS.has(selectedAvatarId)) return { value, error: "Choose a valid game avatar." };
    value.avatarId = selectedAvatarId;
    value.selectedAvatarId = selectedAvatarId;
  }
  if (source.profileFrameId !== undefined) {
    if (!profileFrames.has(source.profileFrameId)) return { value, error: "Choose a valid profile frame." };
    value.profileFrameId = source.profileFrameId;
  }
  if (source.activeImageType !== undefined) {
    if (!imageTypes.has(source.activeImageType)) return { value, error: "Choose a valid profile image source." };
    value.activeImageType = source.activeImageType;
  }
  if (source.profileImageVisibility !== undefined) {
    if (!imageVisibilities.has(source.profileImageVisibility)) return { value, error: "Choose a valid profile image visibility." };
    value.profileImageVisibility = source.profileImageVisibility;
  }
  if (source.country !== undefined) value.country = cleanText(source.country, 56);
  if (source.bio !== undefined) value.bio = cleanText(source.bio, 160);
  if (source.selectedBadgeId !== undefined) value.selectedBadgeId = cleanText(source.selectedBadgeId, 40);
  if (source.preferences && typeof source.preferences === "object") value.preferences = parsePreferences(source.preferences);
  return { value };
}

function parseGuestTransfer(input: unknown): GuestProgressTransfer | undefined {
  if (!input || typeof input !== "object") return undefined;
  const data = input as Partial<GuestProgressTransfer>;
  if (!data.guestId || !data.displayName || !data.avatarId) return undefined;
  return {
    guestId: String(data.guestId).slice(0, 80),
    displayName: cleanText(data.displayName, 24),
    avatarId: cleanText(data.avatarId, 24),
    coins: Number(data.coins ?? 0),
    stats: data.stats ?? {},
    achievementProgress: data.achievementProgress ?? {},
    preferences: parsePreferences(data.preferences ?? {})
  };
}

function parsePreferences(input: Partial<PlayerPreferences>): Partial<PlayerPreferences> {
  const preferences: Partial<PlayerPreferences> = {};
  if (typeof input.tableTheme === "string" && tableThemes.has(input.tableTheme)) preferences.tableTheme = input.tableTheme;
  if (typeof input.cardBack === "string" && cardStyles.has(input.cardBack)) preferences.cardBack = input.cardBack;
  for (const key of [
    "soundEnabled",
    "musicEnabled",
    "gameplaySoundsEnabled",
    "uiSoundsEnabled",
    "voiceEnabled",
    "vibrationEnabled",
    "reducedMotion",
    "highContrast",
    "shareAvatarInResults",
    "shareUsernameInResults"
  ] as const) {
    if (typeof input[key] === "boolean") preferences[key] = input[key];
  }
  for (const key of [
    "masterVolume",
    "musicVolume",
    "gameplaySoundsVolume",
    "uiSoundsVolume",
    "voiceVolume"
  ] as const) {
    if (typeof input[key] === "number" && Number.isFinite(input[key])) {
      preferences[key] = Math.max(0, Math.min(1, input[key]));
    }
  }
  if (input.activityVisibility === "everyone" || input.activityVisibility === "friends" || input.activityVisibility === "nobody") {
    preferences.activityVisibility = input.activityVisibility;
  }
  if (typeof input.friendOnlineNotifications === "boolean") {
    preferences.friendOnlineNotifications = input.friendOnlineNotifications;
  }
  if (typeof input.language === "string" && /^[a-z]{2}(?:-[A-Z]{2})?$/.test(input.language)) {
    preferences.language = input.language;
  }
  return preferences;
}

function cleanText(value: string, maxLength: number): string {
  return String(value).replace(/[<>\u0000-\u001f]/g, "").trim().replace(/\s+/g, " ").slice(0, maxLength);
}

function isFrameUnlocked(frameId: string, level: number, tournamentWins: number): boolean {
  if (frameId === "tournament_champion") return tournamentWins > 0;
  const requiredLevel: Record<string, number> = {
    default: 1,
    bronze: 2,
    silver: 4,
    gold: 7,
    platinum: 10,
    diamond: 15,
    master: 20
  };
  return level >= (requiredLevel[frameId] ?? Number.POSITIVE_INFINITY);
}

function createRateLimiter(limit: number, windowMs: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (request: Request, response: Response, next: NextFunction): void => {
    const key = request.ip ?? "unknown";
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= limit) {
      response.status(429).json({ ok: false, error: "Too many profile requests. Try again shortly." });
      return;
    }
    bucket.count += 1;
    next();
  };
}
