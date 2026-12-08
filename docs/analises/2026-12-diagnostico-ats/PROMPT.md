# Diagnóstico: por que o NTec está marcando poucas ATs

> Prompt para colar no Claude Code **na sua máquina**, na raiz do repositório `outbound-ntec`, onde estão `web/.env`, `web/.env.dev`, o Postgres local e os dumps em `~/Documents/outbound-backups/`.
> Preparado em 08/12/2026 numa sessão na nuvem, que não tinha acesso ao banco. Os dados do Apollo da seção 8 já foram puxados lá.

---

## 1. Tarefa

Faça uma análise exploratória e diagnóstica dos dados de outbound do NTec para explicar **por que o volume de ATs Diagnóstico marcadas está baixo**, e diga o que fazer.

A liderança suspeita de duas frentes:
- **Execução:** os hunters não fazem os toques da cadência no dia, deixam de marcar como feito e atrasam.
- **Conversão:** as abordagens não viram resposta e as respostas não viram AT.

O resultado esperado é uma lista curta de causas, **ordenadas pelo número de ATs por semana que cada uma custa**, cada uma com evidência e com a ação para a próxima Reunião de Outbound.

## 2. Decisões já tomadas pelo usuário (não pergunte de novo)

- **A métrica final é a AT Diagnóstico marcada.** Ela conta na semana em que foi **marcada** (`at.bookedAt`, regra B17). Reagendamento não conta de novo. Cancelada e no-show contam; mostre o status à parte, só como informação.
- **"Tasks atrasando ou sem concluído" são os toques da cadência na plataforma.** Não analise o funil do Pipedrive depois da AT (etapas, tasks dos CNs).
- **O registro da plataforma é a fonte da verdade.** Assuma que é confiável. Se algum dado parecer furado, aponte, mas não descarte.
- **A mensagem está descartada como causa.** Duas versões novas já foram testadas e não mudaram o resultado. Não gaste a análise com texto ou modelo de mensagem: no máximo uma tabela de controle (seção 7.8).
- **O e-mail (Apollo) entra no diagnóstico** (seções 7.7 e 8).
- Não existe um período de referência definido. Compare com a meta (`week.atTarget`, onde houver) e com os melhores períodos do próprio histórico.

## 3. Regras

**Segurança**
- **Banco no ar: só leitura.** Nunca rode migração, seed, ETL com `--cutover`, nem `INSERT`, `UPDATE` ou `DELETE` fora do banco local. Conecte com `default_transaction_read_only=on` e confira com `SHOW default_transaction_read_only` antes da primeira consulta.
- **Esta sessão é só de análise.** Não continue o plano 002, não mude o código do app, não faça commit nem PR.
- **Os resultados têm dados pessoais** (hunters, contatos, empresas). Salve tudo em `~/Documents/outbound-backups/analises/diagnostico-ats-<AAAA-MM-DD>/`, fora do repositório, com `chmod 700`. Scripts auxiliares ficam lá, ou numa pasta do repositório listada em `.git/info/exclude`.
- **Não publique nada** (artefato, Drive, Notion) sem o usuário pedir. Os números por hunter são restritos à liderança.

**Rigor**
- Datas de negócio no fuso `America/Sao_Paulo` (`org_config.timezone`). Dias úteis descontam fim de semana e a tabela `holiday`.
- Toda taxa leva numerador e denominador. Comparação com n < 30 é ruído, e o relatório precisa dizer isso.
- Separe **contagem pela data do fato** (série semanal, regra B17) de **coorte por lote** (taxas de conversão). Nas coortes, use uma janela fixa de observação (por exemplo, desfecho até 20 dias úteis depois do início da cadência) e deixe de fora os lotes que ainda não completaram a janela. Sem isso, os lotes recentes parecem piores só por serem novos.
- Correlação não é causa. Quando disser que algo "custa ATs", mostre a conta (por exemplo: toques não feitos × resposta por toque × conversão de positiva para AT) e o grau de confiança.
- Nada inventado. Se o dado não existe, diga que não existe.
- Pare e pergunte só quando estiver bloqueado: banco inacessível, ETL falhando, ou um número que contradiz este documento.

## 4. Como o processo funciona (resumo)

Detalhes em `docs/data-model/context.md`, §3–§9 e §14.

**Fluxo e tabelas**

| Passo | O que acontece | Tabela |
|---|---|---|
| 1 | O hunter escolhe empresas no Sales Navigator e cadastra na plataforma | `company_prospection` |
| 2 | Conecta no LinkedIn, fora da plataforma (só as conexões aceitas entram) | — |
| 3 | Importa as conexões aceitas | `contact`, `approach` |
| 4 | Roda a cadência | `touch` |
| 5 | Registra a resposta, positiva ou negativa | `contact_response` |
| 6 | Resposta positiva vira conversa, com tarefas de follow-up | `follow_up_task` |
| 7 | A AT chega pela skill criar-card | `at` (com o log em `at_event`) |

**Cadência**
- 5 toques em duas trilhas paralelas: LinkedIn (passos 1, 3 e 5) e WhatsApp (passos 2 e 4). Confirme em `cadence_step`.
- As datas são em dias úteis, encadeadas pelo envio real do passo anterior da mesma trilha.
- **Toque de WhatsApp nunca conta como atrasado** (regra B10b): meça o atraso só na trilha do LinkedIn.
- Contato `noWhatsapp` pula os passos de WhatsApp.
- **O toque só vira linha em `touch` quando é feito ou pulado.** Um toque devido e não feito não tem linha. O backlog sai do motor de cadência: `planRound` em `src/lib/outbound/cadence.ts`, e `nextTouchOf` com `planSelect` em `src/app/(backend)/services/queue/context.ts` (é o que `lateTodayBy`, em `services/metrics/shared.ts`, usa para contar os atrasados de hoje). Reaproveite esse código num script `tsx`, em vez de reescrever a regra em SQL.

**Ritmo e lote**
- O ritmo atual é escalonado: na semana n, o hunter prospecta o lote n e faz a cadência do lote n−1.
- O lote de um contato é a semana em que a empresa dele foi prospectada (`src/lib/outbound/lot.ts`, `services/metrics/queries.ts`).
- Uma queda na prospecção aparece nas ATs uma a três semanas depois.

**Metas**
- `week.atTarget`: ATs da equipe na semana.
- `week.companyTarget`: empresas por hunter na semana.

**Papéis e comparação**
- Os papéis são por ciclo, em `cycle_member.roles`.
- Hackathon (ingressantes, volume alto) e ciclo nunca acontecem ao mesmo tempo. Compare a produtividade **por hunter ativo**, não os totais.

**Números das telas**
- As definições que o app usa (Painel, Evolução, Hunter da Semana) estão em `src/app/(backend)/services/metrics/`. Use as mesmas, para os números baterem com as telas.

## 5. Passo 0: escolher a fonte de dados

O banco novo no ar tem o histórico do app antigo: a carga do ETL rodou em 07/12/2026 às 19:38. Só que **o time ainda usa o app antigo**, porque a virada ficou pausada. O que foi registrado depois disso só existe no app antigo.

**A. Recarga local (recomendada, se o Postgres local existir)**
1. Em `web/`, confira que `ETL_TARGET_URL` está **vazio** em `web/.env.dev`.
2. Rode `pnpm exec tsx scripts/etl-from-old/backup.ts`. Ele faz um dump novo do app antigo e restaura em `outbound_old`.
3. Rode `pnpm exec tsx scripts/etl-from-old/index.ts`. Ele carrega no `outbound_dev` local. **Nunca** use `--cutover`.

Isso apaga e recarrega o `outbound_dev` local. Faça a análise no `outbound_dev`. O `outbound_old` serve para as ressalvas da seção 6.

**B. Banco no ar, só leitura**
- Use a `DIRECT_URL` de `web/.env` (porta 5432) e confirme o modo só leitura antes de consultar.
- Os dados vão até 07/12, 19:38.

**Antes de analisar:**
- Registre no relatório qual fonte usou e a data de corte.
- Faça um inventário: linhas por tabela e por ciclo, intervalo de datas, nulos nas colunas-chave, e os ciclos com `kind`, `startsOn`, `endsOn` e `notes` (o regime de semanas da época).

## 6. Ressalvas conhecidas dos dados

Origem: `docs/plans/002-novo-app/STATE.md`.

- **211 respostas antigas sem data.** São de antes de 15/11/2026 e entraram como **positivas no dia do último envio** (decisão do usuário). Isso infla a taxa de positivas dos períodos antigos. Para identificar quais são, rode `responseOf` (`scripts/etl-from-old/lib/prospection.ts`) sobre o `outbound_old`: são as que saem com `source` igual a `ultimo_envio` ou `atualizado`. O `approach.id` é o id do contato antigo. Mostre a taxa de positivas com e sem elas. Se não tiver o `outbound_old`, diga que não deu para separar.
- **Abordagens importadas depois de 27/11 têm `weekId` nulo**, porque as semanas S4 e S5 ainda não existiam na carga. Nas séries, use a data do fato e um calendário próprio de semanas (segunda a domingo). Use `week` só como rótulo.
- **Lotes com problema:**
  - cerca de 280 contatos históricos sem lote (sem empresa, ou empresa "Não classificado" sem prospecção);
  - 26 abordagens apontam para uma prospecção com data posterior à importação;
  - 9 abordagens importadas na S1 apontam para prospecções da S5.
- **Períodos fundidos:** "Mc Leadinho", "Semana 2" e "Semana 3 (+provas)" viraram "Mc Leadinho (Oficial)". As abordagens que estavam abertas no Hacka 26.2 foram fechadas na carga.
- **ATs com `origin = IMPORT`** foram reconstruídas a partir do `at_marcada_em` do app antigo.
- **ATs com `hunterId` nulo** estão na fila de conciliação: contam no total, mas não por hunter.
- **`touch.isLate` histórico** foi recalculado pela regra nova (datas encadeadas). Não é o que o app antigo mostrava.
- **O app antigo só guardava a data do envio, sem hora.** Não analise por hora do dia nesses períodos.

## 7. O que responder

### 7.1 Linha do tempo: quando caiu?

Monte uma série semanal, do primeiro dado até hoje. Use semanas de segunda a domingo, com o ciclo e a semana do ciclo como rótulo. Séries:
- hunters ativos (fizeram pelo menos um toque ou um cadastro na semana);
- empresas prospectadas;
- contatos importados;
- abordagens que começaram a cadência;
- toques feitos, por canal;
- respostas, positivas e negativas;
- ATs marcadas, e a meta da semana;
- e-mails enviados no Apollo (seção 8).

Responda: quando o volume de ATs caiu (ou se sempre foi baixo), e qual dessas séries caiu junto ou antes, com defasagem de 0 a 3 semanas.

### 7.2 Decomposição do funil: onde está o buraco?

ATs por semana = hunters ativos × empresas por hunter × contatos por empresa × % que entra em cadência × cobertura da cadência (toques feitos ÷ toques devidos) × taxa de resposta por contato × % de positivas × conversão de positiva para AT.

Compare o ciclo atual (Mc Leadinho Oficial) com os melhores períodos do histórico e com o Hacka 26.2. Divida a diferença de ATs entre os fatores com uma decomposição logarítmica: cada fator contribui com ln(atual ÷ referência) para ln(ATs atuais ÷ ATs de referência).

Diga qual fator explica a maior parte do buraco. A partir daí, aprofunde nesse fator e encurte o resto.

### 7.3 Execução da cadência (a suspeita principal)

Por hunter e por semana:
- **Toques devidos, divididos em:** feitos no dia, feitos com atraso e não feitos (backlog). Mostre a % feita no dia e a distribuição dos dias de atraso, em dias úteis. Atraso só na trilha do LinkedIn.
- **Backlog agora:**
  - abordagens `IN_CADENCE` com o próximo toque vencido, por faixa de atraso: 1–2, 3–5, 6–10 e mais de 10 dias úteis;
  - abordagens `WAITING` (importadas, cadência nunca começou), e há quanto tempo estão assim.
- **Profundidade:** % das abordagens que chega aos passos 2, 3, 4 e 5. Onde a cadência morre. Quantas foram encerradas pelo hunter no meio (`CLOSED_BY_HUNTER`) ou descartadas.
- **Regularidade:** dias úteis sem nenhum toque, por hunter. Toques concentrados em poucos dias, sinal de que o hunter faz tudo de uma vez.
- **Defasagens:**
  - de `connectedOn` até `importedAt` (conexão aceita e importada tarde);
  - do `prospectedOn` até a importação;
  - da importação até o primeiro toque.
- **Custo em ATs:**
  - Existe relação de dose e resposta? Compare as taxas de resposta e de AT entre abordagens com cadência em dia, atrasada e incompleta. Quando der, controle por lote e setor.
  - Estime quantas ATs por semana se perdem: toques não feitos × resposta por toque × conversão de positiva para AT.

### 7.4 Conversão depois da resposta

- **Positivas:** quantas por semana, a % que vira AT, e o tempo de positiva até AT (mediana e p75).
- **Conversas paradas:**
  - `CONVERSATION` sem nenhum follow-up aberto;
  - `CONVERSATION` com follow-up vencido (`follow_up_task.dueOn` antes de hoje e `doneAt` nulo);
  - conversas encerradas sem AT (`CONVERSATION_CLOSED`).
- **Retomadas vencidas sem ação:** `resumption.resumeOn` antes de hoje e `resumedAt` nulo.
- **Origem:** de que passo e canal vêm as respostas que viram AT (`contact_response.originStep`).

### 7.5 Para quem estamos indo

- **Mix e taxas:** mix de setor, subsetor, porte e persona por período (setor da **empresa**, regra B19), com as taxas de resposta, de positivas e de AT de cada um (coorte com janela fixa).
- **Mix pior?** O ciclo atual está prospectando setores, personas ou portes que historicamente convertem menos? Quanto do buraco isso explica? Para isso, aplique as taxas históricas de cada grupo ao mix atual.
- **Contatos e cargos:** contatos por empresa, e quantos têm persona decisora.
- **Sem WhatsApp:** a fatia de contatos `noWhatsapp` por período (sem WhatsApp, a cadência tem só 3 toques) e o efeito disso na resposta.

### 7.6 Por hunter (restrito à liderança)

Um quadro por hunter no ciclo atual com:
- alocação de setor por semana;
- empresas cadastradas contra a meta;
- contatos importados;
- % dos toques feitos no dia, e o backlog;
- respostas, positivas e ATs;
- onde cada um mais perde: o fator da 7.2 em que está mais longe da mediana do time.

### 7.7 E-mail (Apollo)

Use o retrato da seção 8, puxado em 08/12. Se esta sessão tiver o conector do Apollo, atualize os números; senão, use como estão. Depois cruze com a plataforma:
- Quantas ATs vieram de e-mail, por período? O canal da Ficha está em `at.channelRaw`.
- O "demoed" de 69 contatos nas sequências de fev a jul bate com ATs de e-mail nessa época? O Apollo não registra reunião para o NTec (meetings = 0), então a confirmação vem do `at.channelRaw`.
- Quem são os donos das sequências na plataforma (hunter? CN?), e o e-mail cobre os mesmos contatos e empresas da cadência?
- Quanto do buraco de ATs se explica pela pausa do e-mail (de 10/08 a 04/10) e pelo volume atual, que é metade do primeiro semestre?

### 7.8 Controle de mensagem (curto)

Uma tabela com a taxa de resposta por modelo e variante nos lotes recentes, só para registrar que a diferença é pequena (ou não). Sem aprofundar.

## 8. Retrato do Apollo (puxado em 08/12/2026)

**Escopo**
- A conta do Apollo é da **Poli Júnior inteira** (GP, P&G, WI, Hacka…). Considere só as sequências com "NTec" no nome.
- As `[Linkedin] NTec - …` não enviam e-mail: são tarefas de LinkedIn, com 0 entregues.

**Para ler os números**
- No Apollo, "aberturas" é igual a "respostas" em todas as linhas: o rastreio de abertura parece desligado. Ignore as aberturas.
- A série do Apollo só tem envios do NTec a partir de 23/02/2026.

**E-mails do NTec por mês** (sequências `[Email] NTec - *`)

| Mês | Enviados | Respostas | Bounces |
|---|---:|---:|---:|
| fev/26 | 658 | 13 | 28 |
| mar/26 | 4.096 | 66 | 91 |
| abr/26 | 3.857 | 38 | 82 |
| mai/26 | 3.442 | 26 | 57 |
| jun/26 | 4.241 | 27 | 32 |
| jul/26 | 2.198 | 5 | 47 |
| ago/26 | 173 | 0 | 1 |
| set/26 | 0 | 0 | 0 |
| out/26 | 1.464 | 22 | 36 |
| nov/26 | 1.874 | 52 | 19 |
| dez/26 (1 a 8) | 507 | 9 | 15 |

O volume semanal foi de 800 a 1.380 e-mails entre fevereiro e junho, ficou **zerado de 10/08 a 04/10**, e desde 05/10 está entre 400 e 470.

**Semanas recentes** (a semana começa na segunda indicada)

| Semana | 05/10 | 12/10 | 19/10 | 26/10 | 02/11 | 09/11 | 16/11 | 23/11 | 30/11 | 07/12 (parcial) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Enviados | 191 | 410 | 430 | 433 | 455 | 449 | 466 | 404 | 427 | 180 |
| Respostas | 2 | 11 | 6 | 3 | 18 | 13 | 15 | 4 | 7 | 4 |

**Sequências de e-mail do NTec** (total de cada sequência; contatos únicos)

| Sequência | Criada | Último uso | Entregues | Respostas | Bounces | "Demoed" |
|---|---|---|---:|---:|---:|---:|
| Alice D. | 05/10/25 | 15/04/26 | 665 | 32 | 60 | 5 |
| João D. (2025) | 05/10/25 | 20/06/26 | 783 | 35 | 52 | 16 |
| Sophia L. | 20/02/26 | 06/08/26 | 1.159 | 54 | 99 | 23 |
| Enzo S. | 20/02/26 | 15/07/26 | 1.014 | 38 | 43 | 9 |
| Guilherme M. | 20/02/26 | 08/03/26 | 68 | 5 | 7 | 2 |
| Leonardo B. | 20/02/26 | 09/07/26 | 868 | 39 | 84 | 9 |
| Mel B. | 20/02/26 | 15/04/26 | 240 | 11 | 27 | 0 |
| João D. (2026) | 16/03/26 | 24/07/26 | 570 | 28 | 73 | 5 |
| Enzo C. | 05/10/26 | 08/12/26 | 398 | 37 | 24 | 0 |
| Mariana A. | 05/10/26 | 08/12/26 | 921 | 43 | 41 | 0 |
| Lais M. | 10/11/26 | 08/12/26 | 40 | 2 | 1 | 0 |
| Yasmin A. | 12/11/26 | 18/11/26 | 0 | 0 | 0 | 0 |

**Situação das sequências ativas**

- **Yasmin A.: travada.** Tem 469 contatos ativos e **nenhum e-mail enviado desde 12/11**. O diagnóstico do Apollo aponta dois problemas:
  - os 5 modelos estão como `to_be_reviewed`, ou seja, não foram aprovados;
  - a agenda de envio ("Hacka - NTec") pertence a outro usuário.
- **Mariana A.: fila parada.** Tem 1.988 contatos ativos, mas **1.203 ainda estão no passo 1 esperando o primeiro envio**, e outros 200 aparecem como "not sent". O bounce está em 4,1%: acima de 4% o Apollo já avisa, e em 6% pausa a sequência sozinho.
- **Enzo C.: lista acabando.** 334 contatos já terminaram e só 39 seguem ativos. O bounce é de 5,7%.
- **Lais M.:** começou em 10/11, com 60 contatos adicionados.

**Provável teto de envio**
- Cada caixa de e-mail tem limite de cerca de 50 e-mails por dia: o `email_daily_limit` somou 3.250 em 65 dias.
- Só 2 ou 3 caixas do NTec estão enviando. Com 5 passos, cada caixa consegue começar uns 10 contatos novos por dia.
- Se isso se confirmar, o volume de e-mail está limitado pelo número de caixas ativas, não pelo tamanho da lista.
- Confirme no Apollo antes de recomendar mais caixas, e veja a fila da Mariana.

**Entregabilidade**
- O passo 3 das sequências manda um PDF de 6,3 MB ("Carta Portfólio"). Anexo grande costuma prejudicar a entrega.
- Isso é uma hipótese de entregabilidade, não uma crítica ao texto da mensagem.

## 9. Entregáveis

Tudo em `~/Documents/outbound-backups/analises/diagnostico-ats-<AAAA-MM-DD>/`:

1. **`relatorio.html`:** um arquivo só, sem dependências externas (gráficos em SVG inline), em português. Ordem das seções:
   1. a resposta em 5 linhas;
   2. as causas, ordenadas por ATs por semana perdidas, cada uma com evidência, número, confiança e ação;
   3. a linha do tempo;
   4. a decomposição do funil;
   5. a execução da cadência;
   6. a conversão depois da resposta;
   7. o alvo;
   8. o e-mail;
   9. o quadro por hunter;
   10. as ressalvas e a fonte de dados.
2. **`achados.md`:** as duas primeiras seções do relatório em texto, prontas para colar na pauta da Reunião de Outbound.
3. **`dados/*.csv`:** cada tabela do relatório.
4. **`metodo/`:** as consultas SQL e os scripts usados, para refazer a análise na semana seguinte.

Se a skill `dataviz` estiver disponível, leia antes de fazer os gráficos.

No fim, no chat, escreva no máximo 5 linhas: as 3 causas principais, quanto cada uma custa em ATs por semana, e a primeira ação.

## 10. Ordem sugerida

1. Passo 0 (fonte de dados) e inventário.
2. 7.1, linha do tempo.
3. 7.2, decomposição do funil. É ela que define onde aprofundar.
4. 7.3, 7.4, 7.5 e 7.7.
5. 7.6, por hunter.
6. 7.8, controle de mensagem.
7. Síntese.

Se a 7.2 mostrar que um fator domina, aprofunde nele e encurte os outros.
