# Player storage

Production runs one Render instance with THULLA_NEON_URL in the Render environment. The server uses the Neon HTTP driver and the restricted thulla_server role. Do not include a URL in the APK, Git, screenshots, or diagnostic messages. The SQL file records the initial schema and must not be rerun on an existing project.

PostgreSQL is authoritative. Each record in thulla.records is keyed by logical table and SQLite row ID. The in-memory game database is restored on startup. Schema-owned achievement definitions are seeded from code. Writes are grouped into atomic revision-checked batches with a retry token. API responses and room broadcasts wait for a save barrier. An abrupt process loss can discard changes that have not yet committed. Only one server can write. Avoid deploying during active games. A competing writer fails closed. Never roll back to a pre-Neon server.

## Operations

- Check /health for storage=neon and saving=ready. Check thulla.head for the last durable revision. The response from the admin route includes the local writer status.
- Watch compute, storage and egress in Neon Usage. Upgrade the same project before reaching plan limits. The cached working set must also fit the Render instance. A full reload consumes egress.
- Restore playing rooms updated in the past ten minutes with a 12-second reconnect window. Other rooms expire and unresolved stakes are refunded once. Guest identity on a different device is not guaranteed.
- The first version of each changed row per UTC day is retained for up to seven UTC days in thulla.daily_undo. This history shares the same database. Keep independent encrypted backups for protection against project loss.

## Inspect daily recovery without changing live records

Use a separate Neon branch from the current database. Choose a date within the last seven UTC calendar days, including today. The following read-only query reconstructs records at the start of the chosen UTC day. Review totals, foreign keys, ranked games and wallet balances in isolation before any recovery. Never copy a single balance without its matching ledger and stakes.

```sql
WITH earliest AS (
 SELECT DISTINCT ON (kind,pos) kind,pos,prior
 FROM thulla.daily_undo
 WHERE day >= (now() AT TIME ZONE 'UTC')::date - 1
 ORDER BY kind,pos,day
)
SELECT r.* FROM thulla.records r
WHERE NOT EXISTS (SELECT 1 FROM earliest e WHERE e.kind=r.kind AND e.pos=r.pos)
UNION ALL
SELECT kind,pos,prior FROM earliest WHERE prior IS NOT NULL;
```

