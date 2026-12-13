# Royal Collection 4.7.0

Deploy the server from codex/royal-collection before using the new account screens. The Android client uses the existing API origin. No new secrets are needed.

## Keep player data

The checked-in Render example uses /tmp/bhabhi-thulla.sqlite. That path is temporary. Back up the existing SQLite database before deployment. Use a persistent path for SQLITE_PATH on a single server instance and restore the backup there before starting the service. Keep the same Firebase project. Startup creates the additional tables alongside the existing profiles. Check /health and verify an existing player's balance before inviting players.

## Check with two signed-in accounts

1. Become friends, then open Friends and choose New group. Invite the second player. Accept on their Friends page. Refresh updates immediately and the group list also refreshes every 30 seconds while open.
2. With both players online and available, use Invite group. Check that the second player can join the same private lobby. The host can also share a lobby link. Private games do not count toward ranked goals.
3. Use Quick Match with other human players. Finish without leaving or bot coverage. Open Events and Daily challenges. Claim each completed goal and open Daily treasure after all three. Progress resets at 00:00 UTC. Existing daily login rewards are separate.
4. From Home, open Royal Collection. Confirm a purchase, equip it and verify the effect at a table. Remove restores the regular selection. Purchases spend account coins only. Check the balance and inventory after signing in again and restarting the service.
5. Settings offers English, Urdu, Hindi and Punjabi for navigation and selected actions. Some instructions and game text remain English.
