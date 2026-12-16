# Royal Season 5.0.0

Android build 35 connects to the updated game server. Deploy the server first. Real ads are disabled. Spins award virtual items only.

## Competition and rewards

The weekly cup uses ranked scores. Thursday selects up to eight entrants and Friday through Sunday resolve successive rounds by points. Players compete asynchronously. The winner can collect the prize the following week. Daily rewards reset at UTC midnight. A guest balance transfer credits at most 90 coins once per Google account.

## Operations

The free service uses temporary SQLite storage by default. Redeployments and restarts can erase player progress. A successful health check does not verify data retention.

For optional snapshots, provision a private Google Cloud Storage bucket with public access prevention and versioning. Configure the server Firebase project and application default credentials with read, create and replace access restricted to private/game-v1.sqlite. Use a server secret file for GOOGLE_APPLICATION_CREDENTIALS if needed. Set PRIVATE_SAVE_BUCKET to the bucket name only. Never package credentials in the app.

Run a single writer. Stop the old writer before starting a replacement. An empty local path restores the remote database after an integrity check. If both databases exist, startup stops to avoid overwriting either. Back up both copies and reconcile before restarting. Changed databases are copied every two minutes and on graceful shutdown. Monitor snapshot errors and test recovery off production. Progress since the last successful upload can be lost.

Player reports require manual review. Opt-in diagnostics cover JavaScript error fingerprints only. Translation coverage includes navigation, rules and selected game prompts. Some dynamic messages remain in English.
