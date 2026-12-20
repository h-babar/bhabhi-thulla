import {DatabaseSync} from "node:sqlite";
import {RoomManager} from "../src/roomManager.js";
import {drawTreasure,wheelAwards,wheelOdds,stakeReturn,rankTier,rankedChange} from "@getaway-cards/shared";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createGameState, createPlayer, getDailyRewardStatus, toPublicGameState } from "@getaway-cards/shared";
import { GameDatabase } from "../src/db.js";

function withDatabase(run: (database: GameDatabase) => void): void {
  const directory = mkdtempSync(join(tmpdir(), "bhabhi-profile-"));
  const database = new GameDatabase(join(directory, "test.sqlite"));
  try {
    run(database);
  } finally {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
}

test("returning Google users receive the same permanent profile", () => {
  withDatabase((database) => {
    const first = database.getOrCreateGoogleProfile({
      providerUserId: "google-100",
      email: "player@example.com",
      displayName: "Table Hero"
    });
    const second = database.getOrCreateGoogleProfile({
      providerUserId: "google-100",
      email: "player@example.com",
      displayName: "Changed Google Name"
    });

    assert.equal(second.id, first.id);
    assert.equal(second.username, first.username);
    assert.equal(second.stats.gamesPlayed, 0);
    assert.equal(second.email, "player@example.com");
  });
});

test("daily rewards add coins once and remain idempotent after refresh", () => {
  withDatabase((database) => {
    const profile = database.getOrCreateGoogleProfile({
      providerUserId: "google-daily-reward",
      email: "rewards@example.com",
      displayName: "Reward Player"
    });

    const before = database.getDailyReward(profile.id);
    assert.equal(before.status?.canClaim, true);
    assert.equal(before.status?.rewardAmount, 50);

    const claimed = database.claimDailyReward(profile.id);
    assert.equal(claimed.awardedCoins, 50);
    assert.equal(claimed.profile?.coins, 300);
    assert.equal(claimed.status?.claimedToday, true);

    const duplicate = database.claimDailyReward(profile.id);
    assert.equal(duplicate.awardedCoins, undefined);
    assert.equal(duplicate.profile?.coins, 300);
    assert.equal(duplicate.status?.canClaim, false);
  });
});

test("the seven-day reward track rolls back to day one cleanly", () => {
  const now = Date.parse("2026-08-19T12:00:00.000Z");
  const status = getDailyRewardStatus({
    lastClaimDate: "2026-08-18",
    streak: 7,
    totalClaims: 7
  }, now);

  assert.equal(status.nextRewardDay, 1);
  assert.equal(status.rewardAmount, 50);
  assert.equal(status.calendar[0]?.state, "available");
  assert.equal(status.calendar[6]?.state, "locked");
});

test("share-card privacy preferences persist with safe defaults", () => {
  withDatabase((database) => {
    const profile = database.getOrCreateGoogleProfile({
      providerUserId: "google-share-card",
      email: "share@example.com",
      displayName: "Share Player"
    });

    assert.equal(profile.preferences.shareAvatarInResults, true);
    assert.equal(profile.preferences.shareUsernameInResults, true);

    const updated = database.updatePlayerProfile(profile.id, {
      preferences: {
        shareAvatarInResults: false,
        shareUsernameInResults: false
      }
    });

    assert.equal(updated.preferences.shareAvatarInResults, false);
    assert.equal(updated.preferences.shareUsernameInResults, false);
  });
});

test("audio channel preferences persist across registered profile loads", () => {
  withDatabase((database) => {
    const profile = database.getOrCreateGoogleProfile({
      providerUserId: "google-audio-preferences",
      email: "audio@example.com",
      displayName: "Audio Player"
    });

    assert.equal(profile.preferences.musicVolume, 0.1);
    assert.equal(profile.preferences.gameplaySoundsVolume, 0.9);
    assert.equal(profile.preferences.uiSoundsVolume, 0.6);

    database.updatePlayerProfile(profile.id, {
      preferences: {
        masterVolume: 0.8,
        musicEnabled: false,
        musicVolume: 0.2,
        gameplaySoundsEnabled: true,
        gameplaySoundsVolume: 0.75,
        uiSoundsEnabled: false,
        uiSoundsVolume: 0.4,
        voiceEnabled: true,
        voiceVolume: 0.7,
        vibrationEnabled: false
      }
    });

    const restored = database.getPlayerProfile(profile.id);
    assert.equal(restored?.preferences.masterVolume, 0.8);
    assert.equal(restored?.preferences.musicEnabled, false);
    assert.equal(restored?.preferences.musicVolume, 0.2);
    assert.equal(restored?.preferences.gameplaySoundsVolume, 0.75);
    assert.equal(restored?.preferences.uiSoundsEnabled, false);
    assert.equal(restored?.preferences.uiSoundsVolume, 0.4);
    assert.equal(restored?.preferences.voiceVolume, 0.7);
    assert.equal(restored?.preferences.vibrationEnabled, false);
  });
});

test("legacy custom images stay stored but resolve to a free profile source", () => {
  withDatabase((database) => {
    const profile = database.getOrCreateGoogleProfile({
      providerUserId: "google-avatar-sources",
      email: "avatar@example.com",
      displayName: "Avatar Player",
      photoUrl: "https://images.example.com/google-photo.jpg"
    });

    const avatar = database.updatePlayerProfile(profile.id, {
      selectedAvatarId: "avatar_06",
      activeImageType: "avatar",
      profileFrameId: "gold",
      profileImageVisibility: "friends"
    });
    assert.equal(avatar.googlePhotoUrl, "https://images.example.com/google-photo.jpg");
    assert.equal(avatar.selectedAvatarId, "avatar_06");
    assert.equal(avatar.photoUrl, undefined);
    assert.equal(avatar.profileImageVisibility, "friends");

    const custom = database.setCustomProfilePhoto(profile.id, "https://cdn.example.com/custom.webp", "avatars/player/custom.webp");
    assert.equal(custom.customPhotoUrl, "https://cdn.example.com/custom.webp");
    assert.equal(custom.activeImageType, "avatar");
    assert.equal(custom.photoUrl, undefined);
    const cleared = database.clearCustomProfilePhoto(profile.id);
    assert.equal(cleared.customPhotoUrl, undefined);
    assert.equal(cleared.activeImageType, "avatar");
    assert.equal(cleared.googlePhotoUrl, "https://images.example.com/google-photo.jpg");
  });
});

test("friend requests are canonical, reciprocal, and duplicate-safe", () => {
  withDatabase((database) => {
    const alice = database.getOrCreateGoogleProfile({ providerUserId: "friend-a", email: "a@example.com", displayName: "Alice Ace" });
    const bob = database.getOrCreateGoogleProfile({ providerUserId: "friend-b", email: "b@example.com", displayName: "Bob King" });
    const request = database.sendFriendRequest(alice.id, bob.id, 1_000);

    assert.equal(database.getRelationship(alice.id, bob.id), "request_sent");
    assert.equal(database.getRelationship(bob.id, alice.id), "request_received");
    assert.throws(() => database.sendFriendRequest(alice.id, bob.id, 2_000), /already sent/i);
    assert.throws(() => database.sendFriendRequest(bob.id, alice.id, 2_000), /already sent you/i);

    database.acceptFriendRequest(bob.id, request.id, 3_000);
    assert.equal(database.getRelationship(alice.id, bob.id), "friends");
    assert.deepEqual(database.listFriendIds(alice.id), [bob.id]);
    assert.deepEqual(database.listFriendIds(bob.id), [alice.id]);
  });
});

test("blocking removes friendships and prevents requests and invitations", () => {
  withDatabase((database) => {
    const alice = database.getOrCreateGoogleProfile({ providerUserId: "block-a", email: "a@example.com", displayName: "Alice" });
    const bob = database.getOrCreateGoogleProfile({ providerUserId: "block-b", email: "b@example.com", displayName: "Bob" });
    const request = database.sendFriendRequest(alice.id, bob.id, 1_000);
    database.acceptFriendRequest(bob.id, request.id, 2_000);
    database.blockPlayer(alice.id, bob.id, 3_000);

    assert.equal(database.getRelationship(alice.id, bob.id), "blocked");
    assert.equal(database.listFriendIds(alice.id).length, 0);
    assert.throws(() => database.sendFriendRequest(bob.id, alice.id, 100_000), /unavailable/i);
    assert.throws(() => database.createGameInvite(bob.id, alice.id, "ROOM11", 100_000), /friends/i);
  });
});

test("accepted friends can exchange expiring game invitations", () => {
  withDatabase((database) => {
    const alice = database.getOrCreateGoogleProfile({ providerUserId: "invite-a", email: "a@example.com", displayName: "Alice" });
    const bob = database.getOrCreateGoogleProfile({ providerUserId: "invite-b", email: "b@example.com", displayName: "Bob" });
    const request = database.sendFriendRequest(alice.id, bob.id, 1_000);
    database.acceptFriendRequest(bob.id, request.id, 2_000);
    const invite = database.createGameInvite(alice.id, bob.id, "ROOM22", 10_000, 30_000);

    assert.equal(database.listPendingGameInvites(bob.id, 20_000)[0]?.roomCode, "ROOM22");
    assert.equal(database.respondToGameInvite(bob.id, invite.id, "accepted", 20_000).status, "accepted");
    assert.equal(database.listPendingGameInvites(bob.id, 20_000).length, 0);
  });
});

test("social search exposes public profile fields and respects blocks", () => {
  withDatabase((database) => {
    const alice = database.getOrCreateGoogleProfile({ providerUserId: "search-a", email: "private-a@example.com", displayName: "Alice Search" });
    const bob = database.getOrCreateGoogleProfile({ providerUserId: "search-b", email: "private-b@example.com", displayName: "Bob Search" });
    const result = database.searchSocialProfiles(alice.id, bob.username);

    assert.equal(result[0]?.id, bob.id);
    assert.equal("email" in result[0]!, false);
    database.blockPlayer(alice.id, bob.id);
    assert.equal(database.searchSocialProfiles(alice.id, bob.username).length, 0);
  });
});

test("generated usernames remain unique and profile edits enforce availability", () => {
  withDatabase((database) => {
    const first = database.getOrCreateGoogleProfile({
      providerUserId: "google-101",
      email: "first@example.com",
      displayName: "Card Ace"
    });
    const second = database.getOrCreateGoogleProfile({
      providerUserId: "google-102",
      email: "second@example.com",
      displayName: "Card Ace"
    });

    assert.notEqual(first.username, second.username);
    assert.equal(database.isUsernameAvailable(first.username, first.id), true);
    assert.equal(database.isUsernameAvailable(first.username, second.id), false);
  });
});

test("guest progress can only be merged once", () => {
  withDatabase((database) => {
    const profile = database.getOrCreateGoogleProfile({
      providerUserId: "google-103",
      email: "merge@example.com",
      displayName: "Merge Player"
    });
    const transfer = {
      guestId: "guest-device-500",
      displayName: "Guest Hero",
      avatarId: "Crown",
      coins: 90,
      stats: { gamesPlayed: 4, wins: 3, losses: 1, tricksWon: 12 },
      achievementProgress: { first_table: 1 },
      preferences: { tableTheme: "royal" }
    };

    const merged = database.mergeGuestProgress(profile.id, transfer)!;
    const repeated = database.mergeGuestProgress(profile.id, transfer)!;

    assert.equal(merged.coins, 340);
    assert.equal(merged.stats.gamesPlayed, 4);
    assert.equal(merged.stats.wins, 3);
    assert.equal(merged.displayName, "Guest Hero");
    assert.equal(merged.avatarId, "Crown");
    assert.equal(merged.preferences.tableTheme, "royal");
    assert.equal(repeated.coins, 340);
    assert.equal(database.mergeGuestProgress(profile.id,{...transfer,guestId:"fresh",coins:999999})!.coins,340);
    assert.equal(repeated.stats.gamesPlayed, 4);
  });
});

test("completed match statistics are recorded exactly once", () => {
  withDatabase((database) => {
    const profile = database.getOrCreateGoogleProfile({
      providerUserId: "google-104",
      email: "winner@example.com",
      displayName: "Match Winner"
    });
    const winner = createPlayer({
      id: "winner-seat",
      username: profile.displayName,
      avatar: profile.avatarId,
      accountType: "registered",
      profileId: profile.id
    }, 500);
    const bot = createPlayer({ id: "bot-seat", username: "Bot", avatar: "Bolt", isBot: true }, 500);
    const state = createGameState("MATCH1", winner, undefined, 500);
    state.players.push(bot);
    state.status = "game_over";
    state.round = 1;
    state.championId = winner.id;
    state.bhabhiId = bot.id;
    state.escapeOrder = [winner.id, bot.id];
    state.history.push({ id: "start-match-1", at: 600, type: "start", message: "Match started." });
    state.updatedAt = 1_000;

    database.recordSnapshot(state);
    database.recordSnapshot(state);

    const recorded = database.getPlayerProfile(profile.id)!;
    const publicWinner = toPublicGameState(state).players.find((player) => player.id === winner.id)!;
    assert.equal(recorded.stats.gamesPlayed, 1);
    assert.equal(recorded.stats.wins, 1);
    assert.equal(recorded.recentMatches.length, 1);
    assert.equal("profileId" in publicWinner, false);
    assert.equal("email" in publicWinner, false);
  });
});

test("public game avatars respect everyone, friends, nobody, and self visibility", () => {
  const owner = createPlayer({
    id: "owner-seat",
    username: "Private Photo",
    avatar: "avatar_03",
    avatarUrl: "https://images.example.com/private.webp",
    profileFrameId: "gold",
    profileImageVisibility: "nobody",
    accountType: "registered",
    profileId: "profile-owner"
  }, 100);
  const viewer = createPlayer({
    id: "viewer-seat",
    username: "Viewer",
    avatar: "avatar_02",
    profileImageVisibility: "everyone",
    accountType: "registered",
    profileId: "profile-viewer"
  }, 100);
  const state = createGameState("PRIVACY", owner, undefined, 100);
  state.players.push(viewer);

  const strangerView = toPublicGameState(state, viewer.id, () => false).players[0]!;
  const selfView = toPublicGameState(state, owner.id, () => false).players[0]!;
  assert.equal(strangerView.avatarUrl, undefined);
  assert.equal(strangerView.avatar, "initials");
  assert.equal(selfView.avatarUrl, "https://images.example.com/private.webp");
  assert.equal(selfView.avatar, "avatar_03");

  owner.profileImageVisibility = "friends";
  state.spectators.push({
    id: "spectator-seat",
    sessionId: "spectator-session",
    profileId: "profile-spectator",
    username: "Friend Spectator",
    avatar: "avatar_04",
    profileImageVisibility: "everyone",
    connected: true,
    joinedAt: 100,
    lastSeenAt: 100
  });
  const friendSpectatorView = toPublicGameState(
    state,
    "spectator-seat",
    (ownerProfileId, viewerProfileId) =>
      ownerProfileId === "profile-owner" && viewerProfileId === "profile-spectator"
  );
  assert.equal(friendSpectatorView.players[0]?.avatarUrl, "https://images.example.com/private.webp");
  assert.equal("profileId" in friendSpectatorView.spectators[0]!, false);
});

test("leaving and bot loss incur no extra fee on a casual table",()=>{
  withDatabase(db=>{
    const profile=db.getOrCreateGoogleProfile({providerUserId:"covered",email:"covered@example.com",displayName:"Covered"});
    const seat=createPlayer({id:"p",username:"Covered",avatar:"Aero",profileId:profile.id,accountType:"registered"},500);
    const state=createGameState("AWAY01",seat,undefined,500);
    const bot=createPlayer({id:"b",username:"Winner",avatar:"Bolt",isBot:true},500);
    state.players.push(bot);
    state.status="playing";
    state.players[0]!.isBot=true;
    state.spectators.push({id:"observer",username:"Covered",avatar:"Aero",connected:false,joinedAt:500,lastSeenAt:500,profileId:profile.id,replacedPlayerId:"p",sessionId:"session"});
    db.recordSnapshot(state);
    db.recordSnapshot(state);
    assert.equal(db.getPlayerProfile(profile.id)?.coins,profile.coins);
    state.status="game_over";
    state.championId="b";
    state.bhabhiId="p";
    db.recordSnapshot(state);
    db.recordSnapshot(state);
    assert.equal(db.getPlayerProfile(profile.id)?.coins,profile.coins);
    assert.equal(db.tableReceipts(profile.id)[0]?.cost,0);
    assert.deepEqual(db.tableReceipts(undefined,"other"),[]);
  });
});

test("leaderboards rank online play once, isolate seasons and pay each prize once",()=>{
  withDatabase(db=>{
    const now=Date.UTC(2026,11,13);
    const users=["Ada","Bea","Cal"].map(name=>db.getOrCreateGoogleProfile({providerUserId:name,email:name+"@example.com",displayName:name}));
    for(const [index,user] of users.entries()) db.updatePlayerProfile(user.id,{country:index===1?"UK":"Pakistan"});
    const [a,b,c]=users.map(u=>createPlayer({id:u.id,username:u.username,avatar:u.avatarId,profileId:u.id,accountType:"registered"}));
    const table=createGameState("RANK01",a!,undefined,now);
    table.players=[a!,b!,c!];
    table.roomMode="online_quick_match";
    table.escapeOrder=[a!.id,b!.id];
    table.status="game_over";
    table.championId=a!.id;
    table.bhabhiId=c!.id;
    table.updatedAt=now;
    db.recordSnapshot(table);
    db.recordSnapshot(table);
    const world=db.world(a!.id,{},now);
    assert.equal(world.me?.world,1);
    assert.equal(world.entries.length,3);
    assert.equal(world.entries[2]?.lost,1);
    assert.equal(db.world(a!.id,{scope:"Country"},now).total,2);
    assert.equal(db.world(a!.id,{metric:"Escape %"},now).total,0);
    assert.equal(db.world(a!.id,{scope:"Hall"},now).me?.best,1);
    assert.equal(db.claimSeason(a!.id,now+7*86400000,true),10000);
    assert.equal(db.claimSeason(a!.id,now+7*86400000,true),0);
    assert.throws(()=>db.updatePlayerProfile(a!.id,{country:"India"}));
    assert.ok(!JSON.stringify(world).includes("@example.com"));
    const board=db.rankings(a!.id,"global",now);
    assert.deepEqual(board.entries.map(e=>e.points),[45,20,0]);
    assert.equal(board.me?.place,1);
    assert.equal(db.rankedFinish(a!.id,table.matchId)?.delta,45);
    assert.equal(db.rankedFinish(b!.id,table.matchId)?.delta,20);
    assert.equal(db.rankedFinish(a!.id,"missing"),null);
    assert.equal(db.rankings(a!.id,"country",now).entries.length,2);
    assert.equal(db.rankings(a!.id,"weekly",now+86400000*8).entries.length,0);
    const jan=Date.UTC(2027,0,2);
    assert.equal(db.rankings(a!.id,"season",jan).entries.length,0);
    assert.equal(db.rankings(a!.id,"global",jan).prize,50000);
    const coins=db.getPlayerProfile(a!.id)!.coins;
    assert.equal(db.claimSeason(a!.id,jan),50000);
    assert.equal(db.claimSeason(a!.id,jan),0);
    assert.equal(db.getPlayerProfile(a!.id)!.coins,coins+50000);
    assert.equal(db.claimSeason(b!.id,jan),30000);
    assert.equal(db.claimSeason(c!.id,jan),0);
    assert.ok(!JSON.stringify(board.entries).includes("@example.com"));
    const uid=a!.id;
    const balance=db.club(uid,undefined,now).coins;
    assert.throws(()=>db.club(uid,{op:"claim",id:"chest"},now));
    assert.equal(db.club(uid,{op:"claim",id:"first"},now).coins,balance+15);
    assert.throws(()=>db.club(uid,{op:"claim",id:"first"},now));
    assert.throws(()=>db.club(uid,{op:"claim",id:"first"},now+86400000));
    assert.equal(db.club(uid,undefined,now+86400000).goals[0]?.count,0);
    table.matchId="private";
    table.roomMode="quick";
    db.recordSnapshot(table);
    assert.equal(db.rankings(a!.id,"global",jan).career,45);
  });
});
test("league thresholds and bot penalties",()=>{
  assert.deepEqual([0,499,500,1500,3000,5000,8000,12000,18000].map(n=>rankTier(n).name),["Bronze","Bronze","Silver","Gold","Platinum","Diamond","Master","Grandmaster","Royal Champion"]);
  assert.equal(rankedChange(1,false,true,true),-10);
  assert.equal(rankedChange(4,true,true,true),-30);
  assert.equal(rankedChange(2,false,false,false),15);
});

test("group invitations require friendship, consent and the owner's authority",()=>withDatabase(db=>{
 const [a,b,c]=["Ada","Bea","Cal"].map(name=>db.getOrCreateGoogleProfile({providerUserId:name,email:name+"@example.com",displayName:name}).id) as [string,string,string];
 assert.throws(()=>db.club(a,{op:"create",name:"Friday",ids:[b]}));
 assert.equal(db.club(a).groups.length,0);
 db.acceptFriendRequest(b,db.sendFriendRequest(a,b).id);
 const group=db.club(a,{op:"create",name:"Friday",ids:[b]}).groups[0]!.id;
 assert.equal(db.club(b).groups[0]?.pending,true);
 assert.throws(()=>db.club(c,{op:"accept",group}));
 assert.equal(db.club(b,{op:"accept",group}).groups[0]?.pending,false);
 assert.throws(()=>db.club(b,{op:"add",group,ids:[c]}));
 db.blockPlayer(b,a);
 assert.equal(db.club(b).groups.length,0);
 assert.equal(db.club(a).groups[0]?.members.length,1);
 db.club(a,{op:"leave",group});
 assert.equal(db.club(a).groups.length,0);
}));
test("collection rejects replay, overdraw and unowned items, equips one per kind",()=>withDatabase(db=>{
 const id=db.getOrCreateGoogleProfile({providerUserId:"A",email:"a@example.com",displayName:"Ada"}).id;
 const coins=db.club(id).coins;
 assert.throws(()=>db.club(id,{op:"equip",id:"sun"}));
 assert.throws(()=>db.club(id,{op:"buy",id:"fake"}));
 assert.equal(db.club(id,{op:"buy",id:"lagoon"}).coins,coins-90);
 assert.throws(()=>db.club(id,{op:"buy",id:"lagoon"}));
 assert.throws(()=>db.club(id,{op:"buy",id:"sun"}));
 assert.deepEqual(db.club(id,{op:"equip",id:"lagoon"}).active,["lagoon"]);
 assert.equal(db.club(id,{op:"buy",id:"opal"}).coins,coins-230);
 assert.deepEqual(db.club(id,{op:"equip",id:"opal"}).active,["opal"]);
 assert.deepEqual(db.club(id,{op:"equip",id:"opal"}).active,[]);
}));

test("daily chest needs all three claims and bot coverage earns no progress",()=>withDatabase(db=>{
 const now=Date.UTC(2026,11,13);
 const [a,b]=["Ana","Bo"].map(name=>{
   const u=db.getOrCreateGoogleProfile({providerUserId:name,email:name+"@example.com",displayName:name});
   return createPlayer({id:u.id,username:u.username,avatar:u.avatarId,profileId:u.id,accountType:"registered"});
 });
 for(let i=0;i<3;i++){
   const table=createGameState("PLAY01",a!,undefined,now+i);
   table.matchId="daily-"+i;
   table.players=[a!,{...b!,autoPlayEnabled:true}];
   table.roomMode="online_quick_match";
   table.escapeOrder=[a!.id];
   table.status="game_over";
   table.championId=a!.id;
   table.bhabhiId=b!.id;
   table.updatedAt=now+i;
   db.recordSnapshot(table);
 }
 assert.equal(db.club(b!.id,undefined,now).goals[0]?.count,0);
 const before=db.club(a!.id,undefined,now);
 for(const goal of before.goals)db.club(a!.id,{op:"claim",id:goal.id},now);
 assert.equal(db.club(a!.id,undefined,now).coins,before.coins+before.goals.reduce((sum,g)=>sum+g.reward,0));
 assert.throws(()=>db.club(a!.id,{op:"claim",id:"chest"},now));
}));

test("season rewards reject replay, spoofed prizes and self referrals",()=>withDatabase(db=>{
 const user=db.getOrCreateGoogleProfile({providerUserId:"member",email:"member@sample.test",displayName:"Member"});
 const now=Date.now(),board=db.club(user.id,undefined,now);
 const spin=board.seasonBoard!.prizes.find(p=>p.id.startsWith("spin-"))!;
 const action={op:"prize" as const,id:spin.id};
 const paid=db.club(user.id,action,now);
 assert.equal(paid.coins,board.coins+paid.seasonBoard!.receipt!.amount);
 assert.throws(()=>db.club(user.id,action,now));
 assert.throws(()=>db.club(user.id,{op:"prize",id:"forged"},now));
 assert.throws(()=>db.club(user.id,{op:"prize",id:board.seasonBoard!.prizes.find(p=>p.id.startsWith("pass-"))!.id},now));
 assert.throws(()=>db.club(user.id,{op:"refer",code:user.username},now));
 assert.equal(db.club(user.id,undefined,now).coins,paid.coins);
 const back=db.club(user.id,undefined,now+8*86400000);
 assert.ok(back.seasonBoard!.prizes.some(p=>p.id.startsWith("return-")));
}));

test("personal returns by placement, including odd stakes",()=>{
 for(const row of [[200,0],[200,100,0],[200,140,100,0],[200,140,125,100,0],[200,140,125,110,100,0]]){
  row.forEach((expected,i)=>assert.equal(stakeReturn(100,row.length,i+1),expected));
 }
 assert.equal(stakeReturn(101,5,3),126);
 for(const n of [-10,1,9,10.5,NaN,Infinity])assert.throws(()=>stakeReturn(n,4,1));
});
test("reservations are atomic, limited, refunded and settled once for covered seats",()=>withDatabase(db=>{
 const users=["Alpha","Beta"].map(name=>db.getOrCreateGoogleProfile({providerUserId:name,email:name+"@example.com",displayName:name}));
 const players=users.map(u=>createPlayer({id:u.id,profileId:u.id,username:u.username,avatar:"Aero",accountType:"registered"}));
 const [a,b]=players.map(p=>p.id) as [string,string];
 const table=(code:string)=>({...createGameState(code,players[0]!),players:players.map(p=>({...p,ready:true}))});
 const t=table("AAAA"),u=table("BBBB"),v=table("CCCC");
 const book=db.stakes;
 const one=[{seat:a,amount:100}];
 assert.throws(()=>book.reserve(t,[...one,{seat:b,amount:251}]));
 assert.equal(book.wallet(a).coins,250);
 book.reserve(t,[...one,{seat:b,amount:250}],true);
 book.reserve(t,one);
 book.reserve(u,one);
 assert.equal(book.wallet(a).reserved,200);
 assert.throws(()=>book.reserve(v,[{seat:a,amount:10}]));
 db.deleteRoomSnapshot("BBBB");db.deleteRoomSnapshot("BBBB");
 assert.equal(book.wallet(a).coins,150);
 t.status="game_over";t.escapeOrder=[a];t.bhabhiId=b;t.championId=a;t.players[0]!.isBot=true;
 db.recordSnapshot(t);db.recordSnapshot(t);
 assert.equal(book.wallet(a).coins,350);assert.equal(book.wallet(b).coins,0);
 assert.equal(book.wallet(a).reserved,0);assert.equal(book.wallet(a).transactions.filter(r=>r.kind==="Payout").length,1);
 assert.equal(book.wallet(b).transactions[0]?.kind,"Loss");
}));

test("private lobby binds stakes to the exact table and refunds unready seats",t=>withDatabase(db=>{
 // The match timer must not outlive this temporary database.
 t.mock.timers.enable({apis:["setTimeout"]});
 const profiles=["Alice","James"].map(name=>{
 const u=db.getOrCreateGoogleProfile({providerUserId:name,email:name+"@example.com",displayName:name});
 return {profileId:u.id,identityId:u.id,sessionId:name,accountType:"registered" as const,username:name,avatar:"Aero"}
 });
 const rooms=new RoomManager(db,()=>{});
 const a=rooms.createRoom({...profiles[0]!,settings:{maxPlayers:4}});
 const roomCode=a.roomCode!;
 const b=rooms.joinRoom({...profiles[1]!,roomCode});
 const match=b.state!.matchId;
 assert.equal(rooms.startGame(roomCode,a.playerId!,50,2,match).ok,false);
 assert.equal(rooms.setPlayerReady(roomCode,b.playerId!,true,50,3,match).ok,false);
 assert.equal(rooms.setPlayerReady(roomCode,b.playerId!,true,50,2,match).ok,true);
 assert.equal(db.stakes.wallet(profiles[1]!.profileId).reserved,50);
 assert.equal(rooms.setPlayerReady(roomCode,b.playerId!,false).ok,true);
 assert.equal(db.stakes.wallet(profiles[1]!.profileId).coins,250);
 assert.equal(rooms.setPlayerReady(roomCode,b.playerId!,true,15,2,match).ok,true);
 assert.equal(rooms.startGame(roomCode,a.playerId!,150,2,match).ok,true);
 assert.equal(db.stakes.wallet(profiles[0]!.profileId).coins,100);
 assert.equal(db.stakes.wallet(profiles[1]!.profileId).coins,235);
 assert.equal(rooms.setPlayerReady(roomCode,b.playerId!,false).ok,false);
}));
test("online search with no human opponent cannot spend, cancelled countdown refunds",()=>withDatabase(db=>{
 const profiles=["Rose","John"].map(name=>{
 const u=db.getOrCreateGoogleProfile({providerUserId:name,email:name+"@example.com",displayName:name});
 return {profileId:u.id,identityId:u.id,sessionId:name,accountType:"registered" as const,username:name,avatar:"Aero"}
 });
 const rooms=new RoomManager(db,()=>{});
 assert.throws(()=>rooms.createOnlineMatch(profiles.slice(0,1),Date.now()+5000,[100]));
 const group=rooms.createOnlineMatch(profiles,Date.now()+5000,[200,20]);
 assert.equal(db.stakes.wallet(profiles[0]!.profileId).coins,50);
 assert.equal(JSON.stringify(group[1]!.state).includes('"stake":'),false);
 rooms.abortOnlineMatch(group[0]!.roomCode!);
 assert.equal(db.stakes.wallet(profiles[0]!.profileId).coins,250);
}));

test("restart refunds a stranded hold once when the database survives",()=>{
 const directory=mkdtempSync(join(tmpdir(),"royal-restart-"));
 const file=join(directory,"wallet.sqlite");
 let db=new GameDatabase(file);
 try{
   const u=db.getOrCreateGoogleProfile({providerUserId:"restart-player",email:"restart@example.com",displayName:"Silver"});
   const p=createPlayer({id:"seat",profileId:u.id,accountType:"registered",username:"Silver",avatar:"Aero"});
   const t=createGameState("REBOOT",p);
   t.players.push(createPlayer({id:"other",username:"Rose",avatar:"Aero"}));
   db.stakes.reserve(t,[{seat:"seat",amount:200}]);
   assert.equal(db.stakes.wallet(u.id).coins,50);
   for(let i=0;i<2;i++){
     db.close();
     db=new GameDatabase(file);
     assert.equal(db.stakes.wallet(u.id).coins,250);
     assert.equal(db.stakes.wallet(u.id).transactions.filter(x=>x.kind==="Refund").length,1);
   }
 }finally{db.close();rmSync(directory,{recursive:true,force:true})}
});

test("world pages include unplayed accounts and preserve ranks during search",()=>{
 withDatabase(db=>{
  const users=Array.from({length:27},(_,i)=>db.getOrCreateGoogleProfile({providerUserId:"public"+i,email:"private"+i+"@example.com",displayName:"Player"+i}));
  const user=users[0]!.id;
  const first=db.world(user,{}),second=db.world(user,{page:1});
  assert.equal(first.total,27);
  assert.equal(second.entries.length,2);
  assert.equal(new Set([...first.entries,...second.entries].map(r=>r.id)).size,27);
  const last=second.entries[1]!;
  assert.equal(db.world(user,{search:last.username}).entries.find(r=>r.id===last.id)?.place,27);
  assert.equal(db.world(user,{scope:"Friends"}).total,1);
  assert.equal(db.world(user,{period:"Week"}).total,0);
  assert.equal(first.me?.title,"");
  assert.ok(!JSON.stringify(first).includes("coins"));
 });
});
test("promotion and streak bonuses settle only once",()=>{
 withDatabase(db=>{
  const players=["Abby","Boris","Clare","Dana"].map(name=>{
   const u=db.getOrCreateGoogleProfile({providerUserId:name,email:name+"@example.com",displayName:name});
   return createPlayer({id:u.id,profileId:u.id,username:u.username,avatar:u.avatarId,accountType:"registered"});
  });
  const now=Date.UTC(2026,10,9),user=players[0]!.id;
  const table=createGameState("PROMO1",players[0]!,undefined,now);
  table.players=players;
  table.roomMode="online_quick_match";
  table.escapeOrder=players.slice(0,3).map(p=>p.id);
  table.status="game_over";
  table.championId=user;
  table.bhabhiId=players[3]!.id;
  for(let i=1;i<=11;i++){
    table.updatedAt=now+i*60000;table.matchId="promo"+i;
    db.recordSnapshot(table);db.recordSnapshot(table);
  }
  const result=db.rankedFinish(user,"promo11");
  assert.equal(result?.promotion,500);
  assert.equal(result?.career,515);
  assert.equal(db.world(user,{},now+700000).me?.best,11);
  assert.equal(db.world(user,{scope:"Hall"},now+86400000*7).history.some(r=>r.includes("Week")),true);
  assert.equal(db.title(user),"World Champion");
  assert.equal(rankedChange(3,false,false,false,5),10);
  assert.equal(rankedChange(4,false,false,false,6),10);
  assert.equal(rankedChange(6,true,true,true,6,true),-45);
 });
});

test("every wheel ticket matches the published odds",()=>{
 const draws=Array.from({length:1000},(_,i)=>drawTreasure(i));
 wheelAwards.forEach((n,i)=>assert.equal(draws.filter(v=>v===n).length,wheelOdds[i]!*10));
 assert.throws(()=>drawTreasure(1000));
});
test("daily chests settle once and extra spins require a ticket that expires at midnight",()=>withDatabase(db=>{
 const user=db.getOrCreateGoogleProfile({providerUserId:"chests",email:"chest@example.com",displayName:"Chest"});
 const now=Date.UTC(2026,5,2),day=now/86400000;
 const action={op:"prize" as const,id:"chest-"+day};
 const bonus={op:"prize" as const,id:"bonus-"+day};
 assert.throws(()=>db.club(user.id,bonus,now));
 assert.throws(()=>db.club(user.id,{op:"buy",id:"solar-frame"},now));
 const before=db.club(user.id,undefined,now);
 const after=db.club(user.id,action,now);
 const receipt=after.seasonBoard!.receipt!;
 assert.equal(after.coins-before.coins,receipt.amount);
 assert.equal(after.seasonBoard!.prizes.some(p=>p.id===bonus.id),!!receipt.extraSpin);
 if(receipt.extraSpin)db.club(user.id,bonus,now);
 assert.throws(()=>db.club(user.id,bonus,now));
 assert.throws(()=>db.club(user.id,action,now));
 assert.throws(()=>db.club(user.id,bonus,now+86400000));
}));

test("journey validates claims, carries weekly vault, scores rivals and issues unique trophies",()=>withDatabase(db=>{
 const monday=Date.UTC(2026,11,7),day=86400000;
 const players=["Lara","Tariq","Ayo","Lin"].map(name=>{
  const u=db.getOrCreateGoogleProfile({providerUserId:name,email:name+"@example.com",displayName:name});
  return createPlayer({id:u.id,profileId:u.id,username:u.username,avatar:u.avatarId,accountType:"registered"});
 });
 const me=players[0]!.id;
 const read=(time:number)=>db.club(me,{op:"journey",task:"read"},time).journey!;
 assert.equal(read(monday).level,1);
 for(const task of ["pack","vault","level","gift","crest","mission","cup"] as const)assert.throws(()=>db.club(me,{op:"journey",task,size:8},monday));
 assert.throws(()=>db.club(me,{op:"journey",task:"showcase",ids:["forged"]},monday));
 const table=createGameState("LUCK01",players[0]!,undefined,monday);
 table.players=players;table.status="game_over";table.roomMode="online_quick_match";
 table.escapeOrder=players.slice(0,3).map(p=>p.id);
 table.championId=me;table.luckySeatId=me;table.bhabhiId=players[3]!.id;
 const start=db.getPlayerProfile(me)!.coins;
 for(let i=0;i<9;i++){
  table.matchId="cup"+i;table.updatedAt=monday+Math.max(i-2,0)*day+i*60000;
  db.recordSnapshot(table);db.recordSnapshot(table);
 }
 const sunday=monday+6*day+3600000;
 assert.equal(db.getPlayerProfile(me)!.coins,start+225);
 const board=read(sunday);
 assert.equal(board.rivals[0]?.wins,9);
 assert.equal(board.weeks[5]?.wins,9);
 assert.equal(board.vault,22);
 assert.ok(board.milestone>0);
 for(const task of ["level","pack","crest"] as const){
  db.club(me,{op:"journey",task},sunday);
  assert.throws(()=>db.club(me,{op:"journey",task},sunday));
 }
 const next=monday+7*day;
 assert.equal(read(next).cups.filter(c=>c.claim).length,3);
 for(const size of [8,16,32]){
  db.club(me,{op:"journey",task:"cup",size},next);
  assert.throws(()=>db.club(me,{op:"journey",task:"cup",size},next));
 }
 assert.equal(read(next).trophies.length,3);
 const vault=read(next).ready;
 assert.ok(vault>=22);
 assert.equal(db.club(me,{op:"journey",task:"vault"},next).journey?.receipt?.amount,vault);
 assert.throws(()=>db.club(me,{op:"journey",task:"vault"},next));
 assert.equal(read(next).ready,0);
 assert.equal(read(next+8*day).gift,80);
 db.club(me,{op:"journey",task:"gift"},next+8*day);
 assert.throws(()=>db.club(me,{op:"journey",task:"gift"},next+8*day));
}));

test("legacy history survives a restart and a rematch in the same room",()=>{
 const directory=mkdtempSync(join(tmpdir(),"club-migration-")),file=join(directory,"history.sqlite");
 const initial=new GameDatabase(file);
 const p=initial.getOrCreateGoogleProfile({providerUserId:"test",email:"test@example.test",displayName:"Migration"});
 initial.close();
 const raw=new DatabaseSync(file);
 const schema=String(raw.prepare("SELECT sql FROM sqlite_master WHERE name=?").get("match_history")!.sql);
 raw.exec("DROP TABLE match_history");
 raw.exec(schema.slice(0,schema.lastIndexOf(")"))+", UNIQUE(room_id, user_id))");
 raw.prepare("INSERT INTO match_history VALUES(?,?,?,?,?,?,?,?,?,?)").run("old","ABC",p.id,"quick",4,"win",1,2,500,1000);
 raw.close();
 new GameDatabase(file).close();
 const check=new DatabaseSync(file);
 try{
  check.prepare("INSERT INTO match_history VALUES(?,?,?,?,?,?,?,?,?,?)").run("second","ABC",p.id,"quick",4,"win",1,2,1000,2000);
  assert.equal(check.prepare("SELECT count(*) n FROM match_history").get()?.n,2);
  assert.equal(check.prepare("PRAGMA integrity_check").get()?.integrity_check,"ok");
 }finally{check.close();rmSync(directory,{recursive:true,force:true})}
});
