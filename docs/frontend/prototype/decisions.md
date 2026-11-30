---
tipo: decisao
status: proposta do protótipo v2 (a aprovar)
tags: [outbound-ntec, frontend, prototipo]
criado: 2026-11-30
---
# Decisões e mudanças em relação ao brief (v2)

A v1 seguia de perto o design system do app antigo. A v2 foi refeita do zero a partir da referência do ValidTech (NTec), como pedido.

## Direção visual
- **Referência:** ValidTech. Dela vieram:
  - a barra de ícones em círculo, com o botão de expandir ao lado do título;
  - os painéis de vidro grafite com cartões aninhados;
  - o guia de passos numerados, em que o passo que é seu tem contorno claro, com o mascote ao lado;
  - os quadros com o rótulo da coluna **embaixo**;
  - os números de destaque no canto superior direito;
  - o vermelho só para "precisa de atenção";
  - as barras tracejadas;
  - os botões em pílula;
  - o "Ver como" logo abaixo das abas.
- **UI-UX-Pro-Max** (instalada em `.claude/skills/ui-ux-pro-max`):
  - estilo *Spatial UI* (vidro, profundidade, raio de 24px), com densidade 7 e movimento 3;
  - tipografia *Spatial Clear*: Inter;
  - regras de UX: desfazer em vez de confirmar nas ações reversíveis, ações em lote, gauge com o número escrito, contraste 4,5:1, foco visível, reduzir movimento.
  - A paleta sugerida pela skill não foi usada: a marca manda.
- **Azul NTec #1A6CF0** (do 💙), usado **só em ação**: botão primário, "sua AT", traço "próximo" na trilha e rótulo da métrica-guia. Branco é a ênfase neutra, como na referência. **Confirmar o hex oficial.**
- **Saiu da v1:**
  - Host Grotesk, Nunito Sans e o azul pastel #8AB8F2;
  - a sidebar larga com grupos;
  - os selos coloridos em todo lugar: agora quase tudo é selo neutro e a cor entra só onde há significado;
  - o tema claro: a referência é escura, e o claro volta só se alguém pedir.
- **Mascote oficial** (`app/assets/mascote.png`, fundo removido; `mascote-rosto.png` recortado para a barra de ícones). Aparece no topo da barra, no guia de cada Início, no login, em “Aguardando acesso”, na fila em dia e na celebração de AT. Renderizado com `image-rendering: pixelated`.
- **Fundo mais escuro** (#0E0E10), pedido na revisão da v2: os painéis de vidro ganham mais contraste.

## Revisão v2.2 (pedidos da conversa)
- **Paleta mais próxima do ValidTech**, com as cores amostradas da captura:
  - grafite quente (`#141211`, painéis `#2E2C28 → #25231F`, cartões `#3A3834`, passos do guia `#45433F`) e off-white `#DAD8D7`;
  - salmão `#E5676D` só para atenção;
  - selos neutros, com a cor apenas no ponto ou no ícone (canais, situação); some o fundo colorido dos selos;
  - o azul NTec fica só para ação, meta e "você".
- **Nova tela Evolução** (Painel › Evolução):
  - mostra como as métricas andam semana a semana, S01–S08;
  - tem visão da equipe (ATs vs. meta + 6 métricas) e por hunter (pequenos múltiplos).
  - Feita com o skill de dataviz: uma métrica por gráfico, um eixo só, semana parcial marcada, tooltip com volume, tabela.
- **Nem tudo é funil.** Para CN, LO e GC o guia do fluxo começa recolhido, e o Início deixa de ser quadro:
  - **CN:** agenda de ATs por dia + "Precisa de você" + tendência;
  - **LO:** "Semana em números" com sparklines + equipe em lista + checklist de S09;
  - **GC:** pedidos de acesso com liberação direta + papéis no ciclo + atividade + próximo ciclo.
  - O hunter mantém o guia aberto e o quadro Minha semana, porque o trabalho dele é um fluxo.

## Navegação e perfis
- **Seções na barra de ícones**, com sub-telas em abas segmentadas (como "Quadro | Fila"):
  - Início · Envios de hoje · Conversas · **Contatos e empresas** (Contatos · Empresas · Importar) · **ATs** (ATs · Conciliação);
  - **Painel** (Semana · Hunters · Competição · Testes A/B) · Modelos;
  - **Configuração** (Ciclos · Alocações · Cadência · Personas · Setores · Bloqueios) · Pessoas e papéis.
  - Reduz a navegação de ~20 itens para no máximo 9 ícones.
- **Cada papel tem o próprio Início** (perfis LO, GC, CN etc.):
  - **Hunter / Ingressante:**
    - guia com os passos 1–5 em destaque;
    - vagas de ATs da equipe (sem ranking);
    - quadro **Minha semana**: Atrasados · Hoje · Retomadas · Follow-ups · ATs da semana.
    - O ingressante tem um aviso de que a meta de empresas não vale para ele.
  - **CN:** agenda de ATs (ver v2.2).
  - **LO:** semana em números, equipe e Preparar S09 (ver v2.2).
  - **GC:** acessos e papéis (ver v2.2).
- **Ver como** lista um perfil por papel: Ana (Hunter), Júlia (Ingressante), Helena (CN), Gabriel (LO, também CN), Igor (GC), Rafaela (sem papel) e deslogado.

## Telas
1. **Envios de hoje: Fila | Quadro.**
   - A Fila é a tela de trabalho: abas por passo, cartões com a ação principal e uma linha de prévia da mensagem.
   - O Quadro mostra o dia inteiro, uma coluna por passo + Retomadas, com o botão "Enviado" direto no cartão.
   - Copiar a mensagem e completar dados ficam na Fila.
2. **Trilha da cadência como traços** (no lugar dos marcadores redondos): o mesmo idioma das barras da referência. Branco = feito, azul = próximo, vermelho = atrasado.
3. Seguem valendo as decisões da v1:
   - prévia de uma linha da mensagem;
   - "…" para as ações raras;
   - completar dados dentro do cartão;
   - Desfazer no toast;
   - "Feitos hoje" recolhido;
   - Conversas com lista + quadro opcional;
   - edição de contato só na ficha lateral;
   - Painel semanal nascendo das 12 perguntas, com taxa por toque no ciclo;
   - "Salvar como v4" nas mensagens;
   - Personas em modo Simples/Avançado;
   - semanas passadas com datas travadas.
4. **CTA do cabeçalho em pílula clara** (como "Criar card"); azul só nas ações dentro dos cartões e diálogos.
5. **Barra de lote e toasts em pílula clara**, para se destacarem do vidro escuro.

## Datas de exemplo
Seguem o calendário do brief: S08 = segunda 24/11 a sexta 28/11, e "hoje" = quinta 27/11. No calendário de 2026, 24/11 cai numa terça, então as datas reais vêm do backend.

## Fora do protótipo
- O `<input type=date>` nativo aparece no formato do navegador; no app real, use um date picker pt-BR (DD/MM).
- Os números do hunter são os da Ana mesmo vendo como a Júlia.
