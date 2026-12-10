# Arquitetura e Fluxo de Dados

## Mapa de Arquivos

```text
rota-eletrica/
├── index.html                  # Página principal (Matchmaker, Vitrine, Kit, Guias, Radar, Calculadora)
├── style.css                   # Design system neobrutalista e estilos responsivos
├── produtos.js                 # Dados estáticos: arrays `products` e `accessories`
├── calc.js                     # Núcleo compartilhado (física, match, CONTRAN, nav e tracking)
├── app.js                      # Controlador da página principal (DOM, filtros, comparador, calculadora)
├── guias/                      # Páginas estáticas de SEO que consomem produtos.js + calc.js
│   ├── foston-s09-pro-vs-honeywhale-m2-pro.html
│   ├── melhores-bikes-eletricas-sem-cnh.html
│   └── patinete-ou-bike-eletrica-subidas.html
├── sitemap.xml                 # Mapa de URLs para mecanismos de busca
├── robots.txt                  # Diretivas de rastreamento
└── docs/                       # Documentação técnica
```

## Ordem de Carregamento dos Scripts

Os scripts são carregados no final do `<body>` sem módulos ES (`type="module"`), compartilhando escopo global na seguinte ordem obrigatória:

1. `produtos.js` — define `products` e `accessories`.
2. `calc.js` — define formatadores (`money`, `moneyCent`, `numberFmt`), `escapeHtml`, `calcMetrics`, `computeMatchScores`, `getContranBadge`, `initHeaderNav`, `trackEvent` e `initTracking`, executando `initHeaderNav()` e `initTracking()` ao carregar.
3. `app.js` (apenas em `index.html`) — consome os dados e funções globais para renderizar vitrine, filtros, comparador, calculadora e kit essencial.

As páginas em `guias/` carregam apenas `../produtos.js` e `../calc.js`, além de um `<script>` inline específico para montar suas tabelas comparativas ou listas filtradas.

## Cache-Busting

Como o projeto é estático e servido via CDN do GitHub Pages, alterações em CSS ou JS utilizam sufixo de versão na URL dos assets (ex.: `style.css?v=20261210d`, `calc.js?v=20261210d`) em `index.html` e nos arquivos de `guias/`.

## Configuração (`CONFIG` em `app.js`)

No topo de `app.js`, o objeto `CONFIG` armazena URLs externas de comunidade:

- `whatsappGroupUrl`: link do grupo de ofertas no WhatsApp.
- `telegramChannelUrl`: link do canal de ofertas no Telegram.

Quando vazios (`""`), `setupPromoLinks()` intercepta o clique nos botões `#promoWhatsApp` e `#promoTelegram` e exibe uma mensagem de preparação em `#promoStatus`.

## Sincronização de Estado na URL (`syncURL`)

`app.js` lê e atualiza os parâmetros de query string via `URLSearchParams`:

| Parâmetro | Padrão (`defaults`) | Descrição |
| --- | --- | --- |
| `type` | `"Todos"` | `"Todos"`, `"Bike elétrica"` ou `"Patinete elétrico"` |
| `budget` | `"99999"` | Teto de preço em reais |
| `distance` | `"0"` | Autonomia real mínima desejada (km) |
| `weight` | `"0"` | Peso máximo do veículo (kg) |
| `removable` | `"all"` | Filtro de bateria removível |
| `contranFilter` | `"all"` | Filtro CONTRAN (`"all"` ou sem ciclomotores) |
| `sortBy` | `"match"` | Ordenação ativa (`#sortBy` e `#sortByMobile`) |
| `coringa` | `false` | `"1"` quando o filtro rápido de modelos Coringa está ativo |
| `compare` | `[]` | Até 3 IDs separados por vírgula (validados contra `products`) |

Valores iguais ao padrão são removidos da URL via `history.replaceState` para manter os links limpos.

## Design System (`style.css`)

Tokens principais declarados em `:root`:

- `--paper: #f5f3e9` (fundo principal)
- `--ink: #171714` (texto e bordas)
- `--lime: #d3fa45` (destaque primário)
- `--purple: #c5b5f7` (destaque secundário, ex.: `.coringa-tag`)
- `--line: 2px solid var(--ink)` (bordas no estilo neobrutalista)
- Tipografia: `Archivo Black` (títulos) e `Space Grotesk` (corpo).
