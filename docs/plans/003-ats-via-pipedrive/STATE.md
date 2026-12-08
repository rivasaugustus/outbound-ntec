# State: Plan 003

- **Branch:** `feat/ats-via-pipedrive` (from origin/dev 9e5c7ee). No PR, no merge (user request).
- **Updated:** 2026-12-08
- **Current step:** P4
- **Last completed:** P3 (migration 20261208000100 applied on LOCAL outbound_dev only; read-only card fetch)
- **Next action:** P4 `processDeal` in services/pipedrive/at-sync.ts, shared write with the skill's marcar, webhook with after().

## Blockers
- none

## Decisions (user, 2026-12-08)
- New app (outbound-ntec), not the old siteProspec-o.
- Only outbound NTec cards (Canal de Entrada = Outbound); NTec inbound is ignored.
- Vercel Hobby: daily cron only; webhook is the main path.
- No Preview test.

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-12-08 | P1 | plan written; field keys and ids checked with getAccountContext | |
| 2026-12-08 | P2 | lib/outbound/pipedrive-at.ts: ficha parser, skill tasks, AT time, eligibility (outbound only), marcar from card, reschedule wait; 20 tests | |
| 2026-12-08 | P3 | migration pipedrive_at_sync + pipedrive_sync_run + field keys (Suborigem, Setor), applied on local only; services/pipedrive/card.ts (GETs only) | |
