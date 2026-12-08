# State: Plan 002 (new app)

- **Branch:** one `feat/<slice>` per slice off `dev`, PR into `dev`. (`dev` fast-forwarded to `main` on 2026-11-30 after PR #1 was merged.)
- **Updated:** 2026-12-08 (#53 and release #54 merged; production on the new code).
- **Current step:** C3 (cutover), paused by the user on 2026-12-08 ("will do this later"). The live DB holds the ETL load of 2026-12-07 (old-app dump 22:38 UTC = 19:38 Brasília). Production (`outbound-ntec.vercel.app`) runs the new code since #54 (merged 2026-12-08 13:32 UTC). Integrations are NOT switched yet.
- **Last completed:** production check 2026-12-08: `POST /api/public/pipedrive/webhook` → 401 and `GET /api/public/pipedrive/sincronizar` (cron) → 401 (configured); `POST /api/public/ats` → **503 "Não configurado: ATS_INGEST_TOKEN"** (the deploy has no value for it). Before that: C3 ETL on live (live dump `live-new-before-cutover-20261207-193736.dump`; live config = seed by hash; 4,095 approaches, 11,068 sends, 422 replies = 387 + 35 AT-only, 86 ATs, 748 cards, 10,303 webhooks, 159 templates, 17 snapshots; 1 login relinked; `ETL_TARGET_URL` removed from `.env.dev`).
- **Next action (resume checklist):**
  1. User: in Vercel, make sure `ATS_INGEST_TOKEN` is set for **Production**, then redeploy the latest production deployment (env vars only load at build). Agent: `POST /api/public/ats` must answer 401, not 503.
  2. User: **freeze the old app** (read-only). Agent: fresh old-app dump (`backup.ts`), dry-run, then live dump + ETL `--cutover` (set `ETL_TARGET_URL` in `.env.dev` for the run only, remove it after) to bring in what was entered after 19:38 on 2026-12-07. **Only before step 3**: after the switch a re-run wipes real data. (If the user skips the re-import, data entered in the old app after 19:38 must be re-entered by hand.)
  3. User (needs Pipedrive/Claude access): register the Pipedrive webhook (`https://outbound-ntec.vercel.app/api/public/pipedrive/webhook`, Basic auth = webhook user/password, deal + activity events); point the criar-card skill at `https://outbound-ntec.vercel.app/api/public/ats` with `ATS_INGEST_TOKEN`; update the CSV links; hunters log in with Google (everyone clicks **Sair** and logs in again before using the calendar; agent then confirms `refreshToken IS NOT NULL`, else add `prompt: "consent"`); old app read-only for one cycle.
  4. Then C4: revisit `docs/FORKING.md` with the cutover steps and close the plan.
  5. (Optional, before real E2E flows) User: GitHub Actions secrets `BETTER_AUTH_SECRET` and `DATABASE_URL` of a TEST database.

## Blockers
- None.

## Open questions for the user
- Which database does the Vercel preview use? If it is the real Supabase, data created there while testing is real (asked since B2a, still unanswered).

## Notes
- User decisions 2026-12-07 (C2b): contacts without `company_id` → the typed name becomes a company in "Não classificado" with **no prospection** (no lock, as in the old app; the LO classifies ~509); open approaches of the closed Hacka 26.2 are **closed** at import (the old app archived them: `splitHackathon`); undated old replies (211, before 2026-11-15) → POSITIVE on the last send (raises Hacka/Mc Leadinho reply rates vs the old dashboards, which ignored them). Contacts are reused by name only when they have a company.
- C2c deviation (2026-12-07): the old week snapshots of Mc Leadinho S1–S3 were meant to "map to Oficial's weeks", but `week_score` holds the new formula's fields (M, C, R, A, P, F, Nota), which the old rows don't have. They are **not loaded**; the LO closes S1–S3 in the new app (recomputed from the imported data) and the old points are in the report for C2d. Only closed cycles get `cycle_snapshot` (Hacka 26.2: 17).
- For C2c/C2d (from the C2b review): C2d's recompute must cover `approach.status` too (mapping step 8): an IN_CADENCE approach whose round is finished becomes DONE/CADENCE_FINISHED (A3a gap). C2c's AT linking must not flip the one discarded-with-AT approach to AT_BOOKED (`services/ats/shared.ts:69` sets it unconditionally). Hacka's 67 AT_BOOKED approaches stay open (AT status, not cadence).
- User decisions 2026-12-07 (B8, context B10b): two parallel tracks (LinkedIn 1/2/3 and WhatsApp 1/2); WhatsApp 1 starts 1 business day after LinkedIn 1 is **sent**; no daily WhatsApp cap; only the **lateness** of WhatsApp drops out (never late; sends and replies still count everywhere); a reply on either channel, an AT or a discard ends both tracks. Effect: "% on time" goes up (WhatsApp sends always on time).
- User decision 2026-12-07 (C2, first real report): the old "Mc Leadinho", "Semana 2" and "Semana 3 (+provas)" periods (week-only, inside "Mc Leadinho (Oficial)", which holds S1–S3) are **merged into Oficial** (`mergeWeekPeriods`): their contacts, companies and members go to it, their snapshots map to its weeks. The HUNTER+CN question is moot: the real data has no mixes (6 HUNTER, 5 CN in the current cycle).
- User answers 2026-12-07 (C2): the new app's live DB has **only test data**, so the cutover may wipe and reload the domain tables (logins `user`/`account`/`session` are kept and members relinked by e-mail). Old-app admins: the user **named the roles per person** in the current cycle (one LO+CN, two GC); the list lives in `web/.env.dev` as `ETL_ROLE_OVERRIDES` (kept out of git: personal e-mails).
- User answers 2026-12-07 (A6): 1-hour slots; copied text "terça (16/12) às 10h ou 14h; quarta (17/12) às 9h"; a CN without calendar access is unavailable; OK to add the free/busy scope and re-login everyone. Data import: the old app stays in use, so the ETL only reads the old DB and must be re-runnable (second migration at the cutover).
- User answers 2026-12-06: a Competição week freezes when the **LO closes it** (button), and afterwards shows the **official result only** (no live column). A/B tests are **set up before** the weeks are allocated (`experiment_member`).
- Competição (user decision 2026-12-05): the competition is weekly (Hunter da Semana ranking per week); the cycle view is the sum of each hunter's weekly Notas.
- Scoring (user decision 2026-12-05, P2): Hunter da Semana formula as given by the user (Nota = Pontos × F; spec in `web/docs/API.md`). Follow-up decisions: an AT canceled before its time leaves C; a past AT with no outcome is pending (out of C and R); the lead belongs to the AT's hunter (card's Hunter only without an AT). `scoring_rule` is unused.
- Old app code (`~/Documents/siteProspec-o`): user allowed read-only access on 2026-11-30 to port the import parser and its tests.
- Contacts may be "sem empresa" (user decision 2026-11-30): `contact.companyId` becomes optional in A2b.
- Template priority (user decision 2026-11-30, old app order): variant › subsector+persona › subsector › sector+persona › sector › persona › default (`lib/outbound/templates.ts`).
- Message variables + preview renderer: `lib/outbound/render-template.ts` (A3 fills real values).
- Frontend pattern (B2a): `page.tsx` (client) composes; `actions/` = SWR hooks + mutations via `@/lib/api-client`; `_utils/` pure + unit-tested; `_components/` take props/callbacks and are also rendered with sample data in `/componentes` (only visual check without a Google session). Dates: slice ISO strings (`@/lib/date-only`), never `new Date()` for display. The full DataTable waits for Contatos (B3).
- Activating a cycle requires an active GC in it (otherwise everyone would be locked out, since only the active cycle's roles count).
- Cadence steps can't be reordered or deleted (touches store the step number). User decision 2026-11-30: **drop the ↑/↓ arrows** on Cadência; deactivate or append instead.
- Base components: `web/src/components/app/ui` (import from `@/components/app/ui`); gallery `/componentes` is open without login only when `VERCEL_ENV !== "production"`.
- Access between cycles (user decision 2026-11-30): with no ACTIVE cycle, roles come from the most recent cycle the person has a role in (`services/auth/access.ts`). With an active cycle, only its roles count.
- Sidebar = `src/lib/nav.ts` (`navFor`), page access = `src/lib/route-guard.ts`; screens not built yet render `[...slug]` "em construção"; each slice adds a real route folder.
- No stacked PRs: each slice branches off `dev` (PR #3 got merged into its stacked base and had to be redone as #4).
- A1a/A1b not yet exercised against a real DB (no dev Supabase until C1): the 409 mapping for exclusion/check violations (P2039 + SQLSTATE 23P01/23514) is unit-tested on the error shape read from the Prisma 7 runtime. Closing a cycle does not yet write `cycle_snapshot` (A5).
- Prototype source: Claude artifact "Outbound NTec" (https://claude.ai/artifact/7TsMs3a5msXT9iXVhZKsXJ, version 1796044127-1dba).
- Old app screenshots: `docs/frontend/old-app-screenshots/` (local only, gitignored).
- Discard (confirmed by the user 2026-12-05, B3b): only WAITING/IN_CADENCE can be discarded; conversation/AT/done are closed by their own flows. This keeps "Desfazer" exact without storing the previous status.
- Lateness (decision 2026-12-05, A3a, from data-model README `touch` + B10/R5): late = past the touch's own chained planned date; the touches after a late one move along and are on time if done on their new date. The old app compared with the original schedule (every later touch stayed late). The ETL (C2) must compute `isLate` the same way.
- "Sem WhatsApp" is computed (WhatsApp steps don't apply), not stored as skipped touches, so the flag can be undone. Explicit skips (none in the UI yet) chain from the day they were recorded. Step 1 starts from `cadenceStartOn` (import day), not `connectedOn`.
- Known gap (A3a): if the LO deactivates every step a contact still had left, its approach stays IN_CADENCE with no next touch (out of the queue). Close those in `saveCadence` (with `reconcileCadence`) or in A5. Toggling "sem WhatsApp" already reconciles (closes/reopens).
- Queue = the hunter's IN_CADENCE approaches from every cycle (B20). Undo = only today's latest touch; reopens a CADENCE_FINISHED close.
- Message variables (user decisions 2026-12-05, A3b): [DOR_DO_SETOR] = the company's subsector pain, else its sector's (LO edits on Setores e portes); [RAPPORT] optional (empty → its line is removed); [DIA_SUGERIDO] typed by the hunter. The server sends body + computed values + manual fields + missing; the browser composes the final text. No company is always "missing" (old app `missingForMessage`), even if the text doesn't use it. Old texts with "na/da/com a/entre a [EMPRESA]" are normalized to the agreeing variables.
- Retomadas (A3c): "Encerrar" mid-cadence closes with `CLOSED_BY_HUNTER` (user decision 2026-12-05), so A3a's reopen paths (reconcile, undo touch), which only touch CADENCE_FINISHED, never reopen it. Closing a retomada on an already finished cadence keeps CADENCE_FINISHED. "Retomar depois" again with one pending = moves its date (old app). A response resolves the pending retomada; undoing that response makes it pending again (B4c), unless another one was scheduled since. The prototype's "Registrar contato avulso" is deferred (no model for an off-cadence message yet). Known gap: a reply can't be recorded on a CLOSED_BY_HUNTER approach (the lead writes back after the hunter gave up); supporting it needs `undoResponse` to restore that close. A discarded approach's pending retomada is hidden (list filters resumable statuses) and comes back on restore.
- Contact drawer: `contatos/_components/ContactDrawer` takes an approach id and fetches its own data, so Envios (B4) reuses it. Contatos has no column sorting (the API has no `sort`); the prototype's sort arrows were dropped.

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-11-29 | S1 | Plan 002 + prototype brief + design references | e8c38f9 |
| 2026-11-29 | — | Paused by the user; resume checklist written | faccd8a |
| 2026-11-29 | A0 | CI green on PR #1 (merged) | 252f370 |
| 2026-11-30 | B0 | Prototype captured, tokens, component list | 2be2b61 |
| 2026-11-30 | A1a | Cycles, weeks + targets, holidays API (+49 tests) | 9f0355d |
| 2026-11-30 | — | PR #2, #4 merged into `dev` | — |
| 2026-11-30 | B0 | Prototype approved (Evolução kept, Retomadas own page, dark only, Modelos visible to all); stray `[]()` removed from the brief | (this commit) |
| 2026-11-30 | A1b | People, roles, allocations API (+28 tests) | PR #5 |
| 2026-11-30 | B1a | Route guard, login, Aguardando, shell, template removed, between-cycles access | PR #6 |
| 2026-11-30 | B1b | Base components + gallery | (this commit) |
| 2026-11-30 | A1c | Sectors, sizes, personas API (+24 tests) | (this commit) |
| 2026-11-30 | A1d | Cadence steps, versioned templates, resolve (+21 tests) | (this commit) |
| 2026-11-30 | A1e | Company blocks + name normalization (+20 tests); A1 complete | (this commit) |
| 2026-11-30 | B2a | Ciclos e semanas screen + API additions (+16 tests) | (this commit) |
| 2026-11-30 | B2b | Pessoas e papéis + Alocações screens (+7 tests) | (this commit) |
| 2026-11-30 | B2c | Setores e portes + Personas screens (+8 tests) | (this commit) |
| 2026-11-30 | B2d | Cadência e mensagens, Modelos, Bloqueios screens; template priority = old app order (+5 tests); B2 complete | (this commit) |
| 2026-11-30 | A2a | Companies API: preview, register with lock, list, edit (+16 tests) | (this commit) |
| 2026-11-30 | A2b | LinkedIn import (old parser + tests), preview/commit, contact.companyId optional (+66 tests) | (this commit) |
| 2026-11-30 | A2b | Migration applied to Supabase (agent, as agreed) | — |
| 2026-11-30 | A2c | Contacts API: list/filters/ids, detail, edit, discard/restore (+12 tests); A2 complete | (this commit) |
| 2026-11-30 | B3a | Empresas + Importar conexões screens (+5 tests) | (this commit) |
| 2026-12-05 | A3a | Cadence engine, queue, mark sent/undo/bulk first step; Contatos Próximo envio + overdue dash + bulk LinkedIn 1 (+35 tests) | (this commit) |
| 2026-12-05 | B3b | Contatos + DataTable + contact drawer; discard semantics fixed (+15 tests, +3 e2e); B3 complete | (this commit) |
| 2026-12-05 | A3b | Message render (variables, missing data, WhatsApp link) on queue items; sector pain + Setores "Dor" (+15 tests, +1 e2e) | (this commit) |
| 2026-12-05 | A3c | Responses, retomadas (pause + round 2 + close), conversations, follow-ups; CLOSED_BY_HUNTER + one pending retomada index (+22 tests); A3 complete | (this commit) |
| 2026-12-05 | B4a | Envios de hoje screen (queue, message fields, copy/WhatsApp, sent/reply/retomar/discard with undo, Feitos hoje, other days); queue items carry track + sector (+8 tests, +3 e2e) | (this commit) |
| 2026-12-05 | B4b | Retomadas page + Envios Quadro view + shared Board; /api/resumptions returns today (+3 tests, +3 e2e) | (this commit) |
| 2026-12-05 | B4c | Registrar resposta in the contact drawer (detail returns today + canReply); undoing a reply restores its retomada; /conversas (follow-ups tick/edit/delete, encerrar, tabs, Quadro) (+10 tests, +5 e2e) | (this commit) |
| 2026-12-05 | A4a | Skill endpoint (old contract), AT linking (AT_BOOKED + auto positive reply), summary from the log, AT list/detail, reconciliation queue + link + set hunter; migration at.hunterRaw/cnRaw (+33 tests) | (this commit) |
| 2026-12-05 | A4b | AT status from Pipedrive: pure rules (golden tests), v2 client, per-AT sync with row lock (shared with remarcar), webhook (Basic, log, always 200) + daily cron (vercel.json, 90-day purge); outcome ids data migration (+31 tests) | ca815c2, PR #28 |
| 2026-12-05 | A4c | pd_* mirror: pure rules (golden tests), syncCards (outbound + AT cards, changed only, stages from /flow, tasks, hunter → member, re-resolved later from pd_deal.hunterRaw/hunterOptionId), wired into webhook + cron, POST /api/pipedrive/sync; migration pd_deal hunter raw (+17 tests); A4 complete | 54476b1, PR #29 |
| 2026-12-05 | B5a | ATs screen: /api/ats period (week/cycle by São Paulo day) + counts + stage names; table, strip, drawer with event log and Pipedrive lock; no Registrar AT (skill hint) (+10 tests, +3 e2e) | 4531775, PR #30 |
| 2026-12-05 | B5b | Conciliação screen (level badges, link after confirm, search, set hunter) + queue count in the rail and header tab (/api/ats/reconciliation/count) (+5 tests, +3 e2e) | 66d9648, PR #31 |
| 2026-12-05 | B5c | Conversas Quadro "AT marcada" column (booked: scheduled or met in the last 14 days); B5 complete (+1 test, e2e updated) | 405bb28, PR #32 |
| 2026-12-05 | A5a | Painel semanal API: GET /api/metrics/week (12 questions; pace vs target, ATs per sector/hunter, late today/week, prospection, rates by step/channel/template, conversion by sector/persona, advanced, retomadas, queue); pure rules lib/outbound/metrics.ts; 4 raw queries checked read-only on the live DB (+19 tests); ATs count as booked (B17, canceled/no-show included); pace rate from days before today | 49325ed, PR #33 |
| 2026-12-05 | A5a+ | Hunter da Semana (user spec): pure formula + agenda from at_event + funnel from pd_deal_stage, ranking, config in org_config.hunterScore (migration 20261205000500), GET /api/metrics/hunter-week, GET/PUT config; panel Q2 = top of the ranking (+26 tests, 1 replaced); only ATs Diagnósticas; panel Q2 scoped to the cycle | 9dca362, PR #33 |
| 2026-12-05 | A5b | Evolução series (GET /api/metrics/evolution: team + per hunter, late-open rebuilt from touch history) + Início header numbers (GET /api/metrics/home: team, own, leadership); shared helpers extracted; 3 raw queries checked read-only (+12 tests); company target only for hunters (ingressantes only in the hackathon); home meetings scoped to the cycle | 8d1de84, PR #34 |
| 2026-12-05 | B6a | Painel semanal screen (/painel): pace gauge, KPI cards, sectors + highlights, ATs per hunter, late/prospection, reply rates (step/channel/template), conversion tables; API adds prospect → AT per sector/persona (+6 unit, +3 e2e) | a412370, PR #35 |
| 2026-12-05 | B6b | Evolução screen (/evolucao): team charts + table, per-hunter small multiples; WeekChart component (crosshair + keyboard tooltip, goal steps, partial week dimmed) (+5 unit, +3 e2e) | e1687aa, PR #36 |
| 2026-12-05 | B6c | Início per role (/inicio): hunter (team slots, Minha semana board), CN (agenda by meeting date, Precisa de você, trend), LO (week in numbers with sparklines, team status, Preparar próxima semana), GC (roles, waiting, not logged in); API: listAts `meeting=this\|next`, home `leadership.nextWeek` (+3 integration, +10 unit, +4 e2e); CN and LO numbers each from one source (agenda / Evolução week) | 4cb7331, PR #37 |
| 2026-12-05 | A5c | Competição (GET /api/metrics/competition: weekly rankings + cycle sum) and CSV export (GET /api/exports/contatos, /api/exports/ranking; token or leadership session); A/B split to A5d (+14 tests; live read-only smoke ok) | 9feb133, PR #38 |
| 2026-12-05 | A5d | Testes A/B: /api/experiments CRUD (LO) + comparison per variant (leadership); variant written on the hunters' allocations of the test weeks, inherited by new/copied allocations (copy keeps the target's own); a chosen hunter must be allocated in a test week; conclusion editable after the cycle closes; comparison on Mon–Fri week dates (+14 tests; live read-only smoke ok) | 029de06, PR #39 |
| 2026-12-06 | B6d | Hunters screen (/hunters: week table with Situação, replies (pos.), drawer with weekly evolution) and Competição screen (/competicao: hero, cycle ranking bars, per-week table, weights + LO dialog, CSV links); week API adds replies/positive per hunter; Situação rule shared in lib/goal-signal; spec §6 columns in the week table (raw and smoothed rate); Testes A/B split to B6e (+14 unit, +4 e2e) | 3a40164, PR #40 |
| 2026-12-06 | A5e | Week close for Competição (week_score + week_score_row, POST/DELETE /api/metrics/competition/weeks/:weekId/close, LO, audit_log; frozen in Competição, CSV, Painel Q2) and experiment_member (A/B set up before allocating; backfill; composite FK); migration 20261206000100 (+5 tests, 6 rewritten) | 4221097, PR #41 |
| 2026-12-07 | plan | B1c expanded (user request): Google account photo everywhere Initials is used, refreshed at every login (`overrideUserInfoOnSignIn`), `GET /api/members/avatars` + `Avatar` with initials fallback; no migration. Order unchanged | (this commit) |
| 2026-12-07 | A5e deploy | PR #41 merged; migration 20261206000100_week_score_experiment_member applied (migrate status clean; diff only shows the raw integrity objects of integrity.sql) | e374796 |
| 2026-12-07 | B6e | Testes A/B screen (/testes-ab: cards with variants, rates, leader, small sample, conclusion; LO create/edit/status/delete, hunters before allocating) + Competição Fechar/Reabrir semana with confirmation and status line (opens on the week waiting to be closed; closing weights shown when they differ), WeightsDialog copy; reshaping hidden in a closed cycle; B6 complete (+11 unit, +3 e2e) | decf9b8, PR #42 |
| 2026-12-07 | B1c | Google photo as the avatar: overrideUserInfoOnSignIn, GET /api/members/avatars, Avatar (photo, initials fallback) on every screen + user menu + Aguardando; gallery sample; unit/route/service/e2e tests. No migration | a0c4c12, PR #43 |
| 2026-12-07 | B1c deploy | PR #43 merged; no migration | bf9b88e |
| 2026-12-07 | C4 draft | docs/FORKING.md: env, OAuth, migrations + seed (once, empty DB), org_config, Vercel, Pipedrive, skill, CSV, first access, branding, checklist. C4 left open until after C3 | 6b657a8, PR #44 |
| 2026-12-07 | C4 draft deploy | PR #44 merged; no migration | aca2e62 |
| 2026-12-07 | A6 | Cross calendar API: GET /api/calendar/availability, lib/outbound/slots.ts, calendar.freebusy scope + offline token, encrypted OAuth tokens; app roles only. No migration | 666bc0e, 6e9b234, PR #45 |
| 2026-12-07 | A6 deploy | PR #45 merged; no migration | 27c6fec |
| 2026-12-07 | B7 | Calendário tab (agendas, free-slot grid, chosen/all text, Copiar; leadership picks a hunter) + Envios "Sugerir da agenda"; gallery + unit + e2e. No migration; rebased on #45 | 71896b5, 61f965d, PR #46 |
| 2026-12-07 | B7 deploy | PR #46 merged; no migration | 8c02151 |
| 2026-12-07 | C2a | ETL foundation: backup/restore, guarded runner, wipe, defaults, phases people/config/time, private report; transforms unit tests; FORKING note on anon/authenticated roles. No migration | 6bab4c3, e01da71, PR #47 |
| 2026-12-07 | C2a dry-run | Real dump + restore; dry-run fixed: bigint Pipedrive ids cast, error details to a private file, week-only periods merged into their cycle (user decision) (+1 unit test). No migration | fix/c2-etl-merge-periods |
| 2026-12-07 | C2a dry-run | Role overrides: an override e-mail whose local part is a pending login replaces the `@pendente.invalid` placeholder; empty DIRECT_URL in .env.dev falls back to local outbound_dev | PR #48 |
| 2026-12-07 | C2b | Prospection phase: companies + typed-name companies, contacts/approaches/touches/responses/resumptions; pure rules + 10 unit tests; dry-run sends = old (10,978). No migration | feat/c2b-prospection |
| 2026-12-07 | B8 | Two cadence tracks: engine (`nexts`, per-track chaining, WhatsApp never late), queue per due touch, mark/undo per track, Contatos `dueSteps`; galleries + e2e; 741 unit/integration + 46 e2e (Chromium). No migration | feat/cadence-tracks |
| 2026-12-07 | B8 rebase | Rebased on #49; ETL `isLate` from the engine; C2b ETL tests to two-track dates; dry-run: sends 10,978, late 686 (LinkedIn) / 0 (WhatsApp); 752 tests | PR #50 |
| 2026-12-07 | C2c | ATs + events + AT tasks, IMPORT ATs (19 linked to an exact card, 51 pending), Pipedrive mirror, Hacka snapshots; 7 unit tests; dry-run clean. No migration | feat/c2c-ats |
| 2026-12-07 | C2d | Phase 7: finished cadences, lastActivityAt, old/new comparison (totals equal but replies +35, explained), proposals vs mirror, relink logins; 3 unit tests. No migration | feat/c2d-finish |
| 2026-12-07 | C3 ETL | Live dump, fresh old dump, ETL `--cutover` on live (counts = old; 1 login relinked), `.env.dev` target removed; source-stays-local fix + 2 tests. Integrations not switched: prod on old `main` | feat/c3-cutover |
| 2026-12-08 | C3 deploy | #53 + release #54 merged; prod webhook/cron 401, `/api/public/ats` 503 (ATS_INGEST_TOKEN missing in the deploy). Cutover paused by the user | docs/c3-status |
