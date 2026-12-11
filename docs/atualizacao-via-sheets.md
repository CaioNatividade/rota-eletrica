# Atualização do Catálogo via Google Sheets

Para manter preços, links de afiliado, imagens e descrições sem editar JavaScript manualmente, o catálogo usa a planilha Google Sheets como fonte de verdade combinada ao script `scripts/sync-catalogo.mjs` e à automação via GitHub Actions.

- **Planilha:** `Catálogo Rota Elétrica`
- **ID:** `1FAbSXen4J852UcX-But9yDAdb2L0F7g0347OERoFoGk`
- **Link direto:** https://docs.google.com/spreadsheets/d/1FAbSXen4J852UcX-But9yDAdb2L0F7g0347OERoFoGk/edit

---

## Estrutura da Planilha

### Aba `Veiculos` (patinetes e bikes)

As **6 primeiras colunas** concentram o que muda com mais frequência:

| Coluna | Obrigatória | Descrição |
| --- | :---: | --- |
| `id` | Sim | Identificador único em `kebab-case` (ex.: `foston-s09-pro`) |
| `ativo` | Sim | `TRUE` para exibir no site; `FALSE` para pausar sem apagar a linha |
| `name` | Sim | Nome de exibição do modelo |
| `type` | Sim | `"Patinete elétrico"` ou `"Bike elétrica"` |
| `price` | Sim | Preço numérico em BRL (ex.: `1899`) |
| `url` | Sim | Link de compra / afiliado (`https://...`) |

Colunas técnicas e opcionais:
- **Bateria e desempenho:** `range` (km, pode ficar vazio), `voltage` (V), `capacity` (Ah), `batteries` (qtd, padrão `1`), `motorW` (W), `speedKmh` (km/h), `weight` (kg), `loadKg` (carga máxima em kg).
- **Especificações e CONTRAN:** `wheels`, `brakes`, `suspension`, `weightload`, `mode` (`"pas"`, `"throttle"` ou `"both"`), `contran` (`"bike"`, `"autopropelido"` ou `"ciclomotor"`), `removable` (`TRUE`/`FALSE`).
- **Destaques e descrições:** `coringaTag` (se preenchido, ativa `coringa: true`), `description` (resumo editorial exibido dentro de *"Mais especificações e custo/km"*), `autonomy`, `motor`, `speed`.
- **Imagens e avaliações:** `fallbackImage`, `imageUrl`, `imageSource`, `imageCredit`, `rating`, `reviews`.

> **Preenchimento automático:** `energyWh`, `energy`, `autonomy`, `motor`, `speed`, `weightload` (a partir de `weight` + `loadKg`) e `fallbackImage` são gerados automaticamente quando deixados em branco na planilha.

### Aba `Acessorios` (Kit Essencial)

Colunas: `id`, `ativo`, `name`, `price`, `url`, `forType`, `forLabel`, `contranRequired`, `why`.

---

## Como trocar imagens (ordem de prioridade)

O site resolve a imagem de cada produto em `resolveProductImage()` (`calc.js`) nesta ordem:

1. **Imagem local em `images/<id>.webp`** *(recomendado)*: basta salvar a foto na pasta `images/` com o mesmo nome do `id` (ex.: `images/foston-s09-pro.webp`). O script `sync-catalogo.mjs` detecta o arquivo automaticamente (`.webp`, `.jpg`, `.jpeg` ou `.png`) e preenche `localImage` sem precisar editar URLs.
2. **URL externa (`imageUrl` na planilha):** usada quando não há imagem local. Se `imageSource` e `imageCredit` estiverem preenchidos, o crédito aparece abaixo da foto.
3. **Fallback genérico (`fallbackImage`):** `scooter.webp` ou `bike.webp`.

---

## Como sincronizar com o site

### Opção 1 — Automático via GitHub Actions (recomendado)
O workflow `.github/workflows/sync-catalogo.yml` roda **todo dia às 06h (horário de Brasília)** e também pode ser disparado manualmente em **Actions → Sincronizar Catálogo (Google Sheets) → Run workflow**.

Para habilitar a leitura da planilha pelo GitHub Actions, escolha **uma** das opções:
- **Mais simples (sem chaves):** no Google Sheets, clique em **Compartilhar → Qualquer pessoa com o link → Leitor**. O workflow lê as abas via CSV público automaticamente.
- **Com chave da Google Sheets API:** crie uma API Key no Google Cloud com a *Google Sheets API* ativa e adicione em **Settings → Secrets and variables → Actions** como `GOOGLE_SHEETS_API_KEY`.

Quando houver alteração real em `produtos.js`, o workflow faz commit e push automaticamente atualizando também o `?v=` nos 4 arquivos HTML (`index.html` e `guias/*.html`).

### Opção 2 — Manual / Local
```bash
# Pré-visualizar alterações e validar erros sem gravar arquivos
node scripts/sync-catalogo.mjs --dry-run

# Sincronizar via CSV público (se a planilha estiver em modo Leitor por link)
node scripts/sync-catalogo.mjs --source public-csv

# Sincronizar via Google Sheets API
GOOGLE_SHEETS_API_KEY="sua-chave" node scripts/sync-catalogo.mjs --source api

# Sincronizar a partir de arquivos JSON exportados das abas
node scripts/sync-catalogo.mjs --veiculos veiculos.json --acessorios acessorios.json
```
