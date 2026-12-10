# ↯ Rota Elétrica

Comparador técnico e vitrine de bicicletas elétricas, patinetes elétricos e autopropelidos, com foco em **física real aplicada** (Wh, autonomia estimada pelo peso/terreno e força em subidas em W/kg) e **enquadramento legal (Resolução CONTRAN nº 996/2023)**.

Site publicado via GitHub Pages: `https://caionatividade.github.io/rota-eletrica/`

---

## Estrutura do Projeto

- `index.html`: Página principal com Hero, Matchmaker de perfil, Vitrine filtrável, Kit Essencial, Guias de escolha, Radar de Ofertas (WhatsApp/Telegram) e Calculadora de Bateria.
- `style.css`: Estilos no padrão neobrutalista (`--paper`, `--ink`, `--lime`, `--purple`).
- `produtos.js`: Base de dados curada com 22 veículos (`products`) e 6 acessórios (`accessories`), incluindo marcação de modelos `coringa`.
- `calc.js`: Utilitários compartilhados (`escapeHtml`, `calcMetrics`, navegação do header) e rastreamento de eventos (`trackEvent` / `initTracking` compatível com GA4, Umami, Plausible e `dataLayer`).
- `app.js`: Algoritmo de recomendação (`computeMatchScores`), selo CONTRAN (`getContranBadge`), filtro rápido de modelos Coringa (`?coringa=1`), comparador lado a lado (`openCompareModal`), kit essencial (`renderKit`) e links de grupo em `CONFIG`.
- `guias/`: Páginas estáticas focadas em SEO:
  - `guias/melhores-bikes-eletricas-sem-cnh.html`
  - `guias/foston-s09-pro-vs-honeywhale-m2-pro.html`
  - `guias/patinete-ou-bike-eletrica-subidas.html`
- `sitemap.xml` e `robots.txt`: Indexação para o Google Search Console.
- `docs/`: Documentação técnica detalhada ([índice](docs/README.md)).

---

## Regras de Negócio & Monetização

1. **Programa de Afiliados (Mercado Livre + futuro Amazon):**
   - Categoria *Esportes e Fitness* (bikes/patinetes): comissão bruta de até 16% (direta) / 8% (indireta); *Acessórios para Veículos*: 12%.
   - **Cookie de 24h:** por isso o site direciona visitantes indecisos para o **Grupo de Alertas de Ofertas** (WhatsApp/Telegram).
   - **Compliance ML / CONAR:** não usar encurtadores que ocultem o destino Mercado Livre nos botões, sinalizar que links são de afiliado/publicidade e evitar publicidade comparativa atacando marcas em anúncios pagos.
2. **Legislação (CONTRAN 996/2023):**
   - `bike` / `autopropelido`: até 1.000 W nominais e corte em 32 km/h → **Sem CNH e sem placa**.
   - `ciclomotor`: acima desses limites → **Exige CNH/ACC e emplacamento**.

---

## Próximos Passos Planejados

1. **Curadoria de imagens:** substituir fallbacks genéricos e URLs externas por imagens `.webp` otimizadas no repositório.
2. **Ativar Grupo de Ofertas:** criar grupo de WhatsApp / canal do Telegram e preencher `CONFIG.whatsappGroupUrl` e `CONFIG.telegramChannelUrl` em `app.js`.
3. **Domínio próprio + Afiliados:** registrar `.com.br` (Registro.br), configurar Custom Domain no GitHub Pages, adicionar aviso de afiliado no rodapé e substituir os links pelos links oficiais de afiliado.
4. **SEO:** enviar `sitemap.xml` no Google Search Console e expandir os comparativos em `guias/`.
