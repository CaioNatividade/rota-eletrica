# Documentação Técnica — Rota Elétrica

Esta pasta reúne a documentação técnica do **Rota Elétrica**, uma aplicação web estática (HTML5, CSS3 e JavaScript vanilla, sem etapa de build ou dependências de runtime) hospedada via GitHub Pages.

## Índice

- [Arquitetura e Fluxo de Dados](arquitetura.md) — Organização de arquivos, ordem de scripts, tokens de design, estado via URL e configuração.
- [Motor de Física, Matchmaker e CONTRAN](motor-fisica-e-matchmaker.md) — Fórmulas exatas de `calcMetrics`, algoritmo de recomendação `computeMatchScores`, classificação CONTRAN 996/2023 e calculadora de bateria.
- [Catálogo e Schema de Dados](catalogo-e-dados.md) — Estrutura de `products` e `accessories` em `produtos.js`, regras de fallback de imagens e destaques `coringa`.
- [Atualização do Catálogo via Google Sheets](atualizacao-via-sheets.md) — Tutorial de manutenção de preços, links e novos produtos usando a planilha `Catálogo Rota Elétrica`.
- [Integração com a API do Mercado Livre e Telegram](integracao-mercadolivre-api.md) — Atualização automática de preços/descontos, monitoramento de estoque, pré-cadastro CLI e Radar de Ofertas.
- [Rastreamento, Afiliados e SEO](tracking-e-seo.md) — Sistema `trackEvent` / `initTracking`, compliance de links patrocinados, meta tags sociais e guias estáticos.

## Princípios Técnicos

1. **Zero build / zero dependências:** os arquivos são servidos diretamente pelo GitHub Pages, usando query string de versão (`?v=...`) nos `<link>` e `<script>` para controle de cache.
2. **Compartilhamento de lógica:** `calc.js` centraliza formatação, sanitização (`escapeHtml`), motor físico, pontuação, selo CONTRAN, navegação mobile e tracking, sendo reutilizado tanto por `index.html` quanto pelas páginas em `guias/`.
3. **Estado em URL:** filtros, ordenação, filtro `coringa` e seleção do comparador são sincronizados via `URLSearchParams` (`history.replaceState`), permitindo compartilhamento direto de buscas e comparações.
