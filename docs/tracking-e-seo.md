# Rastreamento, Afiliados e SEO

## 1. Sistema de Rastreamento (`calc.js`)

As funções `trackEvent(name, params)` e `initTracking()` implementam telemetria desacoplada de provedor por meio de delegação de eventos em `document`.

### Provedores Suportados

Ao disparar `trackEvent(name, params)`, o evento é registrado em `window.__rotaEvents` (buffer em memória para inspeção) e encaminhado automaticamente para qualquer provedor presente na página:

- **Google Analytics 4:** `window.gtag("event", name, params)`
- **Umami:** `window.umami.track(name, params)`
- **Plausible:** `window.plausible(name, { props: params })`
- **Google Tag Manager:** `window.dataLayer.push({ event: name, ...params })`

### Modo Debug

Adicionar `?debug=1` na URL faz com que `trackEvent` imprima logs no console via `console.debug("[RotaTrack]", name, params)`.

### Eventos Rastreados (`initTracking`)

| Evento | Gatilho no DOM | Parâmetros (`params`) |
| --- | --- | --- |
| `affiliate_click` | Clique em `[data-track-origin]` | `origin`, `label`, `url` |
| `promo_group_click` | Clique em `#promoWhatsApp` ou `#promoTelegram` | `channel` (`"whatsapp"` ou `"telegram"`) |
| `quick_pick_click` | Clique em `[data-quick]` | `pick` (ex.: `"best-match"`, `"coringa"`, `"budget-3k"`) |
| `compare_modal_open` | Clique em `#openCompare` | `count` (quantidade de chips selecionados) |
| `guide_click` | Clique em `.guide-link-card` | `href` |

## 2. Compliance de Links e Afiliados

- Todos os links de oferta externos (cards da vitrine, modal de comparação, Kit Essencial e guias) utilizam `target="_blank" rel="sponsored noopener"`.
- Cada link de oferta inclui `data-track-origin` (`"vitrine-card"`, `"compare-modal"`, `"kit-essencial"`, `"guia-comparativo"`, etc.) e `data-track-label` com o nome do item.
- O rodapé de `index.html` e das páginas em `guias/` informa explicitamente que links externos podem gerar comissão de afiliado sem custo extra ao usuário.

## 3. SEO e Meta Tags Sociais

- **Indexação:** `sitemap.xml` e `robots.txt` na raiz; tags `<link rel="canonical">` em `index.html` e em todos os arquivos de `guias/`.
- **Compartilhamento Social:** meta tags `og:type`, `og:locale` (`pt_BR`), `og:site_name`, `og:title`, `og:description`, `og:url`, `og:image` (`hero.webp`) e `twitter:card` (`summary_large_image`) presentes em `index.html` e nos 3 guias.
- **Guias Estáticos (`guias/`):** páginas dedicadas a termos de busca específicos que reutilizam `produtos.js` e `calc.js` para manter especificações e preços sincronizados com a vitrine principal.
