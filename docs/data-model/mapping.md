---
tipo: especificacao
status: rascunho para revisão (D10)
tags: [outbound-ntec, data-model, migracao, etl]
criado: 2026-11-29
---
# Mapeamento: app antigo → modelo novo (base do ETL)

- **Fonte:** o projeto Supabase do app antigo, com as colunas finais tiradas de `src/integrations/supabase/types.ts` (34 tabelas).
- **Destino:** [web/prisma/schema.prisma](../../web/prisma/schema.prisma).
- **Legenda:**
  - **→** migra para;
  - **✂** descartado;
  - **ƒ** passa a ser derivado (calculado, não gravado);
  - **⚠** exige conciliação ou decisão na migração.

**Regra geral do ETL (P6.6):**
1. Fazer um `pg_dump` completo do projeto antigo e guardar como arquivo, para que nada se perca, inclusive o que for marcado com ✂.
2. Rodar o ETL numa cópia (dry-run).
3. Comparar as contagens e o ranking por hunter com o app antigo.
4. Só então fazer a virada.

## Ordem de carga
1. Pessoas: `auth.users` + `profiles` + `user_roles` + `time_comercial` → `user`/`member`.
2. Configuração: `sectors`, porte, personas, `message_templates`, `sector_templates`, `holidays`, cadência, etapas do Pipedrive.
3. Tempo: `periods` → `cycle`; `period_members` → `cycle_member`; `safras` → `week`; `alocacoes` → `allocation`.
4. Prospecção: `companies` → `company` + `company_prospection`; `contacts` → `contact` + `approach` + `touch` + `contact_response` + `resumption`.
5. ATs: `ats` + `at_eventos` → `at` + `at_event` + `at_pipedrive_activity`.
6. Espelho: `pd_cards`, `pd_card_etapas`, `pd_tasks`, `pipedrive_webhook_log`.
7. Competição: `period_snapshots` → `cycle_snapshot`.
8. Recalcular os caches: `lastActivityAt`, `approach.status` e o resumo de `at`. (C2d: o resumo de `at` já sai do log na fase 5; `lastActivityAt` = o mais recente entre criação, importação, envio, resposta e AT marcada; cadência de rodada 1 terminada → DONE/CADENCE_FINISHED, `closedAt` = último envio. Depois: comparação por ciclo e hunter e religar os logins por e-mail.)

---

## Pessoas
| Antigo | Novo | Notas |
|---|---|---|
| `auth.users` (id, email) | `member.id` (**mesmo id**) + `member.email`, com `userId` nulo | **Nenhum `user` do Better Auth é criado no ETL.** Todo vínculo do domínio aponta para `member.id`, então os ids antigos ficam preservados ali. No primeiro login Google, o Better Auth cria o `user` e o hook liga `member.userId` pelo e-mail. E-mails fora do domínio são listados para revisão. |
| `profiles.id` | `member.id` (= id do `auth.users`) | |
| `profiles.display_name` | `member.displayName` | Se estiver vazio, usa o nome do e-mail. |
| `profiles.email` | `member.email` | |
| `profiles.gender` | `member.gender` | masculino/feminino/sem_artigo → enum. |
| `profiles.message_name` | `member.messageName` | |
| `profiles.created_at` | `member.createdAt` | |
| `user_roles` (role=admin) | `member.isAdmin = true` | ⚠ O papel por ciclo (LO/GC) é definido pelo GC depois. A sugestão é dar LO+GC aos admins atuais no ciclo atual. |
| `time_comercial.login` | `member.login` | ⚠ Casar com o `member` pelo `user_id` ou pelo nome. Quem não tem `user_id` vira `member` sem login, e o e-mail é pedido ao LO. |
| `time_comercial.nome` | `member.displayName` (se o member for novo) | |
| `time_comercial.papel` (hunter/cn) | `cycle_member.roles` do ciclo atual | |
| `time_comercial.apelidos` | `member.aliases` | |
| `time_comercial.ativo` | `member.active` | |
| `time_comercial.pipedrive_user_id` / `pipedrive_hunter_option_id` | `member.pipedriveUserId` / `pipedriveHunterOptionId` | |
| `time_comercial.user_id`, `created_at`, `updated_at` | ligação / ✂ | |
| `admin_attempts` (todas) | ✂ | A senha de admin sai (B25a). |

## Configuração
| Antigo | Novo | Notas |
|---|---|---|
| `sectors` (id, name, parent_id, sort, active, created_at, updated_at) | `sector` (mesmos campos, mesmos ids) | |
| `companies.porte` (texto livre com CHECK) | `company_size` (um registro por valor distinto) + `company.sizeId` | |
| Personas (constante em `src/lib/personas.ts` + CHECK) | `persona` + `persona_rule` (regex de `PERSONA_RULES`) | `owner_operacao` = `isDefault`. |
| `message_templates` (code, step, body, updated_at) | `message_template` (code, step, body, version=1, sem setor/persona) | Texto padrão por passo. |
| `sector_templates` (sector_id, persona, step, code, body, updated_at) | `message_template` (code, step, sectorId, personaId, body) | |
| `templates` (por usuário) | ✂ | Não era usada no código. |
| `settings.offset1..5` (por usuário) | `cadence_step.offsetBusinessDays` (global) | ⚠ Usa os valores padrão (0,1,2,3,4) de `cadencia.ts`. Se algum hunter tinha valores próprios, ele é listado. Passos e canais vêm de `STEPS` em `cadencia.ts`. |
| `settings.user_id`, `updated_at` | ✂ | |
| `holidays` (date, name) | `holiday` | Igual. |
| `dashboard_tempo_etapas` (stage_id, meta_dias) | `pipedrive_stage.targetDays` | Nomes e ordem vêm de `src/lib/pipedrive.ts`. `funnelStage` e `countsAsAdvance` (108/31/33–36) vêm do mesmo arquivo e de B18. |
| `dashboard_parametros` (todas as colunas) | ✂ | Limiares dos dashboards antigos, que serão redesenhados. Ficam guardados no dump. |
| Constantes do Pipedrive em `pipedrive.ts` e `espelhoPipedrive.ts` (funil 6, etiqueta 34, chaves de campos) | `org_config` (pipelineId, labelId, pipedriveFieldKeys) | |
| `competition_settings` (start_date, end_date) | ✂ | Substituída por `periods`. ⚠ Confirmar que a data bate com o "Hacka 26.2". |
| `sync_settings`, `sync_log` | ✂ | Job da Lovable desligado. |

## Tempo e competição
| Antigo | Novo | Notas |
|---|---|---|
| `periods` (id, name, kind, status, started_at, closed_at, created_at) — ⚠ períodos com datas sobrepostas são listados para o LO ajustar (DM-15) | `cycle` (mesmo id; `code`/`name` = name; kind competicao→HACKATHON, ciclo→CYCLE; status active→ACTIVE, closed→CLOSED; `startsOn` = data local de started_at; `closedAt`) | ⚠ `notes` registra o regime de semanas daquele período (pedir ao Augustus, B24). |
| `period_members` (period_id, user_id, joined_at) | `cycle_member` (roles: HUNTER em ciclo, INGRESSANTE em hackathon) | |
| `period_members.group_id`, `subgroup_id`, `groups`, `subgroups` | ✂ como tabelas | A competição passa a ser individual (R14). Os nomes dos grupos continuam nos snapshots. |
| `period_snapshots` (hunter_id, points, frozen_at, demais contagens) | `cycle_snapshot` (memberId, points, frozenAt, `data` = JSON com sent1..5, contacts/leads/ats/propostas/aprovacoes/vendas_count, weekly_wins, first_at_bonus, group_name, subgroup_name, extra) | Só ciclos encerrados (C2c). Os snapshots das semanas juntadas ao ciclo aberto (Mc Leadinho S1–S3) **não** entram: a fórmula antiga não tem os campos de `week_score` (M, C, R, A, P…); o LO fecha essas semanas no app novo, que recalcula com os dados importados. Os pontos antigos vão para o relatório (comparação no C2d). |
| `safras` (period_id, numero, inicio, fim) | `week` (cycleId, number, startsOn, endsOn) | |
| `safras.cadencia_em`, `usa_alocacao` | ✂ | Conceito de safra (não usado, seção 7 do contexto). |
| `alocacoes` (safra_id, user_id, sector_id, subsector_id, created_at) | `allocation` (weekId, memberId, sectorId, subsectorId) | |
| `alocacoes.meta_empresas` | `week.companyTarget` | ⚠ Era por hunter; agora é igual para todos (B21). Usa o valor mais comum da semana, e as divergências são listadas. |
| `alocacoes.meta_contatos`, `motivo_meta_zero`, `dupla`, `vigente_desde`, `created_by` | ✂ | |
| `goals.ats_semana` (equipe, sem user/group) | `week.atTarget` das semanas do ciclo | ⚠ Metas por hunter ou grupo: ✂ (B22 = meta da equipe). |
| `goals` (envios_dia, l1_semana, passos_semana, no_prazo_pct) | ✂ | Ficam no dump. |
| `ciclo_metas` (todas as colunas) | ✂ | Ficam no dump. |
| `ab_testes` (nome, descricao, status, conclusao, safra_inicial_id, safra_final_id) | `experiment` (start/end = semanas correspondentes) | ⚠ O app antigo comparava *dimensões* (porte, setor, persona) por safra. O novo compara *mensagens* (B15). Testes antigos migram só como registro, sem variantes. |
| `ab_testes.dimensao`, `ab_versoes` | ✂ | Ficam no dump. |
| SQL `ranking()` | ƒ consulta com `scoring_rule` | Corrige o bug do dia UTC e o uso de `updated_at` como data de resposta. |

## Prospecção
| Antigo | Novo | Notas |
|---|---|---|
| `companies.name` | `company.name` + `nameKey` | ⚠ **Duplicatas:** várias `companies` com o mesmo `nameKey` (prospectadas por hunters diferentes) viram **uma** `company`, com várias `company_prospection`. Quando setor ou porte divergem, vale a mais recente e as divergências são listadas. |
| `companies.id` | `company_prospection.id` (mesmo id) | Preserva os vínculos `contacts.company_id`. |
| `companies.user_id` | `company_prospection.memberId` | |
| `companies.week_start` | `company_prospection.prospectedOn` + `weekId` (a semana que contém a data) | |
| `companies.created_at` | `company_prospection.createdAt` | `lastActivityAt` é recalculado no passo 8. |
| `companies.period_id` | ƒ | A semana já aponta para o ciclo. |
| `companies.gender`, `sector_id`, `subsector_id`, `porte` | `company.gender`, `sectorId`, `subsectorId`, `sizeId` | |
| `companies.updated_at` | `company.updatedAt` | |
| `contacts.id` | `approach.id` (mesmo id) | Preserva o vínculo `ats.contact_id` → `at.approachId`. |
| `contacts.name` | `contact.name` + `nameKey` | Contatos com o mesmo nome + empresa **reaproveitam** um único `contact` (B6). |
| `contacts.company_id` | `contact.companyId` (empresa da prospecção) + `approach.companyProspectionId` | |
| `contacts.company` (texto), `company_gender` | ⚠ | Se `company_id` for nulo: o texto é ligado à empresa de mesmo `nameKey`; senão cria-se `company` (setor "Não classificado", ⚠ lista para o LO) **sem** `company_prospection` (decisão do usuário 2026-12-07: nome digitado nunca bloqueou empresa no app antigo). Texto vazio → contato "sem empresa". |
| `contacts.sector` (texto livre antigo) | ✂ | Fica no dump. O setor vem da empresa (B19). |
| `SECTOR_PAIN` (código, dor por área do contato: TI, RH…) | ✂ | Não migra: a dor agora é por setor da empresa (`sector.pain`, A3b) e começa vazia; o LO preenche em Setores e portes. |
| `contacts.job_title`, `headline`, `phone` | `contact.jobTitle`, `headline`, `phone` | |
| `contacts.persona` | `contact.personaId` e `personaSuggestedId` (= mesma persona) | |
| `contacts.sem_whatsapp` | `contact.noWhatsapp` | |
| `contacts.user_id` | `approach.memberId` | |
| `contacts.period_id` | `approach.cycleId` | ⚠ Se for nulo, usa o ciclo que contém `created_at`. |
| `contacts.created_at` | `approach.importedAt` + `weekId` | |
| `contacts.connected_at` | `approach.connectedOn` | |
| `contacts.step1_date` | `approach.cadenceStartOn` | |
| `contacts.sent1_at..sent5_at` | `touch` (um por passo preenchido, `round = 1`: step, canal de `STEPS`, `sentAt`, `sentOn`) | `plannedOn` é recalculado com o motor novo (`lib/outbound/cadence.ts`: data encadeada pelo envio real do passo anterior, em dias úteis com feriados); `isLate = sentOn > plannedOn` (decisão 2026-12-05, A3a). Passo de WhatsApp vazio com `sem_whatsapp` **não** vira linha: o motor calcula esses passos como "não se aplica" a partir de `contact.noWhatsapp` (uma linha `skipped` encadearia do dia da migração). `templateId` é ⚠ desconhecido no histórico (fica nulo, exceto o toque de origem da resposta, abaixo). |
| `contacts.status` | `approach.status` + `closeReason` | aguardando→WAITING (com empresa do hunter → IN_CADENCE a partir do dia da carga, decisão do usuário 2026-12-14: no app antigo o "aguardando" já ficava na fila do LinkedIn 1); em_cadencia→IN_CADENCE; respondeu+positiva sem AT→CONVERSATION; respondeu+negativa→DONE/NEGATIVE_REPLY; respondeu sem tipo→CONVERSATION ⚠; com AT→AT_BOOKED; concluido→DONE/CADENCE_FINISHED; descartado→DISCARDED. Prioridade (C2b): descartado › AT (`ats` ou `at_marcada_em`) › resposta › status. **Resposta sem data** (antes de 15/11, quando `respondeu_em` passou a existir) → POSITIVE no dia do último envio (decisão do usuário 2026-12-07); `lead_em` e `at_marcada_em` também geram uma resposta POSITIVE quando não houver outra. Passo vazio antes de um enviado → toque `skipped` (exceto WhatsApp de "sem WhatsApp"). Início da rodada = `step1_date`, senão o primeiro envio. **Hackathon encerrado:** contatos importados até o encerramento ficavam arquivados no app antigo (`splitHackathon`); as abordagens abertas são encerradas (aguardando/cadência → CLOSED_BY_HUNTER, conversa → CONVERSATION_CLOSED, `closedAt` = encerramento; decisão do usuário 2026-12-07). |
| `contacts.respondeu_em`, `resposta_tipo`, `resposta_etapa` | `contact_response` (round 1: respondedOn, kind, originStep) | O app antigo não tinha rodadas: todo o histórico é rodada 1. |
| `contacts.resposta_modelo` | `touch.templateId` do passo `resposta_etapa` (por `code`) | ⚠ Quando o code não for encontrado, fica nulo. |
| `contacts.retomar_em`, `retomar_motivo`, `retomada_marcada_em`, `retomado_em` | `resumption` (resumeOn, reason, createdAt, resumedAt) | |
| `contacts.at_marcada_em`, `at_registrado_em` | ⚠ conciliação com `at` | Contato com `at_marcada_em` e sem linha em `ats` → cria `at` (origin IMPORT, bookedAt = at_registrado_em ou at_marcada_em ao meio-dia; hunter, ciclo, abordagem e contato = os da abordagem; o status da abordagem não muda). **Card (C2c, decisão do usuário 2026-12-07):** liga ao único card outbound cujo título ("[tag] Empresa - Prospect") tem a mesma chave de empresa e de nome, ainda sem AT; o horário vem da task "AT - ..." do card e o status/etapa pelas regras do A4b (`eventsFromPipedrive`, eventos PIPEDRIVE_SYNC com as mesmas refs do sync diário, que então não reescreve nada). Sem card único → fica SCHEDULED (pendente). As duas listas vão para o relatório. |
| `contacts.lead_em`, `lead_registrado_em` | ⚠ → `contact_response` POSITIVE quando não houver resposta registrada | "Lead" no app antigo = respondeu positivo. |
| `contacts.proposta_em`, `proposta_registrado_em`, `aprovacao_em`, `aprovacao_registrado_em`, `vendido_em`, `vendido_registrado_em` | ƒ / ✂ | A verdade passa a ser o Pipedrive (`pd_deal_stage`). ⚠ Os casos sem card no espelho são listados (ficam no dump). |
| `contacts.updated_at` | `approach.updatedAt` | |

## ATs
| Antigo | Novo | Notas |
|---|---|---|
| `ats.id` | `at.id` (mesmo id) | |
| `ats.tipo`, `status`, `status_em` | `at.type`, `status`, `statusAt` | agendada→SCHEDULED, realizada→DONE, no_show→NO_SHOW, cancelada→CANCELED. |
| `ats.registrada_em` | `at.bookedAt` | Define a semana em que a AT conta (B17). |
| `ats.agendada_original`, `agendada_atual` | `at.scheduledOriginal`, `scheduledCurrent` | |
| `ats.user_id` / `hunter_login` | `at.hunterId` + `at.cycleId` | ⚠ Resolver pelo `user_id`; se não houver, por `member.login`/`aliases`. **Sem hunter resolvido → a AT carrega com `hunterId` nulo e vai para a fila de conciliação** (o CHECK `at_hunter_or_queue` exige que ela fique sem abordagem até ser conciliada). `cycleId` = ciclo que contém `registrada_em`. |
| `ats.cn_login` | `at.cnId` | Por login/aliases. |
| `ats.contact_id` | `at.approachId` + `contactId` | Nulo = fila de conciliação. |
| `ats.prospect`, `empresa`, `cargo`, `linkedin`, `canal`, `motivo_prospeccao` | `at.prospectNameRaw`, `companyNameRaw`, `jobTitleRaw`, `linkedinRaw`, `channelRaw`, `prospectingReason` | |
| `ats.setor` | ✂ | Vem da empresa (B19). |
| `ats.resposta_etapa`, `resposta_modelo` | ✂ | Já estão em `contact_response` e `touch`. |
| `ats.ficha_original`, `mensagem_ficha` | `at.fichaRaw`, `fichaMessage` | |
| `ats.origem` | `at.origin` | app→APP, skill→SKILL, planilha→IMPORT. |
| `ats.pipedrive_deal_id`, `person_id`, `org_id`, `stage_id` | `at.pipedrive*` | |
| `ats.pipedrive_activity_{at,tp1,tp3,tp4}_id` | `at_pipedrive_activity` (kind = at/tp1/tp3/tp4) | |
| `ats.created_by`, `created_at`, `updated_at` | ✂ / `at.createdAt` / `at.updatedAt` | |
| `at_eventos` (at_id, evento, ocorrido_em, horario_anterior, horario_novo, motivo, autor, origem, pipedrive_ref, pipedrive_stage_id, created_at) | `at_event` (mesmos campos; evento marcada→BOOKED, remarcada→RESCHEDULED, no_show, realizada→DONE, cancelada→CANCELED, reaberta→REOPENED, etapa_pipedrive→PIPEDRIVE_STAGE; origem pipedrive_webhook→PIPEDRIVE_WEBHOOK, pipedrive_reconciliacao→PIPEDRIVE_SYNC) | O trigger append-only é BEFORE UPDATE/DELETE por linha: não barra o INSERT da carga nem o TRUNCATE da limpeza. Status, horário atual, `statusAt` e etapa da AT vêm do log (`summaryOf`); quando o resumo antigo difere, vale o log (listado). |

## Espelho do Pipedrive
| Antigo | Novo | Notas |
|---|---|---|
| `pd_cards` (deal_id, titulo, status, pipeline_id, stage_id, org_id, person_id, outbound, canal_entrada, cargo, porte, etiquetas, valor, moeda, lost_reason, add_time, stage_change_time, won_time, lost_time, update_time, sincronizado_em) | `pd_deal` (equivalentes em inglês) | |
| `pd_cards.hunter_login` | `pd_deal.memberId` | Por login/aliases. Os que não casarem são listados. |
| `pd_card_etapas` (deal_id, stage_id, entrou_em, saiu_em) | `pd_deal_stage` | |
| `pd_tasks` (activity_id, deal_id, assunto, tipo, due_date, done, add_time, marked_as_done_time) | `pd_task` | |
| `pd_tasks.hunter_login` | `pd_task.memberId` | |
| `pipedrive_webhook_log` (id, evento, objeto_id, payload, recebido_em, processado_em, erro) | `pipedrive_webhook_log` | Só os últimos 90 dias. O resto fica no dump. |

## Funções e triggers antigos
| Antigo | Destino |
|---|---|
| `has_role`, todas as RLS policies e os GRANTs por coluna | ✂ → permissões no service (DM-07). O RLS fica ligado sem policies para fechar a API (DM-12). |
| `handle_new_user`, `grant_admin_on_confirm` | → hook do Better Auth (ligar `member` pelo e-mail; `ADMIN_EMAILS`). |
| `stamp_contact_period`, `join_active_period` | → service de importação e de cadastro. |
| `stamp_funnel_registered_at`, `stamp_respondeu_em`, `stamp_resposta_origem`, `match_persona`, `suggest_persona`, `stamp_retomada` | → services (com testes portados de `src/lib/*.test.ts`). |
| `ats_before_insert`, `at_eventos_before_insert`, `ats_log_marcada`, `at_eventos_apply` | → service de AT (DM-05). |
| `contact_copy_company`, `company_sync_contacts` | ✂ (sem cópias, DM-02). |
| `company_check_sector`, `sector_check_level` | → [integrity.sql](integrity.sql). |
| `safras_valida`, `alocacoes_valida`, `safras_usa_alocacao_valida`, `safras_cadencia_padrao` | ✂ / `allocation` UNIQUE(weekId, memberId) + trigger de setor. |
| `touch_updated_at` | → `@updatedAt` do Prisma. |
| `ranking()` | → consulta com `scoring_rule` (bug do UTC corrigido). |

## Relatório que o ETL precisa produzir (⚠)
1. Usuários sem e-mail do domínio e logins sem `member`.
2. Empresas fundidas por `nameKey`, com divergências de setor ou porte.
3. Contatos sem `company_id`.
4. `at_marcada_em` sem AT, e AT sem contato (fila de conciliação).
5. ATs sem hunter resolvido.
6. Respostas sem tipo.
7. `meta_empresas` divergente dentro da mesma semana.
8. Hunters com offsets de cadência personalizados.
9. Contagens antes e depois por ciclo e por hunter: empresas, contatos, toques, respostas, ATs. Mais o ranking do último ciclo, com e sem a correção do UTC.
