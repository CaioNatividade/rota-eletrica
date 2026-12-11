# Integração com a API do Mercado Livre & Radar de Ofertas (Telegram)

O script `scripts/sync-catalogo.mjs` pode consultar automaticamente a API oficial do Mercado Livre (`api.mercadolibre.com`) 2x por dia via GitHub Actions para:

- Atualizar **preços reais** e exibir **preço riscado + selo `-XX%`** quando houver desconto (`original_price > price`);
- Marcar automaticamente produtos pausados/sem estoque com o selo **"Indisponível no momento"** (movendo-os para o final da vitrine sem quebrar SEO);
- Preencher **fotos em alta resolução** (quando não há imagem local em `images/<id>.webp` nem `imageUrl` manual na planilha);
- Preencher **avaliações (`rating` / `reviews`)** em modo *best-effort*;
- Detectar quedas de preço (`>= 8%` ou novo menor preço histórico) comparando com `data/price-history.json` e disparar alertas prontos no **Telegram** usando o seu **link de afiliado**.

> **Fallback seguro:** enquanto as Secrets do Mercado Livre não estiverem configuradas no GitHub, o workflow continua sincronizando normalmente apenas pela planilha Google Sheets, sem erros.

---

## 1. Como funciona a coluna `mlId` na planilha

Na aba `Veiculos` (coluna `AG`) e `Acessorios` (coluna `J`), o campo `mlId` guarda o identificador do anúncio/catálogo **separado** do seu link de afiliado (`url`). Assim, mesmo usando links curtos (`mercadolivre.com/sec/...` ou `meli.la/...`) na coluna `url`, a API continua monitorando o preço e o estoque.

Formatos aceitos em `mlId`:
- **Produto de catálogo (`/p/MLB...`):** `p:MLB23525587`
- **Anúncio individual (`item_id=MLB...` ou `/MLB-...`):** `MLB5274960535` (ou `item:MLB5274960535`)
- **Produtos de outras lojas (Amazon, Shopee, etc.):** deixe `mlId` em branco.

---

## 2. Criar o App no Mercado Livre Developers

1. Acesse [developers.mercadolivre.com.br](https://developers.mercadolivre.com.br/) e faça login com sua conta do Mercado Livre.
2. Vá em **Minhas Aplicações → Criar nova aplicação**.
3. Preencha:
   - **Nome:** `Rota Eletrica Sync` (ou similar)
   - **Nome curto:** `rotaeletricasync`
   - **Redirect URI:** `https://caionatividade.github.io/rota-eletrica/`
   - **Escopos:** marque **Leitura** (`read`) e **Offline Access** (`offline_access`).
4. Após criar, copie o **App ID** (`ML_CLIENT_ID`) e a **Secret Key** (`ML_CLIENT_SECRET`).

---

## 3. Configurar as Secrets no GitHub

No repositório no GitHub, acesse **Settings → Secrets and variables → Actions → New repository secret**:

### Modo simples (`client_credentials` — recomendado para começar)
Adicione apenas estas 2 secrets:
- `ML_CLIENT_ID`: seu App ID
- `ML_CLIENT_SECRET`: sua Secret Key

### Modo completo com `refresh_token` (caso algum endpoint `/items/{id}` exija token de usuário)
Se o log do Actions mostrar `403` em algum item com `client_credentials`, gere o primeiro `refresh_token`:
1. Abra no navegador (substituindo `SEU_APP_ID`):
   ```text
   https://auth.mercadolivre.com.br/authorization?response_type=code&client_id=SEU_APP_ID&redirect_uri=https://caionatividade.github.io/rota-eletrica/
   ```
2. Autorize e copie o parâmetro `code=TG-...` da URL de retorno.
3. Troque o `code` pelos tokens via `POST https://api.mercadolibre.com/oauth/token` (`grant_type=authorization_code`) e salve o `refresh_token` retornado na secret `ML_REFRESH_TOKEN`.
4. **Importante (rotação automática):** o `refresh_token` do Mercado Livre é de uso único. Crie um Fine-grained PAT no GitHub com permissão **Secrets: Read and write** neste repositório e salve como secret `GH_SECRETS_TOKEN` — o workflow atualizará `ML_REFRESH_TOKEN` automaticamente a cada execução.

---

## 4. Ativar o Radar de Ofertas no Telegram (opcional)

1. No Telegram, fale com o **@BotFather**, rode `/newbot` e copie o token gerado.
2. Adicione o bot como administrador do seu canal/grupo de ofertas.
3. Descubra o `chat_id` (para canais públicos, basta `@nome_do_canal`; para grupos privados, use `@userinfobot` ou `getUpdates`).
4. Adicione nas **Secrets** do GitHub:
   - `TELEGRAM_BOT_TOKEN`: token do BotFather
   - `TELEGRAM_CHAT_ID`: `@seu_canal` ou ID numérico (ex.: `-1001234567890`)
5. *(Opcional)* Para mudar o percentual mínimo de queda (padrão `8%`), crie a variável `ALERT_DROP_PCT` em **Settings → Secrets and variables → Actions → Variables**.

---

## 5. Pré-cadastro rápido de novos produtos (CLI)

Quando quiser adicionar um modelo novo do Mercado Livre na planilha sem copiar tudo na mão:

```bash
# Com credenciais ML no ambiente:
node scripts/ml-import.mjs MLB5274960535
# Ou colando a URL completa do anúncio:
node scripts/ml-import.mjs "https://www.mercadolivre.com.br/.../p/MLB23525587"
```

O script consulta a API, extrai título, preço, foto, atributos técnicos e imprime uma linha TSV pronta para colar direto na aba `Veiculos`.
