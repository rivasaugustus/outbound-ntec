# ETL do app antigo (C2)

Carrega os dados do app antigo (`siteProspec-o`, Supabase) no esquema novo, seguindo
[`docs/data-model/mapping.md`](../../../docs/data-model/mapping.md).

O app antigo **continua em uso** enquanto isso. Por isso o ETL:
- **só lê** o banco antigo, e só por `pg_dump`. Ele lê a restauração local `outbound_old`, nunca o banco no ar;
- **pode ser rodado de novo**: cada rodada limpa as tabelas de domínio do destino e carrega tudo outra vez. Os logins (`user`, `account`, `session`, `verification`) ficam.

## Configuração: `web/.env.dev` (fora do git)

| Variável | Para quê |
|---|---|
| `OLD_DATABASE_URL` | Banco antigo, Session pooler. Usada só pelo `pg_dump`. |
| `DIRECT_URL` | Destino (o `outbound_dev` local). `ETL_TARGET_URL` tem precedência. |
| `ETL_SOURCE_URL` | Opcional. Restauração local. Padrão: o servidor do destino, banco `outbound_old`. |
| `ETL_ROLE_OVERRIDES` | Papéis no ciclo atual por e-mail: `a@x=LO+CN;b@x=GC`. Substituem os papéis que vieram do app antigo. |

O ETL lê só esse arquivo, nunca o `web/.env`, que aponta para o banco no ar. Ele não mostra URLs de conexão.

## Rodar (de `web/`)

```bash
pnpm exec tsx scripts/etl-from-old/backup.ts                     # pg_dump + restauração local
pnpm exec tsx scripts/etl-from-old/backup.ts --restore <arquivo>  # restaura um dump já feito
pnpm exec tsx scripts/etl-from-old/index.ts                      # carga no destino local
pnpm exec tsx scripts/etl-from-old/index.ts --cutover            # só na virada (C3): permite destino remoto
```

O dump e o relatório têm dados pessoais. Os dois vão para `~/Documents/outbound-backups/` (modo 600), fora do repositório e do vault. O console mostra só as contagens.

## Fases

| Fase | Arquivo | O que carrega |
|---|---|---|
| 0 | `phases/wipe.ts`, `phases/seed.ts` | Limpa o destino e carrega os padrões NTec (personas, cadência, etapas, feriados). |
| 1 | `phases/people.ts` | `member`, com o mesmo id do app antigo. Pessoas do time sem conta recebem um e-mail provisório `@pendente.invalid`. |
| 2 | `phases/config.ts` | Setores (mesmos ids), portes, mensagens (uma ativa por passo/setor/persona), feriados e metas de tempo por etapa. |
| 3 | `phases/time.ts` | Ciclos (mesmo id do período), participações, semanas (mesmo id da safra), meta de ATs da equipe, alocações e testes A/B (só o registro). |
| C2b–C2d | (a fazer) | Prospecção, ATs e espelho do Pipedrive, snapshots, caches, comparação e religar os logins. |

As regras puras ficam em `lib/transforms.ts`, testadas em `tests/unit/lib/etl-transforms.test.ts`.
