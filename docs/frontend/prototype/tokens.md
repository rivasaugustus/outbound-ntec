---
tipo: referencia
status: proposta do protótipo v2.2
tags: [outbound-ntec, frontend, design-tokens]
criado: 2026-11-30
---
# Tokens finais · Outbound NTec

Fonte única: o bloco `:root` de `app/app.css`. Paleta tirada do ValidTech (amostrada da captura): **grafite quente** (marrom-acinzentado, não cinza frio), off-white para ênfase, salmão para atenção. O **azul NTec** entra só em ação e na meta.

## Cores

### Superfícies (grafite quente)
| Token | Valor | Uso | ValidTech |
|---|---|---|---|
| `--bg` | `#141211` | fundo | `#141211` |
| `--panel` | degradê `#2E2C28 → #25231F` | painel elevado (guia, cartões de seção) | `#3C3A36 → #2C2A26` |
| `--panel-flat` | `#1A1816` | painel baixo (guia recolhido) | `#181614` |
| `--card` | `#3A3834` (hover `#44423D`) | cartão, item de agenda, tile | `#3D3B37` |
| passo do guia | `#45433F` (destaque `#3A3834` + contorno) | guia do fluxo | `#464541` |
| `--col` | `rgba(255,248,235,.035)` | coluna de quadro | `#302F2B` |
| `--chip` / `--chip-strong` | `#4A4844` / `#57554F` | selo neutro, botão secundário | `#6C6A66` |
| `--line` / `--line-strong` | `rgba(255,248,235,.08 / .17)` | divisórias, contornos | — |
| `--outline` | `#ECEAE6` | contorno de destaque | branco |
| `--light-pill` / `--on-light` | `#DAD8D7` / `#1A1816` | navegação ativa, CTA do cabeçalho, toast, barra de lote | `#DAD8D7` |
| campos | `#2A2825` (foco `#302E2A`) | input, select | — |

Toda superfície elevada tem um brilho de 1px no topo (`inset 0 1px 0 rgba(255,248,235,.06)`), como na referência.

### Texto
`--heading #F5F3F0` · `--fg #DAD7D2` · `--muted #A6A39D` · `--subtle #908D87` (cinzas quentes).

### Marca
| Token | Valor | Uso |
|---|---|---|
| `--ntec` | `#1A6CF0` | botão primário (texto branco, 4,7:1), "sua AT", ponto atual da sparkline |
| `--ntec-text` | `#6AAEFF` | azul como texto/traço: métrica-guia, link, "próximo" na trilha, **linha de meta** nos gráficos |

> Do 💙. Se o NTec tiver um hex oficial, troque `--ntec`/`--ntec-hover`.

### Semânticas (poucas, como no ValidTech)
| Token | Valor | Uso |
|---|---|---|
| `--danger` | `#E5676D` · texto `#F0898D` | **atenção**: filete à esquerda + degradê suave; "precisa de atenção", atrasados, Abaixo |
| `--warn` | `#E9B160` · texto `#EFC37E` | dados faltando, Perto, remarcada, retomada |
| `--ok` | `#7CCB95` | Na meta, Realizada (só no ponto/ícone) |
| `--li` · `--wa` · `--call` | `#6AAEFF` · `#45D0BE` · `#C39BFF` | **só no ícone** do selo de canal; o selo é neutro |

Regra: selos são neutros (`--chip`) e a cor aparece no ponto ou no ícone. Fundo colorido só em atenção (vermelho) e pendência (âmbar).

### Gráficos
| Papel | Valor |
|---|---|
| Marca de dado (coluna, linha, área a 6%) | `#E2E0DC` |
| Meta / referência | `#6AAEFF`, 1,5px, rótulo "meta" |
| Semana parcial | mesma marca a 45% + ponto vazado + `*` |
| Grade | `rgba(255,248,235,.08)`, 1px, sólida |
| Tooltip | pílula clara `#ECEAE6`, texto `#1A1816` |

Uma série por gráfico, então não há paleta categórica para validar.

## Tipografia
Inter (toda a UI) + JetBrains Mono (códigos de modelo e variáveis).

| Papel | Tamanho/altura | Peso |
|---|---|---|
| `h1` | 28/34, tracking −0,02em | 700 |
| `h2` | 17/24 | 650 |
| `h3` | 15/20 | 650 |
| corpo | 14/20 | 400 |
| denso | 13/18 | 400 |
| legenda/selo | 12/16 | 500–600 |
| número de destaque | 28/32 | 700 |
| valor de tile | 28/34 | 700 |

## Espaço, raio, sombra, movimento
- Base 4; página `22px 32px`, coluna de até 1240px.
- Raios: pílula (selos, botões) · 10 (campos) · 16 (cartões, tiles, itens) · 22 (colunas) · 26 (painéis) · 24 (diálogos).
- Sombras: painéis `0 10px 30px rgba(0,0,0,.25)`; flutuantes `0 24px 60px rgba(0,0,0,.55)`.
- Movimento: `cubic-bezier(.23,1,.32,1)`, saída do cartão em 160ms, sem animação em reduzir movimento.
