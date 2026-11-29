---
tipo: decisoes
status: rascunho para revisão (D10)
tags: [outbound-ntec, data-model, adr]
criado: 2026-11-29
---
# Decisões do modelo de dados

Formato curto: **decisão**, **por quê**, **alternativa descartada**.

## DM-01. Separar `Contact` (pessoa) de `Approach` (prospecção)
- **Decisão:** `Contact` é a pessoa, reaproveitada por nome + empresa (B6). `Approach` guarda o hunter, o ciclo, a semana, a cadência, a resposta e o status de cada prospecção.
- **Por quê:** a mesma pessoa pode ser prospectada de novo depois do bloqueio, por outro hunter ou em outro ciclo. As métricas precisam saber de qual tentativa estão falando.
- **Descartado:** um contato por prospecção (perde o histórico) ou tudo no contato (mistura as tentativas, como no app antigo).

## DM-02. Empresa única + `CompanyProspection` para o bloqueio
- **Decisão:** `company.nameKey` é único. O bloqueio é calculado sobre `company_prospection.lastActivityAt` (90 dias, configurável) e sobre `company_block`.
- **Por quê:** "a empresa é do núcleo" (B5), com histórico de quem prospectou e quando, e bloqueio que se estende com a atividade (R1).
- **Descartado:** uma coluna `blocked_until` na empresa (perde o histórico e precisaria de job para atualizar).
- **Concorrência:** o service trava a linha da `company` (`SELECT … FOR UPDATE`) na transação de cadastro, para que dois hunters não passem pelo bloqueio ao mesmo tempo.
- **Atenção:** a identificação pelo nome falha com grafias diferentes ("Itaú" e "Itau Unibanco"). Mitigação: normalização, aviso de nome parecido e o LO pode juntar duplicatas.

## DM-03. Toques como linhas; datas futuras calculadas
- **Decisão:** a tabela `touch` tem uma linha por toque feito ou pulado. A data planejada do próximo toque é calculada (último envio + dias úteis), não gravada.
- **Por quê:** "os toques andam junto" (R5) e a cadência pode mudar sem migrar nada (B9). A quantidade de toques e os canais viram configuração (`cadence_step`), e a cold call entra sem mudar o schema.
- **Descartado:** `sent1..5_at` (estrutura fixa, como no app antigo) e gravar todos os toques futuros (precisaria reescrever a cada atraso).
- **Rodadas:** quando o hunter recomeça a cadência numa retomada, a mesma abordagem ganha uma nova rodada (`round` = 2, 3…). O histórico e as métricas ficam na mesma abordagem, e cada rodada tem os seus toques e a sua resposta. Decidido pelo Augustus na revisão.

## DM-04. Cadência única, texto versionado
- **Decisão:** um único `cadence_step`. Setor, persona e variante A/B mudam só o `message_template`. Editar um texto cria uma versão nova, e o toque aponta para a versão exata.
- **Por quê:** é a regra B8/B9. Com isso, a análise "qual mensagem converte mais" é exata mesmo depois de editar os textos.

## DM-05. AT em uma tabela + log append-only, resumo calculado no TS
- **Decisão:** `at` é a fonte única. `at_event` não aceita UPDATE nem DELETE (trigger). O resumo (status, data atual) é recalculado pelo service na mesma transação.
- **Por quê:** no app antigo a AT estava no contato e em `ats` ao mesmo tempo, e o resumo era um trigger que duplicava lógica do TS. Uma AT remarcada não vira AT nova, então não conta de novo (B17).
- **Descartado:** manter o trigger `at_eventos_apply` (lógica duplicada entre SQL e TS).

## DM-06. Pipedrive é a verdade depois da AT; o espelho é somente leitura
- **Decisão:** etapas, perdas e ganhos depois da AT ficam só em `pd_*`. O app não grava etapa de funil por conta própria.
- **Por quê:** é o que o contexto define (seção 8) e acaba com a terceira fonte de verdade do app antigo (as datas `*_em` no contato).

## DM-07. Papéis por ciclo; `Member` separado de `User`
- **Decisão:** `cycle_member.roles[]` por ciclo. `member` existe independentemente do login e é ligado pelo e-mail no primeiro acesso Google.
- **Por quê:** a equipe e os papéis mudam a cada ciclo (B1). CNs do Pipedrive podem nunca logar. A migração mantém os ids antigos.
- **Bootstrap:** `ADMIN_EMAILS` marca `member.isAdmin` no primeiro login, para alguém conseguir criar o primeiro ciclo.
- **Login sem `member`:** um e-mail válido do domínio que ainda não tem `member` ganha um automaticamente (sem papéis). A pessoa entra, mas não vê nada até o GC atribuir um papel no ciclo.
- **Migração:** o ETL não cria `user`. `member.id` recebe o id antigo do Supabase Auth, e o `user` nasce no primeiro login Google, ligado pelo e-mail (hook `databaseHooks.user.create.after`).

## DM-08. Lógica de negócio no TS, integridade no banco
- **Decisão:** o banco guarda PK, FK, UNIQUE, enums, CHECKs e poucos triggers de integridade ([integrity.sql](integrity.sql)). Período do contato, carimbos de funil, persona e resumo de AT são feitos nos services.
- **Por quê:** o app antigo tinha cerca de 15 triggers de negócio com "gêmeos" em TS que precisavam ficar iguais. A regra passa a ser testada uma vez, em Vitest.

## DM-09. Métricas pela data do fato, sem safra
- **Decisão:** cada consulta filtra pela data do fato dentro de `week.startsOn..endsOn`. `approach.weekId` e `company_prospection.weekId` (o "lote") são guardados só para análises de conversão por lote.
- **Por quê:** é a regra da seção 7 do contexto (a AT conta na semana em que foi marcada).

## DM-10. Datas e fuso
- **Decisão:** momentos são `timestamptz`; dias de negócio (`plannedOn`, `sentOn`, `respondedOn`, datas de semana) são `date` no fuso de `org_config.timezone`.
- **Por quê:** corrige o bug do app antigo, em que o ranking usava o dia UTC e o que entrava depois das 21h caía no dia seguinte.

## DM-11. Nomes em inglês, colunas camelCase
- **Decisão:** modelos e colunas em inglês, tabelas em snake_case. As colunas ficam no padrão do Prisma (camelCase), igual às tabelas do Better Auth. Termos do domínio ficam como estão (`At`, `INGRESSANTE`, `DIAGNOSTICO`).
- **Por quê:** consistência com o template e com o Better Auth. O mapeamento dos nomes antigos está em [mapping.md](mapping.md).

## DM-12. Fechar a API REST do Supabase
- **Decisão:** ligar RLS **sem policies** em todas as tabelas do `public` e revogar os grants de `anon`/`authenticated`, inclusive os *default privileges*, para que tabelas futuras já nasçam fechadas (fim de [integrity.sql](integrity.sql)).
- **Por quê:** o app usa só o Prisma no servidor. Sem isso, qualquer pessoa com a chave pública do projeto leria as tabelas pela API REST do Supabase.

## DM-13. Caches explícitos e mínimos
- **Decisão:** os únicos valores derivados gravados são `company_prospection.lastActivityAt`, `approach.status` e o resumo de `at`. Todos são atualizados pelo service na mesma transação do fato que os altera.
- **Por quê:** são lidos o tempo todo (fila do dia, bloqueio, painel). Recalcular a cada leitura seria caro, e deixar o cálculo num trigger traria de volta a lógica duplicada.

## DM-14. Unicidade com NULL
- **Decisão:** unicidades que envolvem colunas que aceitam NULL usam `NULLS NOT DISTINCT` (Postgres 15+): setor por (pai, nome), regra de pontuação por (ciclo, evento) e um texto ativo por (passo, setor, persona, variante).
- **Por quê:** por padrão o Postgres trata NULL ≠ NULL, e o `@@unique` do Prisma deixaria duplicatas passarem.

## DM-15. Um período por vez
- **Decisão:** hackathon e ciclo nunca coexistem. Um índice garante no máximo um `cycle` ATIVO, e uma exclusão impede datas sobrepostas.
- **Por quê:** é a resposta da revisão. Garante que "a semana em que o fato aconteceu" sempre aponte para um único período.
- **Atenção na migração:** se os períodos antigos tiverem datas sobrepostas, o ETL lista os casos e o LO ajusta as datas antes da carga.

## DM-16. Regra de persona = regex JS completa (sem coluna de campo)
- **Decisão:** `persona_rule.pattern` é uma regex JS completa sobre o texto sem acento e minúsculo. Exceções ("product owner") e contexto ("coordenador" só com área operacional) usam lookbehind e lookahead. As mesmas regras valem para cargo e headline.
- **Por quê:** reproduz o app antigo (palavras, frases a ignorar e contexto) sem colunas extras. Os casos de teste antigos passam sem mudança (`web/tests/unit/lib/persona.test.ts`). Aplicado na 3B (migration `_persona_rule_pattern_only`).

## DM-17. Índices com NULLS NOT DISTINCT escritos como parciais
- **Decisão:** as unicidades em SQL puro que não são parciais são escritas com `WHERE "id" IS NOT NULL`, que é sempre verdadeiro.
- **Por quê:** o `prisma migrate diff` ignora índices parciais. Como índices comuns, cada migration nova tentaria apagá-los.
