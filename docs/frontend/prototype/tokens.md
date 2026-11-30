---
tipo: referencia
status: proposta do protótipo
tags: [outbound-ntec, frontend, design-tokens]
criado: 2026-11-30
---
# Tokens finais · Outbound NTec

Fonte única: `app/app.css` (bloco `:root` e `:root[data-theme=light]`). Nomes pensados para virar `@theme` do Tailwind 4 + variáveis do shadcn (ver a coluna "Tailwind/shadcn").

## Cores · tema escuro (padrão)

### Superfícies
| Token | Hex | Uso | Tailwind/shadcn |
|---|---|---|---|
| `--bg` | `#121212` | fundo da página | `background` |
| `--sidebar` | `#181818` | navegação lateral | `sidebar` |
| `--card` | `#1E1E1E` | painel (seção), cartão da fila, tabela, diálogo | `card`, `popover` |
| `--inset` | `#232323` | faixa interna, cabeçalho de tabela, coluna do quadro | `surface-inset` |
| `--raised` | `#262626` | cartão dentro de painel, toast (novo) | `surface-raised` |
| `--control` | `#2A2A2A` | botão secundário, input, contador | `input`/`secondary` |
| `--control-hover` | `#333333` | hover de controle | `secondary-hover` |
| `--border` | `#2C2C2C` | bordas de cartão e painel | `border` |
| `--border-strong` | `#3A3A3A` | borda de input, de botão secundário, tracejados | `input-border` |
| `--divider` | `#2A2A2A` | linhas de tabela, trilho de barra | `divider` |

### Texto
| Token | Hex | Uso |
|---|---|---|
| `--heading` | `#FFFFFF` | títulos, nomes, valores |
| `--fg` | `#DEDEDE` | corpo |
| `--muted` | `#A8A8A8` | secundário |
| `--subtle` | `#8F8F8F` | legenda, placeholder |

### Marca e semânticas
Cada semântica tem a cor cheia, a versão `-soft` (fundo de selo) e, quando precisa, `-text` (texto colorido sobre fundo escuro) e `-border`.

| Token | Cheia | Soft | Texto | Uso |
|---|---|---|---|---|
| `primary` | `#8AB8F2` (texto preto `#000`) | `rgba(138,184,242,.14)` | `#B5D3F7` | ação principal, item ativo, link, foco |
| `li` (LinkedIn) | `#8AB8F2` | `rgba(138,184,242,.14)` | — | selo e ponto de canal |
| `wa` (WhatsApp) | `#03DAC6` | `rgba(3,218,198,.13)` | — | selo, ponto, botão "Abrir WhatsApp" |
| `call` (Ligação) **novo** | `#C9A8F5` | `rgba(201,168,245,.14)` | — | canal futuro; variante B do A/B |
| `success` | `#A5D6A7` | `rgba(165,214,167,.14)` | `#B9E0BA` | Na meta, Realizada, Positiva, celebração |
| `warning` | `#FFB74D` | `rgba(255,183,77,.14)` | `#FFCC80` | pendências de dados, Perto, Remarcada, retomada |
| `danger` | `#CF6679` (texto preto) | `rgba(207,102,121,.16)` | `#E08A99` | Atrasado, Abaixo, No-show, Descartar |

`wa` e `success` continuam diferentes de propósito. Texto sobre cor cheia é sempre preto.

## Cores · tema claro (opcional)
Mesmos nomes, redefinidos em `:root[data-theme=light]`: fundo `#F4F4F3`, cartão `#FFFFFF`, primária `#2D6CC0` (texto branco), WhatsApp `#00796E`, sucesso `#2E7D32`, alerta `#C27400` (texto `#8A5300`), perigo `#B3384F` (texto `#A12E44`), Ligação `#6C42B8`. A primária e os canais escurecem para passar 4,5:1 sobre branco.

## Tipografia
| Papel | Fonte | Pesos |
|---|---|---|
| Títulos, KPIs (`--font-display`) | Host Grotesk | 500, 600, 700 |
| Corpo, controles (`--font-sans`) | Nunito Sans | 400, 600, 700, 800 |
| Códigos de modelo, variáveis (`--font-mono`) | JetBrains Mono | 500 |

| Classe | Tamanho/altura | Peso | Uso |
|---|---|---|---|
| `h1` | 30/36 | 700 display | título da tela (um por tela) |
| `h2` | 20/28 | 600 display | título de painel |
| `h3` | 16/22 | 600 display | nome no cartão, subtítulo |
| corpo | 15/22 | 400 | padrão |
| `.dense` | 13/18 | 400 | tabelas, filtros, metadados |
| `.caption` | 12/16 | 400–700 | legenda, selo. **Mínimo da UI** |
| KPI | 40/46 | 700 display | valor de KPI |
| KPI de faixa | 28/34 | 700 display | faixa de 5 números (ATs, Importar) |
| Herói do Início | 40/44 | 700 display | "9 de 12" |

Tracking dos títulos: `-0.01em`. Números em colunas usam `font-variant-numeric: tabular-nums` (`.num`).

## Espaçamento
Base 4: `4 · 6 · 8 · 10 · 12 · 14 · 16 · 20 · 24 · 28 · 32 · 40`.
- Página: `28px 40px`, coluna de trabalho `max-width: 1120px`, `gap: 24px` entre seções.
- Painel: `padding 20px`; cartão: `14px 16px`; célula de tabela: `9px 12px` (linha ~40px).

## Raios
| Token | Valor | Uso |
|---|---|---|
| `--r-badge` | 4px | selos, códigos |
| `--r-control` | 6px | inputs, selects |
| `--r-button` | 8px | botões, itens da navegação |
| `--r-card` | 10px | cartões, tabelas, banners |
| `--r-panel` | 16px | painéis (seções), diálogos 14px |
| pílula | 999px | controle segmentado, selo de situação, barra do protótipo |

## Sombras
Só em elementos flutuantes: `--shadow-pop` = `0 12px 32px rgba(0,0,0,.45)` (claro: `.14`) para diálogo, drawer, toast e celebração. Cartões e painéis não têm sombra; a separação vem da cor da superfície e da borda de 1px.

## Movimento
- Curva única: `--ease: cubic-bezier(.23,1,.32,1)`.
- Saída do cartão da fila: 160ms (opacidade + `translateX(24px)`), depois de ~380ms mostrando "Enviado".
- Diálogo/toast: 160–180ms (fade + escala .97). Drawer: 200ms slide.
- Skeleton: pulso de 1,4s. Confete só na celebração (AT marcada, fila em dia).
- `prefers-reduced-motion: reduce` desliga tudo.

## Ícones
Lucide, traço 1,75, 16px (13px em selos). O protótipo embute um subconjunto em `app/icons.js`; no app real, `lucide-react`.
