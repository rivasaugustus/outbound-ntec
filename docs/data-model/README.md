---
tipo: especificacao
status: aprovado (D10) e aplicado no Supabase (3B, 2026-11-29)
tags: [outbound-ntec, data-model]
criado: 2026-11-29
---
# Modelo de dados: Cadência Outbound (rascunho v1)

> **Aplicado** no Supabase em 2026-11-29 (migrations `20261129000000_init`, `_integrity`, `_persona_rule_pattern_only`). O schema vivo é o `web/prisma/schema.prisma`.
> - Regras de negócio: [context.md](context.md), seção 14. Cada tabela abaixo cita as regras (B…) que atende.
> - Schema: [web/prisma/schema.prisma](../../web/prisma/schema.prisma), validado com `prisma validate`. SQL gerado: [migrations](../../web/prisma/migrations).
> - Integridade no banco: [integrity.sql](integrity.sql). Decisões e motivos: [decisions.md](decisions.md). Migração do app antigo: [mapping.md](mapping.md).

## Visão geral em 30 segundos
- **Fatos com dono e data.** Cada coisa que acontece é registrada **uma vez**, com quem fez e quando: empresa prospectada, toque enviado, resposta, AT marcada, evento da AT. As métricas por semana saem de "em que semana caiu a data do fato" (sem safra).
- **Duas fontes, fronteira clara.** Até a AT, a fonte é a plataforma. Depois dela, é o Pipedrive (as tabelas `pd_*` só espelham e o app não grava nelas).
- **Configuração é dado.** Cadência, mensagens, setores, personas, portes, etapas do Pipedrive, metas, pontuação e fuso horário ficam em tabelas, não no código.
- **Um registro por pessoa, várias abordagens.** `Contact` é a pessoa; `Approach` é cada vez que um hunter a prospecta. Quase todas as métricas do funil de outbound são contadas por `Approach`.

## Diagrama (núcleo)
```mermaid
erDiagram
  User ||--o| Member : "login de"
  Member ||--o{ CycleMember : "papéis por ciclo"
  Cycle ||--o{ CycleMember : ""
  Cycle ||--o{ Week : "semanas"
  Week ||--o{ Allocation : "setor do hunter"
  Member ||--o{ Allocation : ""
  Sector ||--o{ Allocation : ""
  Sector ||--o{ Sector : "subsetores"

  Company ||--o{ CompanyProspection : "prospectada por"
  Member ||--o{ CompanyProspection : ""
  Week ||--o{ CompanyProspection : "lote"
  Company ||--o{ CompanyBlock : "bloqueios manuais"
  Sector ||--o{ Company : ""

  Company ||--o{ Contact : "pessoas"
  Contact ||--o{ Approach : "abordagens"
  Member ||--o{ Approach : "hunter"
  CompanyProspection ||--o{ Approach : ""
  Approach ||--o{ Touch : "toques"
  Approach ||--o| ContactResponse : "resposta"
  Approach ||--o{ Resumption : "retomadas"
  Approach ||--o{ FollowUpTask : "follow-ups"
  Approach ||--o{ At : "ATs"

  CadenceStep ||--o{ MessageTemplate : "textos"
  MessageTemplate ||--o{ Touch : "texto usado"
  Persona ||--o{ Contact : ""
  Persona ||--o{ PersonaRule : ""

  At ||--o{ AtEvent : "log"
  Member ||--o{ At : "hunter / CN"
  At }o--o| PdDeal : "pipedriveDealId"
  PdDeal ||--o{ PdDealStage : "etapas"
  PdDeal ||--o{ PdTask : "tarefas"

  Experiment ||--o{ ExperimentVariant : "A/B"
  ExperimentVariant ||--o{ ExperimentMember : "hunters"
  Week ||--o| WeekScore : "competição fechada"
  WeekScore ||--o{ WeekScoreRow : "ranking congelado"
  ExperimentVariant ||--o{ MessageTemplate : ""
  ExperimentVariant ||--o{ Allocation : "hunter na variante"
```

## Tabelas por grupo

### 1. Pessoas e acesso (B1–B4, B25a)
| Tabela | O que é | Pontos-chave |
|---|---|---|
| `user`, `session`, `account`, `verification` | Better Auth (login Google) | Não mexer. `user.id` é uuid gerado pelo app. |
| `member` | Pessoa da equipe | Existe **antes** do primeiro login (é ligada ao `user` pelo e-mail) e pode **nunca** logar (CN que só aparece no Pipedrive). Guarda `login`, `aliases` e os ids do Pipedrive, usados para casar a skill e o Pipedrive. Pessoas saem com `active=false`, nunca são apagadas. `isAdmin` serve para o bootstrap (env `ADMIN_EMAILS`). |
| `cycle_member` | Papéis da pessoa num ciclo | `roles[]` com HUNTER, CN, LO, GC e INGRESSANTE. Uma pessoa pode ter vários papéis. O GC edita. |
| `audit_log` | Quem fez o quê | Ações destrutivas e de configuração. Substitui a senha de admin. |

**Permissões (aplicadas no service, não no banco):**
- `HUNTER` e `INGRESSANTE`: só os próprios dados.
- `CN` e `GC`: leitura de tudo do ciclo.
- `LO`: leitura de tudo e escrita na configuração.
- `GC`: edita `member` e `cycle_member`.
- `isAdmin`: tudo.

### 2. Tempo (B20–B22)
| Tabela | O que é | Pontos-chave |
|---|---|---|
| `cycle` | Ciclo (`26.2`) ou hackathon | `kind` CYCLE ou HACKATHON. **Nunca coexistem**: no máximo um período ATIVO e datas sem sobreposição (constraints). `notes` registra o regime de semanas da época (B24). |
| `week` | Semana definida pelo LO | Datas livres, **sem sobreposição dentro do ciclo** (constraint). `companyTarget` é o N empresas/hunter (B21) e `atTarget` a meta de ATs da equipe (B22). Os dois mudam semana a semana. |
| `allocation` | Setor do hunter na semana | Um registro por hunter por semana. Opcionalmente, `experimentVariantId` (A/B). |
| `holiday` | Feriados | Para calcular dias úteis da cadência. |

### 3. Configuração (B8, B14, B18, B23)
| Tabela | O que é |
|---|---|
| `org_config` | Linha única: fuso, dias de bloqueio (90), funil e etiqueta do Pipedrive, chaves de campos customizados, constantes do Hunter da Semana (`hunterScore`). |
| `sector` | Setores e subsetores (2 níveis, garantido por trigger). `pain` = texto de [DOR_DO_SETOR] nas mensagens; o do subsetor da empresa vale no lugar do do setor (decisão 2026-12-05, A3b). |
| `company_size` | Portes. |
| `persona`, `persona_rule` | Personas e regras: cada regra é uma regex JS completa, aplicada ao cargo e depois ao headline, por prioridade. Uma persona é a padrão. Lógica em `web/src/lib/outbound/persona.ts`, testada com os casos do app antigo. |
| `cadence_step` | **Estrutura única** da cadência: passo, canal e intervalo em dias úteis. Hoje: LinkedIn 1, WhatsApp 1, LinkedIn 2, WhatsApp 2, LinkedIn 3. A cold call entra como linha nova. |
| `message_template` | Texto de cada passo, opcionalmente por setor, persona ou variante A/B. **Editar cria versão nova**, então o toque sabe exatamente qual texto foi enviado. |
| `pipedrive_stage` | Mapa das etapas do Pipedrive para o funil (`FunnelStage`), com `countsAsAdvance` (Aprofundamento e Proposta) e meta de dias. |
| `scoring_rule` | Pesos por evento, padrão ou por ciclo. **Sem uso desde 2026-12-05:** o Hunter da Semana usa a fórmula de `lib/outbound/hunter-score.ts` com as constantes em `org_config.hunterScore`. |

### 4. Prospecção e cadência (B5–B15)
| Tabela | O que é | Pontos-chave |
|---|---|---|
| `company` | Empresa do núcleo | **Uma linha por empresa**, única por `nameKey` (nome normalizado, B5a). Setor da empresa = setor da análise (B19). |
| `company_prospection` | Cada vez que um hunter prospecta a empresa | `prospectedOn`, `weekId` (lote) e `lastActivityAt`. **Bloqueio (B5):** existe prospecção de *outro* hunter com `lastActivityAt` nos últimos 90 dias, ou um `company_block` vigente → recusa. `lastActivityAt` é atualizado pelo service a cada toque, resposta ou AT. |
| `company_block` | Bloqueio manual | Para empresa que já é cliente ou tem card aberto (P1). Com ou sem prazo. |
| `contact` | A pessoa | Identificada por `nameKey` + empresa, sem unicidade rígida (B6). Persona: `personaId` só quando o hunter confirma/corrige; vazio = "sugerida" (`personaSuggestedId`); a análise usa `personaId ?? personaSuggestedId`. `companyId` é opcional: contato "sem empresa" entra pela importação e o hunter completa depois (decisão 2026-11-30, migração `20261130000000_contact_company_optional`). `personaId` é a persona atual (corrigida) e `personaSuggestedId` a que a regra sugeriu (B14). `noWhatsapp` (B11). |
| `approach` | Uma prospecção do contato por um hunter | Hunter, ciclo, semana da importação, conexão, início da cadência e `currentRound` (rodada atual). `status`: WAITING → IN_CADENCE → CONVERSATION → AT_BOOKED, ou DONE/DISCARDED, com `closeReason` (CADENCE_FINISHED, NEGATIVE_REPLY, CONVERSATION_CLOSED, AT_BOOKED, DISCARDED, CLOSED_BY_HUNTER = encerrada pelo hunter em Retomadas no meio da cadência, decisão 2026-12-05). Uma retomada pendente pausa a cadência (sai da fila) sem mudar o status. |
| `touch` | Toque feito ou pulado | `plannedOn` (planejado no momento do envio), `sentAt`/`sentOn`, `isLate` ("cumprido atrasado", B10), `skipped` (só pulos explícitos; "sem WhatsApp" é calculado a partir de `contact.noWhatsapp`, B11), `templateId` (texto exato), `callOutcome` (cold call, B10a), `round`. **Os toques futuros não são gravados**: são calculados a partir do último toque feito + `offsetBusinessDays` em dias úteis. Por isso "andam junto" quando um toque atrasa (B10). Duas trilhas (B10b): cada passo encadeia no anterior da **mesma trilha** (LinkedIn × WhatsApp); `isLate` é sempre falso no WhatsApp. |
| `contact_response` | Resposta | Uma por rodada: POSITIVE ou NEGATIVE, `respondedOn` e `originStep` (qual toque converteu). |
| `follow_up_task` | Follow-up do funil de conversa | Criado pelo hunter depois da resposta positiva (B12). |
| `resumption` | Retomada | Data em que o contato volta à fila com o selo; `resumedAt` quando o hunter agiu (B13). Se ele decidir **recomeçar a cadência**, abre a **rodada 2** na mesma abordagem (`startedRound`), com os toques de novo a partir do passo 1, contados do dia em que recomeçou. Uma pendente por abordagem (índice único parcial); enquanto pendente, a abordagem sai da fila de envios. Uma resposta resolve a retomada pendente. |

### 5. ATs (B16–B18)
| Tabela | O que é | Pontos-chave |
|---|---|---|
| `at` | **Fonte única** de ATs | `bookedAt` define a semana em que conta (B17) e `cycleId` o ciclo. `approachId` nulo = **fila de conciliação do LO** (B16). `hunterId` é obrigatório fora da fila (B17a); dentro dela, pode estar nulo se a skill mandou um hunter desconhecido. Os campos `*Raw` são a entrada da skill (nome + empresa, e os logins de hunter e CN em `hunterRaw`/`cnRaw`, desde A4a), usados para conciliar; não são cópia do contato. `status` e `scheduledCurrent` são um resumo recalculado pelo service a partir dos eventos. |
| `at_event` | Log append-only | Marcada, remarcada, no-show, realizada, cancelada, reaberta e etapa do Pipedrive. Um trigger impede UPDATE e DELETE. Remarcação **não cria AT nova**, então não conta de novo (B17). |
| `at_pipedrive_activity` | Atividades do Pipedrive da AT | Antes eram 4 colunas fixas. |

### 6. Espelho do Pipedrive (somente leitura no app)
Tabelas `pd_deal`, `pd_deal_stage`, `pd_task` e `pipedrive_webhook_log`. São escritas apenas pelo webhook, pelo sync diário e pelo botão "Sincronizar agora". O hunter é resolvido para `memberId`, que antes era texto solto; o campo bruto fica em `hunterOptionId`/`hunterRaw` para resolver depois (A4c). O log do webhook é purgado aos 90 dias.

### 7. Teste A/B e competição (B15, B23)
- `experiment` e `experiment_variant`: o teste vai da semana X à semana Y, com variantes A e B. Cada variante tem os seus `message_template` e os hunters são ligados a ela pela `allocation` (uma alocação criada depois numa semana do teste herda a variante do hunter, A5d). A comparação (A5d) atribui o toque pela variante da alocação do hunter na semana do envio, a resposta pelo toque de origem e a AT pela resposta positiva.
- `scoring_rule` e `cycle_snapshot`: o ranking é calculado por consulta usando os pesos. No fechamento do ciclo, o resultado é congelado em `cycle_snapshot`.
- `week_score` + `week_score_row` (A5e, decisão do usuário 2026-12-06): o LO fecha cada semana da competição depois do domingo; o ranking Hunter da Semana fica congelado com os pesos daquele momento. Reabrir apaga a foto.
- `experiment_member` (A5e, decisão do usuário 2026-12-06: o teste A/B é montado antes da alocação): hunter → variante de um teste. A alocação do hunter numa semana do teste recebe a variante. FK composta garante que a variante é do mesmo teste (integrity.sql).

## Como o modelo responde ao dashboard semanal (context.md, seção 16)
"Semana" = intervalo `week.startsOn..endsOn`. Toda data local usa `org_config.timezone`.

| # | Pergunta | De onde sai |
|---|---|---|
| 1, 7 | ATs por setor e por hunter na semana | `at` com `bookedAt` na semana → `approach` → `contact` → `company.sectorId`; `at.hunterId` |
| 3, 7 | Estamos atrás da meta? | contagem acima vs. `week.atTarget` |
| 2 | Hunter da semana | Nota = Pontos × F (`lib/outbound/hunter-score.ts`): ATs marcadas (`at.bookedAt`), agenda e realizadas pelo log `at_event`, aprofundamento e proposta pela 1ª entrada em `pd_deal_stage` (ou ganho), semana de segunda a domingo |
| 5 | Quem está atrasado na cadência (hoje e na semana) | **Atrasado hoje:** abordagens IN_CADENCE cujo próximo toque calculado é < hoje. **Na semana:** `touch.isLate`, mais os toques pendentes vencidos. |
| 6 | Todo mundo cumpriu a prospecção? | `company_prospection` por hunter com `prospectedOn` na semana vs. `week.companyTarget` |
| 8 | Taxa de resposta por toque, canal e modelo | `contact_response.originStep` + o `touch` desse passo (canal, `templateId`) / toques enviados |
| 9 | Conversão resposta positiva → AT, e prospect → AT, por setor e persona | `approach` com resposta POSITIVE e com `at` / `approach` total, agrupados por `company.sectorId` e `contact.personaId` |
| 10 | ATs da semana que avançaram | `at.pipedriveDealId` → `pd_deal_stage` em etapas com `countsAsAdvance` |
| 11 | Retomadas que vencem na semana | `resumption.resumeOn` na semana e `resumedAt` nulo |
| 12 | ATs na fila de conciliação | `at.approachId IS NULL` |
| 4 | O que está convertendo mais | as consultas 8 e 9 com outros recortes (template, persona, porte, variante A/B) |

Todas essas consultas rodam **no banco** (agregação SQL, com os índices do schema), não no navegador.

## Verificação feita
- `prisma validate` no [web/prisma/schema.prisma](../../web/prisma/schema.prisma).
- [migrations](../../web/prisma/migrations) + [integrity.sql](integrity.sql) aplicados num **Postgres 17 real** (PGlite) com [integrity.check.mjs](integrity.check.mjs): **32 de 32 checagens passaram**. Cada regra bloqueia o que deve e aceita o que deve, e a API REST do Supabase fica fechada (RLS ligado, sem grants para anon/authenticated).

## Perguntas da revisão (respondidas em 2026-11-29)
1. Hackathon e ciclo podem coexistir? **Não.** O banco garante um período ativo por vez, sem sobreposição de datas.
2. Recomeço de cadência na retomada? **Rodada 2 na mesma abordagem.** `touch.round`, `contact_response.round` e `approach.currentRound`.

## O que fica para depois (não muda o schema)
- A regra de pontuação (P2): definida em 2026-12-05; as constantes ficam em `org_config.hunterScore`.
- Se ingressantes podem prospectar depois do hackathon (P3): é permissão por papel, no service.
- O redesenho das tarefas do Pipedrive e das coortes (P4): as tabelas `pd_task` e `pd_deal_stage` já existem.
- A integração com o Apollo (e-mail): o canal `EMAIL` já existe no enum.
