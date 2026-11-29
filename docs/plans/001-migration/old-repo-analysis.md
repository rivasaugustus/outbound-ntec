# Old repo analysis: siteProspec-o ("Cadência Outbound")

Source: https://github.com/chgarcia0907-tech/siteProspec-o (analysed 2026-11-29, read-only clone).

## What it is
Outbound prospecting tool for NTec hunters. Goal: book ATs (north-star = ATs booked/week).
Stack: **TanStack Start** (SSR + server functions) on Vite 8 + nitro, Vercel, React 19, react-query, supabase-js, zod 3, Tailwind 4/shadcn, recharts. Tests: Vitest + 25 Playwright specs (mock Supabase/Pipedrive).
External API: **Pipedrive only** (REST v2 + v1). No AI, no edge functions, no storage, no realtime.

## Features (routes in src/routes/_authenticated/)
importar (LinkedIn paste → contacts, rule-based enrichment) · hoje (daily 5-touch cadence queue, business days/holidays) · contatos (table, funnel lead→AT→proposta→aprovação→venda) · empresas · modelos (templates) · configuracoes (profile, cadence offsets) · inicio (weekly ATs vs goals) · ats (AT registry + event log, paste WhatsApp "Ficha") · tasks (live Pipedrive tasks) · admin: painel (competition, periods, groups, goals) and dashboard (safras, allocations, Pipedrive reconciliation, A/B, cohorts, stage timing).

## Data (supabase/, 39 migrations, ~35 tables)
- Core: profiles, settings, templates, message_templates, sector_templates, sectors (parent_id), companies, holidays, **contacts** (~40 cols, cadence + funnel timestamps).
- Competition: periods, groups, subgroups, period_members, period_snapshots, competition_settings.
- ATs: ats, at_eventos (append-only; trigger rebuilds ats), time_comercial.
- Pipedrive mirror: pd_cards, pd_card_etapas, pd_tasks, pipedrive_webhook_log.
- Dashboard: goals, safras, alocacoes, ciclo_metas, dashboard_parametros, dashboard_tempo_etapas, ab_testes, ab_versoes.
- Roles: user_roles + enum app_role(admin); admin granted by trigger on hardcoded emails.
- ~20 triggers/SQL functions with business logic (period stamping, funnel timestamps, at_eventos_apply, ranking() SECURITY DEFINER, suggest_persona…), several with TS twins.
- RLS: owner-only via auth.uid() on contacts/companies/templates/settings; ~15 tables service-role only.
- Auth: Supabase Auth, email+password, open signup. Planned (not built): Google login restricted to @polijunior.com.br, roles hunter/CN.

## Data access
- Browser → supabase-js directly (RLS) for hunter CRUD (useCadencia.ts, useAts.ts).
- 59 createServerFn (src/lib/*.functions.ts), mostly has_role check + service-role client.
- Public API routes (contracts to keep stable): planilha/*.csv + export-sheet (token), /api/public/ats (ATS_INGEST_TOKEN, used by criar-card skill), pipedrive/webhook (basic auth), pipedrive/sincronizar (daily Vercel cron, CRON_SECRET).
- **Most portable asset:** pure TS business logic in src/lib/*.ts with Vitest tests.

## Env var names
SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_PROJECT_ID (+VITE_*), SUPABASE_SERVICE_ROLE_KEY, ADMIN_PASSWORD, SHEET_EXPORT_TOKEN, PIPEDRIVE_API_TOKEN, PIPEDRIVE_WEBHOOK_USER, PIPEDRIVE_WEBHOOK_PASSWORD, CRON_SECRET, ATS_INGEST_TOKEN, (PIPEDRIVE_API_URL for e2e mock).

## Tenancy today
Single team. Per-user `user_id` on contacts, companies, templates, settings, ats, alocacoes, goals, period_members. Team structure periods → groups → subgroups → members. Dark theme only.

## Migration risks
1. Business logic in Postgres triggers: keep as raw SQL migrations or move into services (keep TS twins in sync).
2. RLS on auth.uid() + browser queries → must become server-side authz (Better Auth session + user_id/tenant filters).
3. auth.users FKs/triggers → map to Better Auth `user`; replace handle_new_user and email-based admin grant; existing password hashes won't transfer (reset or Google login).
4. ranking() / has_role RPCs to port.
5. Vercel cron → vercel.json crons in Next.
6. Keep external contracts stable: Pipedrive webhook URL, /api/public/ats, CSV URLs/tokens.
7. Hardcoded Pipedrive ids (pipeline 6, tag 34, stages, field keys) → config (and per-tenant later).
8. "Today" = São Paulo timezone.
9. Production data in the existing Supabase project needs ETL at cutover.
