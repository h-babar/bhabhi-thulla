# Royal Stakes · 6.0.0

Virtual coins have no monetary value and cannot be redeemed or transferred. Stakes are optional. Android offers stakes after appearance setup. Guests, earlier clients and immediate rematches can play free. A new stake requires a new confirmation. The online wallet is separate from device-local offline rewards.

## Returns

| Seats | Net by finishing position |
| --- | --- |
| 2 | +100%, −100% |
| 3 | +100%, 0%, −100% |
| 4 | +100%, +40%, 0%, −100% |
| 5 | +100%, +40%, +25%, 0%, −100% |
| 6 | +100%, +40%, +25%, +10%, 0%, −100% |

Each player has an independent amount. Fractional profits round down. The stake is deducted once at reservation. A break-even finish returns that stake. Bhabhi receives zero back. No additional leave fee, win bonus or loss charge applies. Ranking calculations remain separate. Returns are issued by the game and can exceed the total amount reserved across all seats.

Quick matchmaking reserves at table assignment. Unmatched searches cost nothing. Private guests at the table confirm when ready and the host confirms at start. Only signed-in players can stake. A paid table needs at least two human participants and a single hand. Free players may be opponents. Bots covering seats keep the original finish and outcome for the owner.

Offline placement rewards are 100, 50, 25, 10 and 5 coins for eligible escape positions. Bhabhi loses up to 50 from the offline balance. Daily and weekly bonuses remain separate. Practice is free.

## Operations

The authenticated GET /api/wallet endpoint returns available and reserved amounts, up to 100 recent or active slips and 200 recent balance changes. Public match state never carries stakes. Match IDs associate stakes with results. Unfinished holds are refunded on process startup if the SQLite database survived, because live hands are in memory. Use a single process. The free Render filesystem is temporary. A reset can erase accounts, balances and receipts. See SEASON-5.md for optional external backup configuration.
