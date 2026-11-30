---
tipo: briefing
status: pronto para prototipar
tags: [outbound-ntec, frontend, prototipo]
criado: 2026-11-29
---
[]()# Brief do protótipo: Cadência Outbound (novo frontend)

> **Para que serve:** é a entrada para construir, no Claude, o protótipo do frontend novo do Cadência Outbound. O documento é autossuficiente: dá para colar ou enviar inteiro sem nenhum outro arquivo.
> **Escopo:** só a interface (telas, estados, fluxos). Regras de negócio e dados já estão decididos e implementados no backend. O protótipo não precisa calcular nada de verdade, só mostrar o comportamento com dados de exemplo.
> **Referências opcionais** (anexar junto, se quiser): `design-reference.md` (design system do app antigo), `old-app-inventory.md` (inventário de telas antigo) e as capturas em `old-app-screenshots/`.

---

## 0. Como usar este documento
1. Comece pelo **design system** (seção 9) e pela **navegação** (seção 4).
2. Prototipe as telas **na ordem de prioridade**: Envios de hoje → Início → Importar → Empresas → Contatos → ATs → Painel semanal → configurações do LO → Pessoas e papéis.
3. Para cada tela, siga a especificação da seção 5 e use os dados de exemplo da seção 8.
4. Entregue o que está na seção 10.

---

## 1. O produto
O Cadência Outbound é a ferramenta de **operação e acompanhamento do outbound** do NTec (Núcleo de Tecnologia e Inovação da Poli Júnior).
- **Hunters** escolhem empresas no LinkedIn Sales Navigator, conectam pessoas dessas empresas e rodam uma **cadência de mensagens** (LinkedIn e WhatsApp) até conseguirem marcar uma **AT** (Análise Técnica, a reunião de diagnóstico com o lead).
- **A liderança** acompanha se os hunters estão cumprindo as obrigações e planeja a estratégia com base nos números.

**North star:** ATs marcadas por semana.
**Por que existe:** o Pipedrive não mostra bem o topo do funil (prospecção, conexão, cadência, resposta). Depois que a AT é marcada, o Pipedrive passa a ser a fonte da verdade e a plataforma só espelha o que está lá.

## 2. Pessoas e papéis
Os papéis são **por ciclo**, e uma pessoa pode ter mais de um (por exemplo, o LO também é CN).

| Papel | Quem é | O que vê | O que faz |
|---|---|---|---|
| **Hunter** | Prospecta (6 no ciclo atual) | Só os **próprios** números e contatos | Cadastra empresas, importa conexões, faz a cadência, registra respostas e ATs |
| **Ingressante** | Participa do hackathon | Igual ao hunter | Prospecta no hackathon e depois continua a cadência dos próprios contatos |
| **CN** (consultor de negócios) | Conduz a AT e o card no Pipedrive | Tudo do ciclo | Consulta, acompanha ATs |
| **LO** (Líder de Outbound) | Coordena o outbound | Tudo do ciclo | **Único que configura**: ciclos, semanas, metas, alocações, cadência, mensagens, personas, setores, testes A/B, bloqueios |
| **GC** (Gerente Comercial) | Gestão comercial | Tudo do ciclo | Administra **pessoas e papéis** |

- A **liderança** é formada por CN, LO e GC.
- Quem entra sem papel no ciclo ativo vê a tela "Aguardando acesso" (ver 5.0).

## 3. Restrições e princípios
- **Só desktop.** Não há layout de celular. Largura útil de cerca de 1120px ao lado da navegação lateral.
- **Tudo em português do Brasil**, com datas em DD/MM e semanas tipo "S03 · 10–14/11".
- **Login só com Google**, restrito a e-mails @polijunior.com.br. Não há senha nem cadastro.
- **Estado tem palavra:** cor nunca é o único sinal (atrasado, na meta, sem empresa…).
- **Taxa sempre com volume:** "52,4% (11 de 21)", nunca só a porcentagem.
- **Ações destrutivas** pedem confirmação num diálogo. As irreversíveis pedem digitar uma palavra (por exemplo, EXCLUIR).
- **Listas grandes** usam paginação de 50 ou "Mostrar mais" em lotes de 50. A fila do LinkedIn 1 pode ter milhares de itens.
- **Uma ação principal por região da tela.**
- **Pontos de celebração:** só dois, quando uma AT é marcada e quando a fila do dia termina.

## 4. Navegação por papel
Sidebar fixa à esquerda, com grupos. Cada pessoa só vê os grupos dos seus papéis. No topo, o seletor de **ciclo/semana atual** (somente leitura para o hunter). No rodapé, o avatar com nome, papéis e "Sair".

| Grupo | Itens | Quem vê |
|---|---|---|
| **Prospecção** | Início · **Envios de hoje** (com o número pendente) · Conversas · Contatos · Empresas · Importar | Hunter, Ingressante |
| **Reuniões** | ATs | Todos (o hunter vê as próprias) |
| **Referência** | Modelos de mensagem | Todos |
| **Liderança** | **Painel semanal** · Hunters · Conciliação de ATs (com o número na fila) · Competição · Testes A/B | CN, LO, GC |
| **Configuração** | Ciclos e semanas · Alocações · Cadência e mensagens · Personas · Setores e portes · Bloqueios de empresa | LO |
| **Pessoas** | Pessoas e papéis | GC |

---

## 5. Telas

### 5.0 Login e "Aguardando acesso"
- **Login:** marca "Outbound NTec", a frase "Entre com seu e-mail @polijunior.com.br" e o botão **Entrar com Google**.
  - Estados: carregando ("Abrindo o Google…") e erro (aviso com o motivo, por exemplo "Use um e-mail @polijunior.com.br").
- **Aguardando acesso:** a pessoa logou mas não tem papel no ciclo ativo. Mostra "Seu acesso ainda não foi liberado. Fale com o GC." e o botão Sair.

### 5.1 Início (hunter)
- **Objetivo:** responder "como está minha semana e da equipe?" e levar direto para os envios.
- **Blocos:**
  1. **Saudação + meta da equipe:** "Boas-vindas, Ana. A equipe está a **3 ATs** da meta da semana (9 de 12)".
  2. **CTA principal:** "Começar os envios de hoje (23)".
  3. **Meus números da semana:** empresas prospectadas vs. a meta N (por exemplo "8 de 10"), toques feitos no dia vs. previstos, **toques atrasados**, respostas, ATs.
  4. **ATs da semana da equipe:** slots da meta preenchidos (sem ranking: o hunter não vê o placar dos outros).
  5. **Hoje e atrasados**, lado a lado: os próximos envios e a lista de atrasados.
  6. **Retomadas que vencem hoje** e **follow-ups de hoje** (das conversas).
- **Estados:** semana sem meta definida, nenhum envio previsto e sem alocação na semana (com o aviso "Você ainda não foi alocado num setor nesta semana").

### 5.2 Envios de hoje (hunter), a tela mais importante
- **Objetivo:** fazer todos os toques previstos para o dia, um por um, o mais rápido possível.
- **Cabeçalho:**
  - data por extenso, seletor de data e botão "Hoje";
  - **barra de progresso:** "14 de 23 envios feitos", com "**3 atrasados**" em vermelho e "**2 com dados faltando**" em âmbar.
- **Abas:** uma por passo da cadência, com o ponto de cor do canal e a contagem.
  - Hoje são LinkedIn 1 · WhatsApp 1 · LinkedIn 2 · WhatsApp 2 · LinkedIn 3, mas **a quantidade de passos e os canais são configuráveis**: não fixe 5 no desenho.
  - Mais a aba **Retomadas**.
  - No futuro entra o canal **Ligação (cold call)**.
- **Cartão de contato:**
  - **Linha 1:** nome e selos:
    - "Atrasado · previsto 12/11", com borda de alerta;
    - "Rodada 2" (contato retomado que recomeçou a cadência);
    - "sem empresa", "sem cargo" ou "sem telefone".
  - **Linha 2:** cargo · empresa.
  - **Linha de meta:** selo do canal, setor › subsetor da empresa, código do modelo em fonte mono (por exemplo `IN01`, com tooltip "cadência do setor" ou "modelo padrão"), persona (com o selo "sugerida" se não foi confirmada) e "previsto DD/MM".
  - **Ações:**
    - **Copiar mensagem**: copia o texto já preenchido com as variáveis;
    - **Abrir WhatsApp**: só em passo de WhatsApp com telefone válido, abre o wa.me com o texto;
    - **Marcar como enviado**: é a ação principal;
    - **Sem WhatsApp**: pula todos os toques de WhatsApp desse contato;
    - "Editar dados";
    - "Respondeu" (abre o diálogo de resposta, 5.4).
  - **Ver mensagem**: expande uma prévia do texto renderizado. No app antigo o texto nunca aparecia no cartão; avaliar.
  - **Dados faltando:** se a mensagem usa [EMPRESA] ou [CARGO] e o dado falta, copiar e abrir o WhatsApp ficam bloqueados. Aparece uma faixa "A mensagem usa empresa e cargo. Complete antes de copiar." com o botão **Completar dados**, que edita direto no cartão.
  - **Ao marcar enviado:** o botão vira "Enviado ✓", o cartão sai da fila com animação curta (cerca de 160ms) e aparece o toast "LinkedIn 2 registrado para Bruno".
- **Regras que a tela precisa mostrar:**
  - aparece só o **primeiro passo pendente** de cada contato, quando a data prevista é hoje ou antes;
  - **toque atrasado:** pode ser feito mesmo assim e conta como "cumprido (atrasado)". Enquanto ele não é feito, a cadência daquele contato fica parada; quando é feito, os próximos toques **andam junto** (datas recalculadas em dias úteis a partir do envio real);
  - ordem: atrasados primeiro, depois por data prevista;
  - contato com AT marcada, resposta ou descartado **sai da fila**.
- **Aba Retomadas:**
  - contatos cuja data de retomada chegou, mais atrasados primeiro, com o selo "Retomar hoje" ou "Retomar: atrasada 3 dias" e o motivo anotado;
  - ações: **Recomeçar cadência (rodada 2)** · Registrar contato avulso · Trocar a data · Encerrar.
- **Estados:** "Fila em dia" (momento de celebração), carregando com skeleton e lote de 50 com "Mostrar mais".

### 5.3 Conversas (hunter)
- **Objetivo:** o funil das respostas positivas até a AT.
- **Lista:** contatos que **responderam positivo**, ainda sem AT. Cada um mostra há quantos dias respondeu, o toque que gerou a resposta e o próximo follow-up.
- **Ações:**
  - **Criar tarefa de follow-up** (título + data);
  - marcar a tarefa como feita;
  - **Registrar AT** (abre 5.7 com o contato preenchido);
  - **Encerrar conversa** (vira "concluído").
- **Visões:** "Follow-ups de hoje" · "Atrasados" · "Todas". Kanban opcional com as colunas Respondeu → Follow-up → AT marcada. Avaliar se ajuda ou se a lista basta.
- **Estados:** sem conversas e follow-up atrasado (selo vermelho).

### 5.4 Diálogo "Registrar resposta"
- **Campos:**
  - Positiva / Negativa;
  - data (padrão hoje);
  - **em qual toque veio a resposta**, pré-selecionado com o último toque enviado; existe a opção "antes do primeiro toque".
- Se for **positiva**, a abordagem vai para Conversas. Se for **negativa**, é encerrada.
- **Retomar depois** (ação separada): data + motivo opcional (até 300 caracteres).

### 5.5 Contatos (hunter: os próprios; liderança: todos)
- **Objetivo:** consultar e corrigir contatos e o andamento de cada abordagem.
- **Tabela (50 por página):**
  - nome;
  - empresa;
  - cargo;
  - persona;
  - **marcadores da cadência**: um por passo, com os estados enviado, próximo, atrasado, pulado e o número da rodada;
  - próximo envio;
  - situação: Aguardando início, Em cadência, Em conversa, AT marcada, Concluído, Descartado;
  - resposta;
  - data da conexão.
- **Filtros:** busca, situação, resposta (positiva/negativa), pendência de dados (sem empresa, sem cargo, sem telefone), com retomada, semana da importação e (para a liderança) hunter.
- **Ações em lote:** "Marcar LinkedIn 1 como enviado hoje" e "Descartar" (reversível). "Selecionar todos" vale para o filtro inteiro, não só a página.
- **Ficha do contato** (painel lateral ou página):
  - dados da pessoa (editáveis);
  - empresa (vínculo);
  - persona (sugerida vs. confirmada);
  - "sem WhatsApp";
  - **linha do tempo da abordagem**: conexão, toques (com o modelo usado, o envio e se foi atrasado), resposta, retomadas, follow-ups e AT;
  - **outras abordagens** da mesma pessoa, de outros ciclos ou hunters.
- **Regra:** o hunter **não exclui** contatos, só descarta.

### 5.6 Empresas (hunter)
- **Objetivo:** cadastrar as empresas prospectadas na semana. É isso que mede a obrigação de prospecção.
- **Cadastro em lote:**
  - um textarea com uma empresa por linha;
  - a prévia mostra "**N novas · M já cadastradas · K bloqueadas**";
  - campos comuns ao lote: setor, subsetor, porte, artigo da empresa ("a", "o" ou sem artigo, usado nas mensagens: "na Acme"/"no Grupo X") e semana da prospecção.
- **Bloqueio:**
  - uma empresa trabalhada por outro hunter nos **últimos 90 dias** (contados da última atividade: cadastro, toque, resposta ou AT) **não pode** ser cadastrada;
  - mostrar "Bloqueada · Carla prospectou em 03/11 · libera em 01/02" (sem expor dados além disso);
  - há também **bloqueios manuais** do LO, por exemplo "já é cliente";
  - o reconhecimento é pelo **nome**: ignora acento, maiúscula e sufixos como Ltda ou S.A. Nome parecido mostra o aviso "Parecida com: …".
- **Lista:** empresas agrupadas por semana, com edição inline, os selos "sem contatos" e "cadência do setor incompleta" e a contagem de contatos.
- **Meta da semana:** "8 de 10 empresas nesta semana".

### 5.7 Importar conexões (hunter)
- **Passo 1, colar:** a pessoa seleciona tudo (Ctrl+A) na página de conexões do LinkedIn (em português ou inglês), copia e cola num textarea grande. Opcional: "importar só conexões a partir de DD/MM".
- **Passo 2, prévia:**
  - contagens: **novos**, **já cadastrados** e **fora do filtro**;
  - tabela paginada: nome, headline, data da conexão, **empresa sugerida** (editável, tirada do headline "… na Acme"), **persona sugerida** (editável) e situação (Novo, Já cadastrado, Antes da data escolhida, Sem data);
  - a empresa sugerida pode estar bloqueada: mostrar e impedir a importação daquele contato.
- **Confirmar:** "Importar 37 novos contatos". Aparece um toast e a pessoa vai para Contatos (ou para Envios de hoje).
- **Estados:** texto colado sem nenhuma conexão reconhecida (mostrar ajuda de como copiar) e importação parcial.
- **Regra:** o preenchimento automático só preenche campos vazios e, na dúvida, deixa em branco.

### 5.8 ATs (todos; o hunter vê as próprias)
- **Faixa de números:** ATs marcadas · Realizadas · No-show (em alerta) · Remarcadas · Canceladas, para a semana ou o ciclo escolhido.
- **Tabela:**
  - data de registro, que define a semana em que a AT conta;
  - data da reunião, com "era 12/11" se foi remarcada;
  - prospect · empresa;
  - hunter;
  - CN;
  - status;
  - etapa no Pipedrive;
  - selo "**Na fila de conciliação**".
- **Registrar AT:** diálogo com duas abas.
  - "Colar Ficha": a ficha de AT do WhatsApp, que é lida automaticamente e mostra os campos preenchidos para conferir.
  - "Manual": contato (busca nas abordagens do hunter), tipo (Diagnóstico ou Aprofundamento), data e hora, CN e canal.
  - Ao salvar, aparece o momento de celebração.
- **Detalhe da AT:** dados, **histórico de eventos** (marcada, remarcada, no-show, realizada, cancelada, etapas do Pipedrive) e as ações Marcar realizada / Remarcar / No-show / Cancelar.
  - Quando a AT tem card no Pipedrive, o status vem de lá e as ações ficam desabilitadas, com a explicação.
- **Regras:**
  - a AT conta na **semana em que foi marcada**; uma remarcação **não conta de novo**;
  - uma AT **cancelada ou com no-show continua contando** na semana, mas vale menos na pontuação.

### 5.9 Conciliação de ATs (liderança)
- **Objetivo:** ligar ATs que chegaram pela skill (nome + empresa) a uma abordagem, quando o sistema não achou sozinho.
- **Lista:** cada AT pendente mostra o nome e a empresa enviados e o hunter (se identificado), com **sugestões de abordagens parecidas** e o nível de semelhança.
- **Ações:** Vincular a esta abordagem · Escolher outra (busca) · Definir hunter (quando a skill não identificou).
- **Estado vazio:** "Nenhuma AT para conciliar".

### 5.10 Modelos de mensagem (todos, somente leitura)
- **Seletores:** setor, subsetor, persona e passo.
- **Para cada passo:**
  - o texto **cru** com as variáveis destacadas ([FIRST NAME], [EMPRESA], [NA_EMPRESA], [CARGO], [DOR_DO_SETOR], [NOME], [SAUDACAO], [DIA_SUGERIDO]…);
  - a **prévia renderizada** com um contato de exemplo;
  - o selo "de onde vem": variante A/B, subsetor, setor, persona ou padrão.

### 5.11 Painel semanal (liderança): ver seção 6

### 5.12 Hunters (liderança)
- **Tabela da semana:** hunter · setor alocado · empresas (vs. meta) · toques feitos / previstos · % no dia · atrasados · respostas (positivas) · ATs · avanços.
  - Usar um sinal de status com **ícone e palavra**: "Na meta", "Perto" ou "Abaixo".
- **Ficha do hunter:** a evolução por semana, a conversão por toque e por setor, os atrasados atuais e as ATs.

### 5.13 Competição (liderança)
- Ranking individual do ciclo ou do hackathon, com pontuação **configurável** (pesos por evento, por exemplo AT realizada > AT cancelada; a regra final ainda vai ser definida).
- **"Hunter da semana"** em destaque.
- Para período encerrado, mostrar separadamente o "Placar oficial" (foto do fechamento) e a "Maturação atual" (ao vivo).
- **Os hunters não veem esta tela.**

### 5.14 Testes A/B (LO cria; liderança vê)
- **Criar teste:** nome, descrição, semana inicial e final, variantes A e B (cada uma com as **suas mensagens**, mesma estrutura de cadência) e quais hunters ficam em cada variante (pela alocação).
- **Resultado:** para cada variante, **taxa de resposta**, **respostas positivas** e **ATs**, sempre com o volume e um aviso de amostra pequena. Campo de conclusão.

### 5.15 Ciclos e semanas (LO)
- **Lista de ciclos:** código (por exemplo "26.2" ou "Hacka 27.0"), tipo (Ciclo ou Hackathon), status (Planejado, Ativo, Encerrado) e datas.
  - **Só um período ativo por vez.** Ciclo e hackathon nunca acontecem ao mesmo tempo, e as datas de períodos diferentes não podem se sobrepor: mostrar o erro.
- **Detalhe do ciclo:**
  - a grade de semanas: número, datas livres (sem sobreposição), data da Reunião de Outbound, **meta de empresas por hunter** (N, igual para todos, muda por semana) e **meta de ATs da equipe**;
  - quem participa e com qual papel (somente leitura aqui; editado em Pessoas e papéis).
- **Ações:** criar ciclo, ativar, **encerrar** (confirmação digitando o código; congela o placar) e criar a próxima semana copiando a anterior.

### 5.16 Alocações (LO)
- **Grade semana × hunter:** em cada célula, o setor (e opcionalmente o subsetor) e, se houver teste A/B, a variante. Vários hunters podem estar no mesmo setor.
- **Ações:** copiar a semana anterior e marcar "sem alocação".

### 5.17 Cadência e mensagens (LO)
- **Passos da cadência** (estrutura única para todos):
  - ordem, nome ("LinkedIn 1"), canal e intervalo em **dias úteis** depois do toque anterior;
  - ativar ou desativar;
  - adicionar passo, por exemplo Ligação.
  - **Mudar a cadência vale para todos os contatos em andamento**: avisar isso.
- **Mensagens:** uma matriz de passo × (padrão, setor, subsetor, persona, variante A/B), mostrando quais combinações têm texto próprio e quais herdam (selos "própria", "herdada", "padrão").
- **Editor:**
  - texto com variáveis (inserir por botão);
  - prévia renderizada;
  - **ao salvar, cria uma nova versão** (a antiga fica no histórico, porque cada toque guarda a versão exata enviada); mostrar "v3 · editada em 20/11 por Ana";
  - só pode haver **uma versão ativa** por combinação.
- **Selo** "cadência do setor incompleta" quando falta texto em algum passo.

### 5.18 Personas (LO)
- **Lista das personas:** Owner do Processo, Owner da Operação (padrão), Patrocinador Executivo e Owner da Tecnologia, com a descrição.
- **Regras de sugestão por cargo/headline:** padrões avaliados por prioridade, a primeira que casar vence, aplicados ao cargo e depois ao headline.
  - Fica num modo avançado: as regras são expressões regulares.
  - **Testar:** a pessoa digita um cargo e vê a persona sugerida.

### 5.19 Setores e portes (LO)
- **Árvore setor › subsetor** (2 níveis), com ordem, ativo/inativo e a contagem de empresas.
  - Setor com empresas **não é excluído**, só desativado. Excluir exige digitar EXCLUIR.
- **Portes:** lista ordenável (por exemplo "1–10", "11–50"…).

### 5.20 Bloqueios de empresa (LO)
- **Lista de bloqueios manuais:** empresa, motivo (por exemplo "já é cliente", "card aberto no Pipedrive"), até quando (ou sem prazo) e quem criou.
- Os **bloqueios automáticos** (90 dias de atividade) aparecem só para consulta.

### 5.21 Pessoas e papéis (GC)
- **Tabela de pessoas:** nome, e-mail, login curto, papéis no ciclo ativo, ativo/inativo, último acesso e se já entrou alguma vez (pessoas podem ser cadastradas antes do primeiro login).
- **Ações:**
  - adicionar pessoa (e-mail @polijunior);
  - definir papéis no ciclo (vários ao mesmo tempo);
  - **desativar** (nunca excluir, para preservar o histórico);
  - IDs do Pipedrive (avançado).
- **Destaque** para "Entrou mas está sem papel" (pendentes de liberação).

---

## 6. Painel semanal (liderança)
- **Objetivo:** é a tela da Reunião de Outbound semanal. A primeira dobra responde "**estamos no ritmo da meta?**".
- **Seletor:** ciclo, semana e hunter (todos ou um).

| # | Pergunta da liderança | Bloco sugerido |
|---|---|---|
| 3 | Estamos atrás da meta de ATs da semana? | **KPI grande** "9 de 12 ATs" + medidor + "faltam 3 · 2 dias úteis" |
| 1 | Quais setores mais marcaram AT? | Barras horizontais por setor (ATs, com o volume de abordagens) |
| 7 | Quantas ATs por hunter e por setor, e quanto falta para a meta? | Tabela hunter × ATs, com a meta da equipe repartida apenas como referência |
| 2 | Quem foi o hunter da semana? | Cartão de destaque (pontuação a definir) |
| 5 | Quem está atrasado na cadência hoje e na semana? | Lista de alerta: hunter · atrasados hoje · % de toques no dia na semana |
| 6 | Todo mundo cumpriu a prospecção (N empresas)? | Lista com sinal **Na meta / Perto / Abaixo** (ícone e palavra) |
| 8 | Taxa de resposta (e positiva) por toque, canal e modelo | Tabela ou barras: "LinkedIn 1 · 12,0% (18 de 150)" |
| 9 | Conversão resposta positiva → AT e prospect → AT, por setor e persona | Duas tabelas pequenas com taxa e volume |
| 10 | Quantas ATs da semana avançaram (Aprofundamento ou Proposta)? | KPI + lista das ATs que avançaram |
| 11 | Quantas retomadas vencem esta semana? | KPI pequeno com link para a lista |
| 12 | Quantas ATs estão na fila de conciliação? | KPI pequeno com link para a Conciliação |
| 4 | O que está convertendo mais? | Bloco "Destaques": melhor modelo, melhor persona e melhor porte (com o volume) |

**Regras dos gráficos:**
- uma métrica por gráfico;
- nada de pizza;
- toda taxa com o volume;
- dados da semana corrente marcados como "parcial".

---

## 7. Glossário e regras de negócio (resumo)
**Termos:**
- **Ciclo:** 3 por ano (`.0`, `.1`, `.2`).
- **Hackathon:** período antes do ciclo, com ingressantes.
- **Semana:** a unidade das métricas, definida pelo LO.
- **Alocação:** o setor do hunter na semana.
- **Abordagem:** cada vez que um hunter prospecta uma pessoa. A mesma pessoa pode ter várias abordagens ao longo do tempo.
- **Toque:** um envio da cadência.
- **Rodada:** recomeço da cadência depois de uma retomada.
- **Retomada:** voltar a falar com o contato numa data.
- **Conversa:** respondeu positivo e ainda não marcou AT.
- **AT:** Análise Técnica, a reunião.
- **Ficha de AT:** a mensagem padronizada do WhatsApp lida pela skill.
- **Conciliação:** ligar uma AT a uma abordagem.

**Regras que a interface precisa refletir:**
1. **Empresa do núcleo:** fica bloqueada por 90 dias depois da última atividade de outro hunter. É identificada pelo nome normalizado.
2. **Contato:** não é bloqueado. É reaproveitado por nome + empresa.
3. **Só entram conexões aceitas no LinkedIn.**
4. **Cadência:**
   - estrutura única; setor, persona e variante mudam só o texto;
   - mudar a cadência vale para todos;
   - cada toque guarda a versão exata da mensagem.
5. **Cumprir a cadência** = fazer todos os toques do dia. O atrasado conta como "cumprido (atrasado)" e os próximos andam junto.
6. **Sem WhatsApp:** os toques de WhatsApp são pulados e não contam como pendentes.
7. **Resposta:** positiva (vira conversa) ou negativa (encerra). Na retomada, o hunter decide; recomeçar cria a rodada 2.
8. **Persona:** sugerida pelo cargo, corrigível. A análise usa a corrigida.
9. **AT:**
   - conta na semana em que foi marcada; a remarcação não conta de novo;
   - cancelada ou no-show conta, mas vale menos;
   - toda AT tem um hunter;
   - a AT que chega sem contato identificado vai para a conciliação.
10. **Depois da AT, o Pipedrive manda.** Funil: AT Diagnóstico Realizada → AT Aprofundamento Marcada → Proposta Agendada → Negociação → Aprovação Verbal. "Avanço" é chegar em Aprofundamento ou Proposta.
11. **Análise por setor** usa o setor da empresa, e não o setor da alocação.
12. **Meta de prospecção:** N empresas por hunter por semana, igual para todos e definida por semana. **Meta de ATs:** da equipe, por semana.
13. **Competição:** individual, com pontuação configurável (ainda a definir).
14. **Pessoas:** são desativadas, nunca excluídas. Ações destrutivas ficam só com o LO e ficam registradas em log.

## 8. Dados de exemplo (fictícios)
- **Ciclo** "26.2", ativo, de 06/10 a 19/12. Semanas S01 a S11 de segunda a sexta. A semana atual é a **S08 (24–28/11)**, com meta de **10 empresas por hunter** e **12 ATs para a equipe**. Reunião de Outbound nas segundas.
- **Pessoas:**
  - Hunters: Ana Ribeiro, Bruno Tavares, Carla Nunes, Diego Matos, Elisa Prado e Felipe Souza.
  - CNs: Gabriel Lima (também LO) e Helena Costa.
  - GC: Igor Mendes.
  - Ingressante: Júlia Alves.
- **Setores:** Saúde (Hospitais, Clínicas), Varejo (Supermercados, Moda), Indústria (Alimentos, Química), Logística, Educação.
- **Portes:** 1–10 · 11–50 · 51–200 · 201–500 · 501–1000 · 1000+.
- **Empresas:** Hospital Santa Aurora (Saúde › Hospitais, "o"), Rede Bom Preço (Varejo › Supermercados, "a"), Química Paulista (Indústria › Química, "a"), TransVale Logística ("a"), Colégio Horizonte (Educação, "o"), Grupo Ferraz Alimentos ("o").
- **Contatos (exemplos):**
  - Marina Coelho, Gerente de Operações no Hospital Santa Aurora (Owner da Operação), passo WhatsApp 1, **atrasado** (previsto 26/11);
  - Rafael Duarte, Diretor de TI na Rede Bom Preço (Owner da Tecnologia), LinkedIn 2 hoje;
  - Patrícia Gomes, Analista de Processos na Química Paulista (Owner do Processo), **sem telefone**;
  - Lucas Ferreira, CEO da TransVale (Patrocinador Executivo), **respondeu positivo** há 2 dias, follow-up amanhã;
  - Sofia Martins, Coordenadora Pedagógica no Colégio Horizonte (persona sugerida, não confirmada), **retomada** para hoje, motivo "pediu para falar depois das férias";
  - Thiago Rocha, sem empresa identificada (headline "Consultor independente"), **dados faltando**.
- **ATs da semana:** 9 marcadas (2 realizadas, 1 no-show, 1 remarcada "era 25/11", 1 cancelada) e 1 na fila de conciliação ("Pedro Antunes · Mercado Central", vinda da skill).
- **Mensagem de exemplo** (passo LinkedIn 1, código `IN01`):
  > Olá, [FIRST NAME]! Tudo bem?
  > [RAPPORT]
  > Vi que você atua como [CARGO] [NA_EMPRESA] e imaginei que parte dos desafios do time esteja relacionada a [DOR_DO_SETOR].
  > Sou [NOME], [CONSULTOR] da Poli Júnior (empresa júnior da Escola Politécnica da USP). No Núcleo de Tecnologia desenvolvemos sistemas, plataformas e aplicações sob medida…
- **Mensagem de exemplo** (WhatsApp 1, `WT01`):
  > Olá, [FIRST NAME]! Tudo bem? Sou [NOME], [CONSULTOR] de negócios da Poli Júnior… identificamos sinergias com [A_EMPRESA]… Podemos agendar uma conversa rápida na [DIA_SUGERIDO]?

## 9. Design: ponto de partida (refinar à vontade)
**Manter do design system antigo** (detalhes em `design-reference.md`):
- **tema escuro:**
  - fundo `#121212`, sidebar `#181818`, cartão `#1E1E1E`, faixa interna `#232323`, controle `#2A2A2A`;
  - textos `#FFFFFF` (títulos), `#DEDEDE` (corpo), `#A8A8A8` (secundário).
- **cores:**
  - primária **azul NTec `#8AB8F2`**, com texto preto;
  - destrutivo `#CF6679`;
  - canal **LinkedIn** `#8AB8F2` e **WhatsApp** teal `#03DAC6`;
  - sucesso verde `#A5D6A7` (diferente do WhatsApp de propósito);
  - alerta `#FFB74D`.
- **tipografia:**
  - Host Grotesk nos títulos, Nunito Sans no corpo, JetBrains Mono nos códigos de modelo;
  - escala 30 / 20 / 16 / 15 / 13 / 12, com KPI em 40.
- **raios** 4/6/8/10. Densidade confortável em formulários e compacta nas tabelas.
- **componentes:**
  - selos de canal, situação, funil, pendência e persona;
  - tabela densa com cabeçalho fixo e ordenação;
  - cartão de KPI;
  - linha de alerta;
  - medidor de meta com sinal (ícone e palavra);
  - diálogo de confirmação (com palavra opcional);
  - estados vazio, carregando e erro;
  - controle segmentado;
  - "zona de perigo".
- **movimento** só funcional: saída de cartão em cerca de 160ms, uma curva `cubic-bezier(0.23,1,0.32,1)`, skeletons e respeito a "reduzir movimento".
- **marca** "Outbound NTec".

**Repensar:**
- tema escuro só, ou oferecer o claro também;
- a hierarquia do Início;
- o cartão da fila (no app antigo, o texto da mensagem não aparecia);
- o Painel semanal, que deve nascer das 12 perguntas e não das abas antigas.

**Dores do app antigo a evitar:**
- cartão da fila muito alto, com campos de edição sempre abertos;
- tabela de contatos com 15 colunas cheias de inputs que salvavam ao sair do campo, sem confirmação;
- três botões "Salvar" na mesma tela;
- listas de até 2000 linhas sem paginação;
- dashboard com cerca de 13 blocos sem hierarquia;
- importação sem aviso quando nada é reconhecido;
- confundir "área" (do contato) com "setor" (da empresa). No app novo, **só existe o setor da empresa**.

## 10. O que eu preciso de volta
Salvar em `docs/frontend/prototype/`, com uma pasta por tela (por exemplo `docs/frontend/prototype/envios-de-hoje/`):
1. **O protótipo de cada tela:** export HTML/React ou o link do artifact, mais uma captura.
2. **Tokens finais:** cores (com os nomes), fontes, escala tipográfica, espaçamentos, raios e sombras, se houver.
3. **Lista de componentes**, com as variações (por exemplo: Selo de canal: LinkedIn, WhatsApp, Ligação).
4. **Decisões e mudanças** em relação a este brief: telas fundidas ou cortadas, fluxos diferentes, textos.
5. **Ordem de prioridade** das telas para implementar, se for diferente da seção 0.

Com isso, cada tela vira uma entrega: ligo o protótipo aprovado às rotas do backend, que já estarão prontas e testadas, escrevo o teste de ponta a ponta e abro um PR com o preview na Vercel para você revisar.
