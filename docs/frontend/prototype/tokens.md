---
tipo: referencia
status: proposta do protótipo v2
tags: [outbound-ntec, frontend, design-tokens]
criado: 2026-11-30
---
# Tokens finais · Outbound NTec (v2)

Fonte única: o bloco `:root` de `app/app.css`. Direção: vidro grafite (painéis translúcidos sobre fundo escuro), branco para ênfase, **azul NTec só para ação**, vermelho só para atenção. Nomes pensados para virar `@theme` do Tailwind 4 + variáveis do shadcn.

## Cores

### Marca
| Token | Valor | Uso |
|---|---|---|
| `--ntec` | `#1A6CF0` | **Azul NTec.** Botão primário (texto branco, contraste 4,7:1), slot "sua AT", gauge |
| `--ntec-hover` | `#2F7DF7` | hover do primário |
| `--ntec-text` | `#6AAEFF` | azul como texto/traço sobre escuro (rótulo da métrica-guia, link, "próximo" na trilha) |
| `--ntec-soft` | `rgba(26,108,240,.2)` | fundo de selo azul, linha selecionada |

> O azul veio do 💙 enviado na conversa. Se o NTec tiver um hex oficial, troque só `--ntec` e `--ntec-hover`; `--ntec-text` precisa continuar claro o bastante para texto sobre o fundo escuro (≥ 4,5:1).

### Superfícies (camadas de vidro)
| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#0E0E10` (+ brilho radial suave no topo) | fundo (escurecido na revisão) |
| `--panel` | `rgba(255,255,255,.055)` + `blur(24px)` | painel (seção), raio 26 |
| `--panel-border` | `rgba(255,255,255,.07)` | borda do painel |
| `--card` | `rgba(255,255,255,.07)` | cartão dentro do painel, raio 16 |
| `--card-hover` | `rgba(255,255,255,.10)` | hover de cartão clicável |
| `--col` | `rgba(0,0,0,.16)` | coluna de quadro, raio 22 |
| `--well` | `rgba(0,0,0,.22)` | poço interno (prévia de mensagem, códigos) |
| `--chip` / `--chip-strong` | `rgba(255,255,255,.10/.16)` | selo neutro, botão secundário |
| `--line` / `--line-strong` | `rgba(255,255,255,.08/.16)` | divisórias, contornos |
| `--outline` | `#E6E6E8` | **contorno de destaque** (passo do guia que é seu, métrica-guia) |
| `--light-pill` / `--on-light` | `#EDEDED` / `#141414` | item ativo da navegação, CTA do cabeçalho, toast, barra de lote |

### Texto
`--heading #F5F5F7` · `--fg #DADADD` · `--muted #A1A1A6` · `--subtle #8E8E93`.

### Semânticas (cheia · soft · texto)
| Token | Cheia | Uso |
|---|---|---|
| `--li` | `#6AAEFF` | canal LinkedIn |
| `--wa` | `#34D3C1` (teal) | canal WhatsApp |
| `--call` | `#C39BFF` | canal Ligação (futuro) |
| `--ok` | `#5BD68A` | Na meta, Realizada, Positiva |
| `--warn` | `#F5B34D` · texto `#F7C56E` | dados faltando, Perto, Remarcada, retomada |
| `--danger` | `#F2666D` · texto `#FF8A8F` | **atenção**: atrasado, Abaixo, No-show, coluna "Precisa de atenção" |

Atenção = filete vermelho de 2px à esquerda + degradê vermelho bem suave no cartão (como "Precisa de atenção" na referência). Nunca só a cor: sempre há a palavra.

## Tipografia
Inter (UI inteira) e JetBrains Mono (códigos de modelo e variáveis). Recomendação da skill UI-UX-Pro-Max ("Spatial Clear"), a mais próxima da referência.

| Papel | Tamanho/altura | Peso |
|---|---|---|
| Título da tela (`h1`) | 28/34, tracking −0,02em | 700 |
| Título de painel (`h2`) | 17/24 | 650 |
| Título de cartão (`h3`) | 15/20 (cartão de quadro 14,5/19) | 650 |
| Corpo | 14/20 | 400 |
| Denso (tabela, metadados) | 13/18 | 400 |
| Legenda, selo | 12/16 | 500–600 |
| Número de destaque (canto superior direito) | 28/32 | 700 |
| KPI | 36/42 | 700 |

## Espaço, raio, sombra
- Base 4. Página: `22px 32px`, coluna de até 1240px; painel `18px`; cartão `12–16px`; gap entre seções 18px.
- Raios: selo/botão **pílula (999px)** · controle 10 · cartão 16 · coluna 22 · painel 26 · diálogo/drawer 24.
- Sombra só no que flutua (`0 24px 60px rgba(0,0,0,.5)`): diálogo, drawer, toast, celebração. Painéis usam vidro + borda de 1px.

## Movimento
Curva `cubic-bezier(.23,1,.32,1)`. Cartão da fila sai em 160ms (fade + 28px à direita). Diálogos 160–180ms. Confete só na celebração. `prefers-reduced-motion` desliga tudo.

## Ícones
Lucide, traço 1,75, 16px (18px na barra lateral, 12px em selos).
