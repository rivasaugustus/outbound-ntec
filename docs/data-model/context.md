---
tipo: contexto
status: fechado (D0 concluído; pendências não bloqueantes na seção 16)
tags: [outbound-ntec, data-model, contexto]
criado: 2026-11-29
---
# Contexto da plataforma e do jeito de trabalhar

> Entrada do passo **D0** do [plano 001](../plans/001-migration/PLAN.md). A modelagem de dados só começa quando este documento estiver fechado.
>
> **Como ler:** cada seção tem três partes.
> - **Esboço:** o texto do Augustus, sem edição.
> - **Consolidado:** o que o Claude entendeu, junto com o que veio do app antigo. O que vem do código antigo está marcado com *(app antigo, confirmar)*.
> - **Implicações para o modelo:** o que isso muda no banco de dados.
>
> As dúvidas estão na seção 13, numeradas (Q1, Q2…). Responda direto embaixo de cada uma.

## Glossário
- **NTec:** Núcleo de Tecnologia e Inovação da Poli Júnior.
- **Hunter:** membro que prospecta (escolhe empresas, conecta no LinkedIn e roda a cadência).
- **CN:** consultor de negócios. Conduz a AT e o card no Pipedrive daí em diante.
- **LO:** Líder de Outbound. No ciclo atual, o LO também é CN.
- **GC:** Gerente Comercial.
- **Liderança:** todos que não são hunters (CNs, LO, GC).
- **Ciclo:** período de trabalho da equipe. São três por ano: `.0`, `.1` e `.2`.
- **Hackathon:** período antes do ciclo em que os ingressantes prospectam com mais volume.
- **Semana:** a unidade das métricas. Cada semana tem uma Reunião de Outbound.
- **Alocação:** setor atribuído a um hunter numa semana. Mais de um hunter pode estar no mesmo setor.
- **Cadência:** sequência de toques (hoje 5, por WhatsApp e LinkedIn) feita depois que a conexão é aceita.
- **Toque:** um envio de mensagem dentro da cadência.
- **Retomada:** contato que pediu para ser procurado de novo numa data marcada.
- **AT:** Análise Técnica, a reunião com o lead. É o objetivo do outbound.
- **Ficha de AT / Remarcação:** mensagem padronizada que a skill do Claude lê para registrar AT, reagendamento e no-show.
- **Safra:** conceito do app antigo, que **não será usado** (ver seção 7).

---

## 1. O que é a plataforma
**Esboço:**
- A plataforma é o acompanhamento do Outbound do Núcleo de Tecnologia e Inovação da Poli Júnior. Atualmente o funil de outbound não tem um acompanhamento tão próximo - especialmente no Pipedrive, as métricas são subvertidas e o planejamento estratégico do setor é muito prejudicado.

**Consolidado:**
- A plataforma é a ferramenta de **operação e acompanhamento do outbound** do NTec. O Pipedrive não serve bem para isso, porque as métricas de topo de funil (prospecção, conexão, cadência, resposta) ficam distorcidas ou nem existem lá.
- Ela tem dois públicos:
  - **o hunter**, que executa: registra empresas, importa conexões e faz os envios do dia;
  - **a liderança**, que acompanha: confere se as obrigações estão sendo cumpridas e planeja a estratégia.
- Objetivo final: **ATs marcadas e avanço no funil**, com dados confiáveis para decidir onde investir (setor, persona, mensagem).

**Implicações para o modelo:**
- O banco precisa ser **confiável para análise**: cada fato registrado uma vez, com data e autor. O app atual sofre com relatórios que não batem.
- Há duas fontes da verdade com fronteira clara: a plataforma até a AT ser marcada, e o Pipedrive depois disso (ver seção 8).

## 2. Pessoas e papéis
**Esboço:**
- No ciclo atual temos 6 hunters, 2 CNs, 1 Líder de outbound e 1 Gerente Comercial. O LO é CN e Líder de Outbound. Estatísticas de cada hunter e do ciclo são restritas às lideranças (todos menos hunters).

**Consolidado:**
- Ciclo atual: 6 hunters, 2 CNs (um deles é o LO) e 1 GC, cerca de 9 pessoas.
- **Uma pessoa pode ter mais de um papel** (por exemplo, LO e CN).
- Visibilidade:
  - o hunter vê os próprios dados;
  - a liderança vê os dados de cada hunter e do ciclo inteiro.
- *(app antigo, confirmar)* Hoje só existe o papel `admin`, dado por e-mails fixos no código, e uma senha extra (ADMIN_PASSWORD) protege as ações destrutivas.

**Implicações para o modelo:**
- O papel é **por pessoa e por ciclo**: `membership(pessoa, ciclo, papéis[])`. O **GC gerencia os papéis** (Q1); desde 2026-12-08 o LO também.
- O que cada papel pode fazer (Q2–Q5):
  - `hunter`: prospecta, faz cadência e vê só os próprios números.
  - `cn` e `gc`: veem tudo do ciclo.
  - `lo`: vê tudo e é **o único que configura** (ciclos, semanas, alocação, cadências, modelos, personas, metas).
  - `gc`: administra pessoas e papéis.
  - `ingressante` (só no hackathon): prospecta e faz cadência durante o hackathon e não vira hunter do ciclo automaticamente.

## 3. O dia a dia do hunter
**Esboço:**
- O hunter realiza a seleção de empresas através do LinkedIn sales, ao realizar, inputa na plataforma as empresas prospectadas. Depois, conforme as conexões forem aceitas, ele importa as conexões na plataforma e começa a rodar as cadências. A quantidade de empresas e de leads por semana é variada.

**Consolidado:** o fluxo do hunter tem cinco passos.
1. **Prospecção:** escolhe empresas no LinkedIn Sales Navigator, dentro do setor em que está alocado na semana, e cadastra essas empresas na plataforma.
2. **Conexão:** envia convites no LinkedIn para pessoas dessas empresas. Isso acontece **fora** da plataforma.
3. **Importação:** quando os convites são aceitos, cola as conexões na plataforma. *(app antigo, confirmar)* Hoje isso é um parser de texto colado do LinkedIn que preenche empresa e área por regras, sem IA.
4. **Cadência:** a plataforma monta a fila de envios de cada dia ("Envios de hoje").
5. **Resposta:** marca se a resposta foi positiva ou negativa, ou agenda uma retomada.
- O volume de empresas e de leads por semana varia. *(app antigo)* Uma referência é cerca de 300 contatos por semana.

**Implicações para o modelo:**
- `company` é a empresa prospectada, cadastrada por um hunter numa semana e num setor.
- `contact` é a pessoa conectada, ligada a uma empresa.
- A importação precisa evitar contatos duplicados (Q8).
- A semana e o setor da prospecção precisam ficar gravados, porque a análise por setor depende disso (Q20).

## 4. A cadência
**Esboço:**
- Atualmente trabalhamos com uma cadência de 5 toques em 2 canais, Whatsapp e LinkedIn. A cadência do Apollo serve para o email e não tem comunicação com a plataforma ainda. As cadências são personalizdas por setor e persona e precisam ser versáteis de acordo com o cenário atual do outbound. Quando o lead responde isso é marcado na plataforma com uma resposta positiva ou negativa, caso seja retomada, há uma marcação com uma data para que o contato seja retomado posteriormente.

**Consolidado:**
- Hoje a cadência tem **5 toques em 2 canais** (WhatsApp e LinkedIn), personalizada por **setor e persona**.
- Ela precisa ser **versátil**: mudar quando o cenário do outbound muda.
- O **e-mail** é feito pelo Apollo, que ainda não se comunica com a plataforma. Esse é um canal futuro.
- Desfechos de um contato:
  - **resposta positiva**;
  - **resposta negativa**;
  - **retomada**, com uma data para voltar a falar;
  - *(app antigo)* sem resposta ao fim da cadência, que vira status `concluido`;
  - *(app antigo)* descartado.
- *(app antigo, confirmar)*
  - As datas planejadas são calculadas em dias úteis, sem feriados.
  - Os intervalos entre toques são configuráveis por usuário.
  - O modelo de mensagem é escolhido por subsetor, depois setor, depois persona.
  - Existe uma marcação "sem WhatsApp".

**Implicações para o modelo:**
- A cadência vira **dados configuráveis** e não código:
  - `cadence` (nome, setor/persona a que se aplica, versão);
  - `cadence_step` (ordem, canal, intervalo em dias úteis, modelo de mensagem).
- Os canais são uma lista aberta (`whatsapp`, `linkedin`, `email`…), para o Apollo entrar sem mudar o banco.
- **A estrutura é uma só** (toques, canais, intervalos). O que varia por setor e persona é **apenas o texto das mensagens** (Q11). O próximo canal previsto é a **cold call** como toque novo.
- **Sem versão fixa por contato:** quando a cadência muda, todos os contatos passam para a nova (Q12). Mesmo assim, cada toque grava o modelo de mensagem usado, para a análise saber o que foi enviado.
- **Teste A/B:** um `experiment` (semana(s), variantes A e B) com alocação de hunters a cada variante. A plataforma compara as variantes (Q12).
- Cada toque enviado vira uma linha `touch(contato, passo, canal, enviado_em, modelo)`. É isso que mede a "obrigação de cadência" (Q10).
- A resposta vira um registro próprio (tipo, data, em que toque veio).
- A retomada também (data marcada e o que acontece depois, Q14).

## 5. Funil e ATs
**Esboço:**
- A passagem de etapas vem do pipedrive, ele é uma fonte da verdade. Reagendamento e no-show vem de uma skill no claude que lê as Fichas de AT/Remarcação e passam para o Pipedrive e para uma plataforma, o esquema atual funciona bem.

**Consolidado:**
- As etapas a partir da AT (proposta, aprovação, venda…) vêm do **Pipedrive**, que é a fonte da verdade nessa parte.
- A AT, o reagendamento e o no-show chegam pela **skill do Claude** (criar-card): ela lê a Ficha e grava no Pipedrive **e** na plataforma. **Isso funciona bem e deve ser mantido.** *(app antigo)* O endpoint é `/api/public/ats`, autenticado com o token ATS_INGEST_TOKEN.
  - **Atualização 2026-12-14 (decisão do usuário):** a chamada da skill à plataforma não funcionava e foi apagada. A skill só grava no Pipedrive. A plataforma importa os cards de outbound novos como AT a cada 15 min (GitHub Actions → `/api/public/pipedrive/importar`; regras em `web/docs/API.md`), e reagendamento e no-show vêm do card (A4b).
- *(app antigo, confirmar)*
  - A AT é um registro com um log de eventos: marcada, reagendada, no-show, realizada, cancelada.
  - Existe espelho do Pipedrive na plataforma (cards, etapas e tarefas), alimentado por webhook e por uma sincronização diária.
  - O espelho cobre o funil 6 com a etiqueta NTec.

**Implicações para o modelo:**
- O **funil de outbound** (prospectado → conectado → em cadência → respondeu → AT marcada) é **da plataforma**.
- O **funil comercial** (AT em diante) é **do Pipedrive**. A plataforma só **espelha** (`pd_*`) e **não grava etapa por conta própria**. Isso elimina a duplicação de hoje, em que as datas de funil ficam no contato e também no espelho.
- A AT fica em uma única tabela `at` mais o log `at_event` (somente inclusão). O vínculo entre AT, contato e card do Pipedrive precisa ser confiável (Q17).

## 6. Empresas, setores e personas
**Esboço:**
- Sim, os modelos decidem isso e a persona é decidida meio que hard-coded/por uma lista. Tudo é baseado nos fundamentos de GTM que temos.

**Consolidado:**
- A empresa é classificada por **setor, subsetor e porte** *(app antigo)*.
- A **persona** é decidida por uma lista de regras baseada nos fundamentos de GTM. *(app antigo)* São 4 personas, identificadas por regex no cargo.
- Os **modelos de mensagem** dependem de setor e persona.

**Implicações para o modelo:**
- Setor, subsetor, porte, persona e as regras de persona viram **tabelas de configuração**, e não valores fixos no código. Cada fork terá os seus (seção 10).
- A persona do contato fica gravada (sugerida automaticamente, com ajuste manual?), porque a análise "persona que mais avança" depende dela (Q15).

## 7. Ciclos, semanas, alocação e metas
**Esboço:**
- Temos 3 ciclos ao longo de um ano (.0, .1 e .2), cada um tem um LO e um gerente comercial e uma equipe de membros (o número varia por ciclo). O hackathon é um momento antes de começar um ciclo em que todos os ingressantes na empresa prospectam com um volume maior. Dividimos o ciclo em semanas, cada semana tem uma Reunião de Outbound e cada hunter é alocado em um setor (pode ter mais de um hunter no mesmo setor). As métricas são baseadas na semana, ou seja, safra não faz sentido pra gente, a ideia é que se um hunter marcar uma AT naquela semana ela será contabilizada para aquela semana. Atualmente estamos rodando da seguinte maneira as semanas: Prospecção 1 -> Prospecção 2 + Cadência 1 -> Prospeção 3 + Cadência 2 -> ... e por assim vai. Mas historicamente não foi assim, esse é um cuidado a se tomar na hora de migrar os dados e fazer a análise.

**Consolidado:**
- **Três ciclos por ano** (`.0`, `.1`, `.2`). Cada ciclo tem LO, GC e uma equipe de tamanho variável.
- O **hackathon** acontece antes do ciclo: os ingressantes prospectam com volume alto.
- O ciclo é dividido em **semanas**:
  - cada semana tem uma Reunião de Outbound;
  - cada hunter é **alocado em um setor por semana**, e vários hunters podem estar no mesmo setor.
- **As métricas são por semana em que o fato aconteceu.** Uma AT marcada na semana X conta para a semana X, não importa quando o contato entrou. Por isso **não existe "safra"**.
- O ritmo atual é escalonado: na semana N, o hunter prospecta o lote N e faz a cadência do lote N−1.
  - Semana 1: Prospecção 1.
  - Semana 2: Prospecção 2 + Cadência 1.
  - Semana 3: Prospecção 3 + Cadência 2…
- **Esse ritmo nem sempre foi assim.** Os dados históricos precisam ser migrados e analisados com cuidado.
- *(app antigo, confirmar)* Existem competição com ranking, grupos e subgrupos, metas por hunter, grupo e equipe, snapshots por período e uma senha de admin.

**Implicações para o modelo:**
- Há três entidades de tempo:
  - `cycle` (código como `26.2`, início, fim, tipo `hackathon | ciclo`);
  - `week` (ciclo, número, início e fim, data da Reunião de Outbound);
  - `allocation` (semana, hunter, setor).
- **As métricas da semana são contadas pela data do fato** (toque enviado, resposta, AT marcada) e caem na semana que contém essa data. O lote (abaixo) entra só nas análises por lote, no setor da cadência, no teste A/B e na meta de empresas.
- **Exceção, empresas prospectadas (decisão 2026-12-08):** contam na **semana do lote** escolhida no cadastro (`company_prospection.weekId`), não na data do cadastro: quem cadastra na sexta da S4 para o lote S5 cumpre a meta de empresas da S5. Sem `weekId` (dado antigo), vale a semana que contém `prospectedOn`. Vale no Painel (Q6), no Início e na Evolução; código em `services/metrics/shared.ts` (`weekProspectionWhere`).
- **"Lote de prospecção"** é a ligação entre o contato e a semana em que a empresa dele foi prospectada. Ele serve para análises de conversão por setor e por lote, sem virar "safra".
- **Lote (decisão 2026-12-08):** os contatos importados na semana n são, como regra, das empresas prospectadas na semana n−1. O lote de um contato é a semana em que a empresa dele foi **realmente** prospectada (`company_prospection.weekId`; se for nulo, a semana do ciclo que contém `prospectedOn`). A regra n−1 não é forçada: a prévia da importação só avisa quando o lote é outro. Contato sem empresa não tem lote. Código: `lib/outbound/lot.ts` e `services/metrics/queries.ts` (`lotCounts`, `importsByLot`, `touchesByLot`). O lote é usado em:
  - **Resultado por lote** (Evolução › Por lote; card do lote n−1 no Painel): empresas, contatos, toques, respostas, positivas e ATs dos contatos do lote, quando quer que cheguem.
  - **Setor da cadência** (Painel e Início): o setor da alocação do hunter na semana do lote dos contatos com envio na semana; ao lado do setor que ele prospecta agora.
  - **Teste A/B:** a variante de um contato é a da alocação do hunter na semana do lote, e fica fixa na cadência inteira. As semanas de um teste são semanas de **prospecção**.
  - As demais métricas da semana continuam pela data do fato.
- **Metas** por semana e por hunter (Q22). O ranking e a competição dependem da Q23.
- **Migração histórica:** cada ciclo antigo vai receber uma marca com o "modo de trabalho" da época, para que as análises não misturem regimes diferentes (Q25).

## 8. Pipedrive e outras ferramentas
**Esboço:**
- O pipedrive é a fonte da verdade para o avanço de card (de AT marcada para frente) e a plataforma é a fonte da verdade para o funil de outbound e acompanhamento dos hunters.

**Consolidado:**
| Assunto | Fonte da verdade |
|---|---|
| Empresas prospectadas, contatos, toques, respostas, retomadas, alocação, metas | Plataforma |
| AT marcada, reagendamento, no-show | Skill do Claude grava no Pipedrive; a plataforma importa o card a cada 15 min e lê o status dele (2026-12-14) |
| Avanço do card depois da AT (proposta, aprovação, venda, perda) | Pipedrive (a plataforma espelha) |
| Cadência de e-mail | Apollo (fora da plataforma por enquanto) |

*(app antigo, confirmar)* Também existem:
- export para Google Sheets (CSV via IMPORTDATA);
- página de tarefas do Pipedrive por hunter;
- reconciliação entre a plataforma e o Pipedrive no dashboard.

**Implicações para o modelo:**
- As tabelas `pd_*` são **somente leitura** para a aplicação. Só o webhook e a sincronização diária escrevem nelas.
- Os IDs e as etapas do Pipedrive vão para uma tabela de configuração (cada fork aponta para o seu funil).
- Os contratos externos continuam iguais:
  - o endpoint da skill;
  - o webhook do Pipedrive;
  - o CSV para Sheets, se ainda for usado (Q27).

## 9. Métricas que importam
**Esboço:**
- A liderança olha primeiro para ver se os hunters estão cumprindo suas obrigações de prospecção e cadência. Depois, o planejamento estratégico é feito com base em 2 vertentes: número de ATs marcadas e avanço no funil. Dentro dessas vertentes são analisados dados como setores que mais avançam, persona que mais avança, tudo que é relevante para a estartégia.

**Consolidado:** a liderança olha os números em três camadas, nesta ordem.
1. **Disciplina (operacional, toda semana):** o hunter cumpriu a **prospecção** (empresas e conexões) e a **cadência** (toques em dia)?
2. **Resultado:** **ATs marcadas** por semana, por hunter e no ciclo.
3. **Estratégia:** **avanço no funil**, recortado por **setor, persona** e o que mais for relevante (modelo de mensagem, canal, toque em que veio a resposta, versão da cadência, porte).

**Implicações para o modelo:**
- Toda dimensão de análise precisa estar **gravada no fato**, e não ser deduzida depois:
  - o toque guarda canal e modelo;
  - a resposta guarda o toque de origem;
  - o contato guarda persona, setor e lote.
- As obrigações precisam de uma **definição exata** (Q10, Q21). Sem ela não dá para medir "cumprindo".
- A agregação é feita no banco (consultas por semana), e não no navegador. Isso ataca a lentidão de hoje.

## 10. Outros membros e forks
**Esboço:**
- Mudaria basicamente tudo exceto visual e modelo de dados.

**Consolidado:**
- **Prioridade atual: baixa.** O foco é o uso do NTec; a arquitetura para outros núcleos fica para depois (nota do Augustus na seção 13).
- O fluxo do funil de outbound (prospectar → conectar → cadência → resposta → AT) **é o mesmo para todos** (Q29). Cada núcleo usa **outra conta** do Pipedrive (Q30).
- Quem faz fork **mantém o visual e o modelo de dados** e **troca todo o resto**: cadências, canais, personas, setores, regras, funil, Pipedrive, metas e textos.
- Consequência direta: **todo o "resto" precisa ser dado (configuração), e não código nem schema.** Se outro núcleo precisar mudar o schema para usar o app, o modelo falhou.

**Implicações para o modelo:**
- Ficam como configuração no banco, com um seed por fork:
  - canais, cadências e passos, personas e regras, setores e subsetores, portes;
  - tipos de resposta, etapas do funil de outbound;
  - mapa do Pipedrive (funil, etapas, campos, etiqueta);
  - fuso horário, feriados, papéis e permissões, metas.
- Como o fluxo é o mesmo para todos (Q29), **as etapas do funil de outbound podem ser fixas** no modelo (enum). Só o conteúdo é configurável.

## 11. Dores do app atual
**Esboço:**
- Dashboards confusas e sem sentido, relatórios que não batem, lentidão, várias coisas.

**Consolidado:**
- **Relatórios que não batem.** *(app antigo)* Causas prováveis:
  - a AT é registrada em dois lugares (contato e tabela de ATs);
  - o funil existe nas datas do contato e também no espelho do Pipedrive;
  - o ranking conta o dia em UTC (o que entra depois das 21h vai para o dia seguinte);
  - lógica duplicada entre SQL e TypeScript.
- **Lentidão.** *(app antigo)* O app carrega todas as linhas e agrega no navegador.
- **Dashboards confusos.** Muitas visões (safras, alocações, A/B, curvas, reconciliação) que não respondem às perguntas da liderança.

**Implicações para o modelo:**
- Uma fonte por fato, datas com fuso correto, agregação no banco.
- O dashboard novo nasce das perguntas da seção 9, e não do que o banco consegue mostrar (Q26).

## 12. Fora de escopo (proposta, confirmar)
- Integração com o Apollo (e-mail) no primeiro momento. O modelo já aceita o canal `email`.
- Envio automático de mensagens. A plataforma só organiza; o hunter envia manualmente.
- Gestão comercial depois da AT. Isso é do Pipedrive.

---

## 13. Dúvidas para refinar
> Responda embaixo de cada uma (pode ser curto). ⭐ = bloqueia o modelo de dados.

### Pessoas e acesso
- **Q1** ⭐ Uma pessoa pode mudar de papel entre ciclos (por exemplo, hunter em 26.1 e CN em 26.2)? O histórico precisa mostrar o papel que ela tinha **na época**?
  - Sim, mas isso é só o Gerente Comercial ter a possibilidade de gerir os cargos de cada usuário na plataforma.
- **Q2** CNs, LO e GC também prospectam ou fazem cadência? Ou só os hunters?
  - Não, só os hunters.
- **Q3** Quem pode **configurar**: criar ciclo e semanas, alocar setores, editar cadências e modelos, personas e metas? Só o LO, ou qualquer pessoa da liderança?
  - Só o Líder de Outbound.
- **Q4** O hunter vê o ranking ou os números dos outros hunters? Ou só os próprios?
  - Só os próprios. A pontuação é restrita e ainda está em análise.
- **Q5** Os ingressantes do hackathon entram com login @polijunior.com.br? Todo mundo que participa do hackathon vira hunter do ciclo?
  - Sim, entram com login @polijunior.com.br. Não, não viram hunters do ciclo.
- **Q6** A senha extra de admin (ADMIN_PASSWORD) para ações destrutivas ainda faz sentido? Ou basta o papel?
  - Não sei ainda.

### Prospecção e contatos
- **Q7** ⭐ A empresa pertence ao **hunter** ou ao **núcleo**? Dois hunters (ou dois ciclos) podem prospectar a mesma empresa? O que acontece nesse caso: bloqueia, avisa ou permite?
  - A empresa pertence ao núcleo. Dois hunters não podem prospectar a mesma empresa. A empresa fica nessa lista de bloqueio por 3 meses. Nesse caso, é bloqueado mesmo.
- **Q8** ⭐ O mesmo contato (pessoa) pode voltar em outro ciclo ou com outro hunter? Ele deve ser o **mesmo registro** com histórico, ou um registro novo?
  - Sim, acho que seria legal manter o mesmo registro.
- **Q9** Vocês querem medir **convites enviados vs. aceitos** no LinkedIn? Hoje só entram na plataforma as conexões aceitas. *(O app antigo tinha uma "auditoria de conexões" no painel.)*
  - Só conseguimos medir os aceitos, a auditoria era pra eu garantir que o pessoal estava importando na plataforma.

### Cadência e respostas
- **Q10** ⭐ O que significa exatamente "**cumprir a cadência**"? Fazer o toque no dia planejado? Com quantos dias de tolerância? Toque atrasado conta como cumprido ou como atrasado?
  - Significa realizar todas as tarefas da cadência no dia. Caso atrase, ele ainda tem a disponibilidade de fazer e a cadência pararia, mas marcaria como atrasadada para o LO e para o hunter.
- **Q11** ⭐ Quando a cadência é personalizada por setor e persona, **o que muda**: só o texto das mensagens, ou também o número de toques, os canais e os intervalos?
  - Só as mensagens, mas ainda queremos implementar as cold calls como um novo toque na cadência.
- **Q12** Se a cadência mudar no meio do ciclo, os contatos que já estão nela continuam na versão antiga? Vocês querem comparar versões (o que o app antigo chamava de A/B)?
  - Não, os contatos passam a ter a nova versão. Sim, em algumas semanas eu quero alocar uma dupla de hunters para realizar um teste A/B entre cadências, com a plataforma metrificando e fornecendo esse acomapnhamento.
- **Q13** Os tipos de resposta são só **positiva e negativa**? Ou há outros (por exemplo "não é a pessoa certa", "já tem fornecedor", "pediu proposta")? Uma resposta positiva vira o quê: AT direto, ou uma conversa até marcar?
  - Sim, vira uma conversa até marcar.
- **Q14** Na **retomada**, o contato recomeça a cadência inteira, recebe um toque único na data marcada, ou só aparece na fila e o hunter decide?
  - Aparece na fila com uma badge de retomada e o hunter decide
- **Q15** A persona é sugerida automaticamente pelo cargo e o hunter pode corrigir? Se a persona for corrigida depois, a análise usa a corrigida?
  - Isso!
- **Q16** Contato sem WhatsApp: o toque de WhatsApp é **pulado**, **trocado** por LinkedIn, ou o contato sai da cadência? Para a obrigação, o toque pulado conta?
  - O toque de WhatsApp é pulado.

### AT, Pipedrive e funil
- **Q17** ⭐ Como uma AT se liga ao **contato** da plataforma? A skill manda algum identificador (LinkedIn, telefone, e-mail, nome+empresa)? Já aconteceu de uma AT não casar com nenhum contato?
  - A skill manda o nome+empresa e há uma página de conciliação para o LO quando não for possível fazer essa detecção.
- **Q18** ⭐ "AT marcada naquela semana conta para aquela semana": a data que vale é a de quando a AT foi **marcada** (registrada) ou a data **da reunião**? E uma AT reagendada conta de novo?
  - A de quando a AT for marcada e não, uma AT reagendada não vale de novo.
- **Q19** Quais são as etapas exatas do funil **depois** da AT no Pipedrive (nomes, na ordem) e quais contam como "avanço"? Perda e cancelamento entram na análise?
  - AT Diagnostico Realizada -> AT Aprofundamento Marcada -> Proposta Agendada -> Negociação -> Aprovação Verbal. O avanço é contato com AT Aprofundamento e Proposta Agendada. Sim, tudo isso entra na análise.
- **Q20** Para analisar "setor que mais avança", o setor que vale é o **da empresa** ou o **da alocação do hunter** naquela semana? (Normalmente coincidem; quando não coincidem?)
  - O da empresa, porque o hunter provavelmente vai marcar numa semana em que ele está alocado em outro setor, então precisaria ter essa conciliação também.

### Ciclos, semanas e metas
- **Q21** ⭐ O que significa "**cumprir a prospecção**"? Um número de empresas por semana? De conexões? Ele é o mesmo para todos os hunters, ou cada um tem o seu?
  - Prospectar o numero de empresas por semana (igual para todos)
- **Q22** Quais **metas** existem (empresas, conexões, toques, respostas, ATs)? Elas são por hunter e por semana, por ciclo, por setor?
  - Existem as metas de AT e são por semana para a equipe toda
- **Q23** A **competição** (ranking, grupos, subgrupos, pontuação) ainda existe? Só no hackathon, ou no ciclo também?
  - Existe em ambos
- **Q24** A semana começa na segunda? Quem define as datas do ciclo e das semanas? A semana do hackathon pertence ao ciclo seguinte ou é separada?
  - O LO precisa ter essa opção de definir as semanas.
- **Q25** ⭐ **Histórico:** quais ciclos existem no app antigo, e como eram as semanas em cada um (quando mudou para o ritmo escalonado)? Vamos migrar **todo** o histórico ou só o ciclo atual?
  - Vamos migrar todo o histórico de lá.

### Métricas e dashboards
- **Q26** Liste as **5 a 10 perguntas** que a liderança faz toda semana na Reunião de Outbound (por exemplo, "quem está atrasado na cadência?", "quantas ATs por setor?"). O dashboard novo vai nascer daí.
  - Quais os setores que mais marcaram?
  - Quem foi o hunter da semana (pontuação ainda vai ser definida)?
  - Estamos atrás da meta?
  - O que está convertendo mais?
    [Não sei mais perguntas]
- **Q27** Do app atual, o que é **realmente usado** hoje: export para Sheets, página de tarefas do Pipedrive, reconciliação, curvas, A/B? O que pode morrer?
  - O export não é utilizado mas é bom ter, para garantir um backup.
- **Q28** Você tem um exemplo concreto de "**relatório que não bate**" (qual número contra qual)? Isso vira um teste de regressão.
  - Não.

### Forks
- **Q29** ⭐ Outro núcleo pode ter um **funil de outbound com outras etapas** (por exemplo, sem LinkedIn, com ligação ou com e-mail)? Ou o fluxo prospectar → conectar → cadência → resposta → AT é o mesmo para todos?
  - É o mesmo para todos
- **Q30** Os outros núcleos usam o **mesmo Pipedrive** (mesma conta, funis diferentes) ou contas separadas?
  - Usam outras contas
- **Q31** Dados de leads (telefone, LinkedIn): há alguma regra de **retenção** ou LGPD (apagar depois de X tempo, anonimizar contatos descartados)?
  - Não.
    
    ## Não se importe muito com a arquitetura para outros núcleos por agora.

---

## 14. Regras de negócio consolidadas (rodadas 1 e 2)
> Estas regras serão a base do modelo de dados. Se alguma estiver errada, corrija aqui mesmo.

**Pessoas**
- **B1.** Papéis por ciclo: `hunter`, `cn`, `lo`, `gc` e `ingressante` (hackathon). Uma pessoa pode ter mais de um papel. O GC atribui os papéis; o LO também pode (decidido 2026-12-08), para liberar quem entrou.
- **B2.** Só hunters (e ingressantes no hackathon) prospectam e fazem cadência.
- **B3.** Só o LO configura: ciclos, semanas, alocações, cadências, modelos de mensagem, personas, metas e testes A/B.
- **B4.** O hunter vê apenas os próprios números. A liderança vê tudo. A pontuação e o ranking são restritos.

**Empresas e contatos**
- **B5.** A empresa pertence ao **núcleo**. Quando um hunter cadastra uma empresa, ela fica **bloqueada para qualquer outro hunter até 3 meses depois da última atividade** (cadastro, toque, resposta, AT). Cada atividade nova estende o prazo. O bloqueio é rígido (a plataforma recusa o cadastro) (R1).
- **B5a.** A empresa é identificada **pelo nome**, normalizado: sem acentos nem caixa, sem sufixos como Ltda, S.A., ME, sem espaços extras (R3). Proposta: quando houver nome *parecido*, mostrar um aviso, e o LO pode juntar duplicatas.
- **B6.** **Não existe bloqueio de contato**, só de empresa (R4). A importação não traz a URL do LinkedIn, então o contato é identificado por **nome + empresa**. Se a mesma pessoa voltar mais tarde, a plataforma **reaproveita o registro** quando nome e empresa batem. Cada nova prospecção é uma **abordagem** ligada ao contato. Não há garantia contra homônimos; isso é aceitável.
- **B7.** Só entram na plataforma as conexões **aceitas**. Não se mede convite enviado. A auditoria servia para conferir se o hunter está importando tudo.

**Cadência**
- **B8.** Existe **uma estrutura de cadência** (hoje 5 toques, WhatsApp e LinkedIn; a cold call entra no futuro). Setor e persona mudam só o **texto** das mensagens.
- **B9.** Quando a cadência é alterada, todos os contatos passam para a nova versão. Cada toque grava o modelo usado.
- **B10.** "Cumprir a cadência" = fazer **todos os toques previstos para o dia**. O toque atrasado ainda pode ser feito e conta como **cumprido (atrasado)**. Enquanto ele não é feito, a cadência daquele contato **para**. Quando é feito, **os toques seguintes andam junto**: a próxima data é calculada a partir do dia real do envio, em dias úteis (R5, R6). O LO e o hunter veem a % de toques feitos no dia e o número de atrasados.
- **B10a.** A **cold call** (canal futuro) registra o **resultado** (atendeu, não atendeu, caixa postal, positivo, negativo) (R7).
- **B10b.** (decisão do usuário 2026-12-07) A cadência tem **duas trilhas paralelas**: o **LinkedIn** (passos 1, 3, 5; e qualquer canal que não seja WhatsApp) e o **WhatsApp** (passos 2, 4). Cada passo é planejado a partir do envio real do passo anterior **da mesma trilha**, com os intervalos de todos os passos entre eles (com tudo em dia, as datas são as mesmas da corrente única). O WhatsApp 1 começa **1 dia útil depois do LinkedIn 1 enviado**. Um WhatsApp atrasado **nunca trava** o LinkedIn: B10 ("a cadência para") vale dentro de cada trilha. **Toque de WhatsApp nunca conta como atrasado** (nem na fila, nem nas métricas de atraso: hoje, semana, Painel, Evolução, Situação dos Hunters); envios e respostas de WhatsApp continuam contando em tudo, inclusive nas taxas por passo e canal. **Sem limite diário** de WhatsApp: a fila mostra todos. Resposta (por qualquer canal), AT ou descarte encerram **as duas trilhas**. A cadência termina quando as duas trilhas terminam.
- **B11.** Contato sem WhatsApp: o toque de WhatsApp é **pulado** e não conta como pendente.
- **B11b.** (decisão do usuário 2026-12-13) **Ligação C1** na cadência (doc "Cadência Outbound NTec"): quinta de manhã, antes da W2; se a pessoa não atender ou pedir por escrito, o hunter manda a W2. Passos: 1 LinkedIn 1 · 2 WhatsApp 1 · 3 LinkedIn 2 · **4 Ligação 1** · 5 WhatsApp 2 (mesmo dia) · 6 LinkedIn 3. A ligação é da trilha principal (atrasa e segura o LinkedIn 3, como o LinkedIn), mas **não se aplica** a contato **sem telefone** ou marcado **sem WhatsApp**: fica pulada sem ser gravada (volta se o telefone for preenchido). Mudar o telefone reconcilia a cadência como o "sem WhatsApp". Na virada, rodadas que já tinham passado do dia da ligação ganharam um toque de ligação pulado (migration `20261213000100_cadence_call_step`).
- **B12.** Resposta: **positiva** ou **negativa**. A positiva entra num **funil de conversa**: o hunter cria **tarefas de follow-up** com data para garantir a marcação. A conversa termina em **AT marcada** ou em **concluído**, quando o hunter encerra (R9).
- **B13.** Retomada: o contato **reaparece na fila** na data marcada, com um selo de retomada, e o hunter decide o que fazer. Se ele recomeçar a cadência, é uma **rodada 2** na mesma abordagem (revisão D10).
- **B14.** A persona é **sugerida pelo cargo** e o hunter pode corrigir. A análise usa a persona corrigida.
- **B15.** Teste A/B: em algumas semanas, uma dupla de hunters roda cadências com **mensagens diferentes**, com a mesma estrutura. As métricas que decidem são a **taxa de resposta**, as **respostas positivas** e as **ATs** (R8).

**AT e funil**
- **Início da cadência (decisão 2026-12-14):** uma abordagem "Aguardando início" começa a cadência no dia em que o contato passa a ter uma empresa do próprio hunter, não bloqueada para ele. Isso vale na importação, ao salvar o contato em Contatos (mesmo sem trocar a empresa) e na carga do app antigo. Sem empresa do hunter, ela continua aguardando. Código: `services/contacts/start.ts` (`startIfReady`).
- **B16.** A AT chega pelo card do Pipedrive com **nome + empresa** (título "{Empresa} - {Prospect}"; até 2026-12-14, pela skill). Quando não dá para identificar o contato, ela vai para uma **fila de conciliação do LO**.
- **B16a.** (decisão do usuário 2026-12-14) Na conciliação, o LO pode marcar a AT como **Indicação** ou **Marcada por e-mail** quando ela não veio da cadência da plataforma. Ela sai da fila sem abordagem e **conta para o hunter** como qualquer AT. O hunter tem que estar definido antes (B17a).
- **B17.** A AT conta na **semana em que foi marcada** (registrada). O reagendamento **não conta de novo**. Cancelamento e no-show **continuam contando** na semana, mas na pontuação e nas métricas de avanço valem **menos** que uma AT realizada (R10).
- **B17a.** A AT marcada pelo hunter = "AT Diagnóstico Marcada" no Pipedrive (R11). **Toda AT tem um hunter**: o mesmo que fez a abordagem e registrou a AT. Não existe AT sem hunter (R12).
- **B18.** O funil depois da AT vem do Pipedrive: AT Diagnóstico Realizada → AT Aprofundamento Marcada → Proposta Agendada → Negociação → Aprovação Verbal. **"Avanço"** = chegar em AT Aprofundamento Marcada ou Proposta Agendada. Perdas e cancelamentos entram na análise.
- **B19.** A análise por setor usa o **setor da empresa**, e não o setor da alocação do hunter.

**Ciclos, semanas e metas**
- **B20.** O LO define o ciclo e as semanas (datas livres). O hackathon é um período próprio. **Hackathon e ciclo nunca acontecem ao mesmo tempo** (revisão D10). Os ingressantes **continuam a cadência** dos próprios contatos depois do hackathon (R15).
- **B21.** "Cumprir a prospecção" = cadastrar **N empresas por semana**. O N é o mesmo para todos os hunters, mas **o LO pode mudá-lo a cada semana** (R13).
- **B22.** Meta: **número de ATs por semana para a equipe toda**, definida pelo LO **semana a semana** (R13).
- **B23.** Existe competição **individual** no hackathon e no ciclo (R14). A regra de pontuação ainda vai ser definida, então o modelo precisa permitir pontuação configurável depois (pesos por evento, por exemplo AT realizada > AT cancelada).
- **B24.** **Todo o histórico** do app antigo será migrado.

**Outros**
- **B25.** O export para Sheets fica, como backup.
- **B25a.** A senha extra de admin **sai**. Ações destrutivas ficam só com o LO, com confirmação na tela e registro em log (R17).
- **B25b.** A página de tarefas do Pipedrive e o acompanhamento por coortes **continuam como ideia**, mas serão redesenhados do zero (R18).
- **B26.** Não há regra de retenção nem de LGPD por enquanto.
- **B27.** Arquitetura para outros núcleos: baixa prioridade agora.

---

## 15. Rodada 2 de dúvidas
> Menos perguntas e mais específicas. ⭐ = muda o modelo.

### Bloqueio de empresa e identidade
- **R1** ⭐ O bloqueio de 3 meses conta a partir de quando: do **cadastro** da empresa ou da **última atividade** (último toque, resposta, AT)? Se a empresa avança (AT marcada), o bloqueio se estende ou ela fica do hunter "para sempre"?
  - Da última atividade. Ela se estende.
- **R2** ⭐ O **mesmo hunter** pode cadastrar de novo uma empresa que ele mesmo prospectou antes (por exemplo, no ciclo seguinte)? E uma empresa que **já é cliente** ou já tem card aberto no Pipedrive deve ser bloqueada também?
  - Nenhum ciclo dura mais de três meses, então ele não consegue.
- **R3** ⭐ Como a plataforma sabe que é **a mesma empresa**? Pelo nome (normalizado), pela URL do LinkedIn da empresa ou pelo domínio do site? Hoje vocês colam a URL do LinkedIn ao cadastrar?
  - Pelo nome.
- **R4** ⭐ E como sabe que é **o mesmo contato**? A URL do perfil do LinkedIn vem na importação? (Sem um identificador estável, "mesmo registro" vira adivinhação por nome.)
  - Não vem, a gente não bloqueia contato, a gente bloqueia empresas.

### Cadência
- **R5** ⭐ Quando um toque atrasa e a cadência "para": os toques seguintes **andam junto** (as datas são recalculadas a partir do dia em que o toque atrasado foi feito) ou **mantêm as datas originais**?
  - Andam junto
- **R6** Para o **cumprimento da cadência** na semana: um toque feito com atraso conta como cumprido (atrasado) ou como não cumprido? Como você quer ver isso: % de toques no dia, número de atrasados, ou os dois?
  - Cumprido (atrasado), os dois
- **R7** Na **cold call**, o que precisa ser registrado: só "liguei", ou também o resultado (atendeu, não atendeu, caixa postal, resposta positiva/negativa)?
  - Resultado também
- **R8** No **teste A/B**, o que muda entre as variantes: só as mensagens, ou também a estrutura (número de toques, ordem dos canais, intervalos)? E qual métrica decide o vencedor (taxa de resposta, respostas positivas, ATs)?
  - Só as mensagens. Essas são as principais métricas mesmo
- **R9** Existe a etapa **"conversa"** (respondeu positivo, ainda não marcou)? Vocês querem medir quanto tempo leva de resposta positiva até AT? E uma resposta positiva que nunca vira AT vira o quê depois de um tempo?
  - Vira concluído, quando o hunter mandar. A ideia é ter um funil nesse sentido, bem intuitivo com contatos respondidos para que o próprio hunter coloque tasks de follow up para conseguir garantir a marcação da AT.

### AT e funil
- **R10** ⭐ Uma AT **cancelada** ou com **no-show** ainda conta para a semana em que foi marcada? (O reagendamento não conta de novo, mas o cancelamento tira da conta?)
  - Conta, mas com as métricas de avanço, elas terão menos peso do que uam que acontecu.
- **R11** Confirmando a primeira etapa: a AT que o hunter marca corresponde a "**AT Diagnóstico Marcada**" no Pipedrive, e "AT Diagnóstico Realizada" é a primeira etapa depois dela?
  - Isso!
- **R12** Quem recebe o crédito da AT: o hunter que fez a abordagem ou quem registrou? Pode haver AT sem hunter (por exemplo, de indicação)?
  - Não, e o hunter que fez a abordagem é o que registra

### Ciclos, competição e métricas
- **R13** O **N de empresas por semana** (B21) é fixo no ciclo ou o LO muda semana a semana? E a meta de ATs (B22) também muda por semana?
  - Ambos mudam
- **R14** Na competição do **ciclo**, é individual (hunter contra hunter) ou em grupos/duplas? E no hackathon? (No app antigo havia grupos e subgrupos.)
  - Individual
- **R15** Os ingressantes do hackathon: os contatos e as empresas que eles prospectam **continuam** depois do hackathon? Quem continua a cadência desses contatos?
  - Sim, e eles mesmo continuam.
- **R16** Proposta de perguntas para o dashboard semanal (complementando a Q26). Marque ✅ nas que fazem sentido e ❌ nas que não:
  - [ ] Quem está **atrasado** na cadência hoje e na semana?✅
  - [ ] Todo mundo **cumpriu a prospecção** (N empresas)?✅
  - [ ] Quantas **ATs por hunter** e por setor na semana, e quanto falta para a meta?✅
  - [ ] **Taxa de resposta** (e de resposta positiva) por toque, canal e modelo de mensagem?✅
  - [ ] Conversão **resposta positiva → AT** por setor e persona?✅ + Conversão Prospect -> AT
  - [ ] Quantas ATs da semana **avançaram** (Aprofundamento ou Proposta)?✅
  - [ ] Quantas **retomadas** vencem esta semana?✅
  - [ ] Quantas ATs estão na **fila de conciliação**?✅
  -
- **R17** Q6, a senha extra de admin: a minha sugestão é **remover**. Ações destrutivas ficam só com o LO, com confirmação na tela e registro em log (quem, o quê, quando). Pode ser?
  - Pode remover
- **R18** Do app antigo: a **página de tarefas do Pipedrive** por hunter e as **curvas e coortes** do dashboard são usadas? Se não, morrem.
  - Precisa ser refinado bastante, mas a ideia é a gente ter esse acompanhamento também.

---

## 16. Fechamento do D0
**Dashboard semanal: perguntas aprovadas** (Q26 + R16). Elas vão orientar as consultas que o modelo precisa responder bem:
1. Quais setores mais marcaram AT na semana?
2. Quem foi o hunter da semana (pontuação a definir)?
3. Estamos atrás da meta de ATs da semana?
4. O que está convertendo mais?
5. Quem está atrasado na cadência hoje e na semana?
6. Todo mundo cumpriu a prospecção (N empresas)?
7. Quantas ATs por hunter e por setor, e quanto falta para a meta?
8. Taxa de resposta (e de resposta positiva) por toque, canal e modelo de mensagem.
9. Conversão resposta positiva → AT por setor e persona, e conversão **prospect → AT**.
10. Quantas ATs da semana avançaram (Aprofundamento ou Proposta)?
11. Quantas retomadas vencem esta semana?
12. Quantas ATs estão na fila de conciliação?

**Pendências que não bloqueiam o modelo** (a resolver depois, sem mudar o schema):
- **P1.** Empresa que **já é cliente** ou já tem card aberto no Pipedrive também deve ser bloqueada? (parte não respondida da R2). O modelo vai aceitar bloqueios manuais e importados.
- **P2.** A regra de **pontuação** da competição (B23) fica configurável e será definida depois.
- **P3.** Os ingressantes podem **prospectar empresas novas** depois do hackathon, ou só continuar a cadência? (R15). Por enquanto, a permissão fica por papel.
- **P4.** O redesenho das tarefas do Pipedrive e das coortes (B25b).
