---
tipo: referencia
status: proposta do protótipo v2
tags: [outbound-ntec, frontend, componentes]
criado: 2026-11-30
---
# Componentes · Outbound NTec (v2)

Classes em `app/app.css`; helpers em `app/ui.js`. No app real, sobre shadcn/ui (Radix).

## Estrutura
| Componente | Variações | Notas |
|---|---|---|
| **Barra de ícones** (`.rail`) | recolhida (76px, ícones em círculo) · expandida (232px, com rótulos) | ativo = círculo claro; contador no canto (azul ou vermelho); tooltip no hover; botão de expandir ao lado do título |
| **Cabeçalho da tela** (`header`) | título + subtítulo · números no canto direito · abas segmentadas · linha "Ver como" + ciclo/semana + CTA | um CTA por tela, sempre a pílula clara |
| **Abas segmentadas** (`.seg`) | sub-telas da seção (Contatos · Empresas · Importar) · modos (Fila · Quadro, Lista · Quadro) | pílula escura, item ativo mais claro |
| **Números de destaque** (`stat`) | normal · `lead` (rótulo azul, métrica-guia) · `alert` (rótulo vermelho) | canto superior direito, como "2 esperando AS · 1 precisa de atenção" na referência |
| **Guia do fluxo** (`guide`) | 7 passos; o que é do papel ganha contorno claro; ícone + responsáveis no topo; contagem no rodapé; "Esconder o guia" | aparece no Início de todos os papéis, com o mascote |
| **Mascote** (`mascot`) | corpo inteiro (`assets/mascote.png`) · rosto (`assets/mascote-rosto.png`, barra de ícones) | pixel art oficial do NTec, sempre `image-rendering: pixelated` |

## Superfícies
| Componente | Variações |
|---|---|
| **Painel** (`.panel`) | padrão (vidro, raio 26) · com cabeçalho (`panel-head`: título, frase, números ou ação à direita) |
| **Quadro** (`.board` + `col`) | colunas com rótulo e contagem **embaixo**; coluna de atenção com contorno vermelho; rolagem horizontal quando não cabe |
| **Cartão de quadro** (`.kcard`) | normal · `attn` (filete vermelho) · com selo no topo · com nota · com botão de ação |
| **Cartão** (`.card`) | estático · clicável · `attn` |
| **Cartão da fila** (`.qcard`) | normal · atrasado · dados faltando (faixa âmbar + Completar dados) · editando inline · mensagem aberta · saindo · retomada |
| **Diálogo** · **Painel lateral** · **Toast** | diálogo 540/780px · drawer flutuante 540px com cantos de 24 · toast em pílula clara com Desfazer |
| **Banner** | aviso (âmbar) · info (azul) · perigo (vermelho) · neutro |
| **Estados** | vazio (tracejado) · celebração (mascote + confete) · carregando (skeleton) · erro (Tentar de novo) |

## Selos e marcadores
| Componente | Variações |
|---|---|
| **Selo** (`.badge`, pílula) | neutro (padrão, como "Urgente" na referência) · com ponto colorido (situação) · `b-li` `b-wa` `b-call` (canal) · `b-ok` `b-warn` `b-danger` · `b-primary` · `b-outline` · `b-dashed` (persona sugerida) |
| **Selo de canal** | LinkedIn · WhatsApp · Ligação, com ícone e nome do passo |
| **Situação** | Aguardando início · Em cadência · Em conversa · AT marcada · Concluído · Descartado · Marcada · Realizada · No-show · Remarcada · Cancelada |
| **Código de modelo** (`.code`) | mono, tooltip com a origem |
| **Trilha da cadência** (`track`) | um traço por passo ativo: enviado (branco) · próximo (azul) · atrasado (vermelho) · pulado (pontilhado) · pendente (apagado) · "R2" |
| **Barra tracejada** (`dashbar`) | N traços (empresas da meta, etapa no funil); cores branco · âmbar · vermelho · azul |
| **Sinal de meta** (`signal`) | Na meta (✓ verde) · Perto (− âmbar) · Abaixo (! vermelho), sempre ícone + palavra |
| **Vagas da meta** (`.slots`) | sua AT (azul) · da equipe (branco translúcido) · livre (tracejado) |
| **Avatar** | 26px · 38px · pilha (hunter + CN) |

## Dados
| Componente | Variações |
|---|---|
| **Tabela** (`.t` em `.table-wrap`) | cabeçalho fixo, ordenação, linha clicável, seleção + **barra de lote em pílula clara**, paginação de 50 |
| **Faixa de números** (`.kpi-strip`) | 4–5 números, célula de alerta |
| **KPI** (`.kpi`) | normal · `lead` (contorno claro) · `alert` |
| **Gauge de ATs** | semicírculo com uma fatia por AT da meta |
| **Barra horizontal** (`hbar`) | uma métrica por gráfico, valor + volume à direita |
| **Linha do tempo** | conexão, toques, resposta, retomada, follow-up, AT, Pipedrive, versões |
| **Prévia de mensagem** | texto cru com variáveis · renderizado com valores sublinhados · variável faltando em âmbar |

## Só do protótipo
- "Ver como" (no app real não existe; cada pessoa vê o próprio papel).
- Barra flutuante "Protótipo · Estado da tela".
- Links "ver estado" no login.
