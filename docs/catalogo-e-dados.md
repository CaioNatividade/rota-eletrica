# Catálogo e Schema de Dados (`produtos.js`)

O arquivo `produtos.js` define duas coleções globais: `products` (veículos) e `accessories` (itens do Kit Essencial).

## Schema de `products`

Cada objeto representa uma bicicleta elétrica, autopropelido ou patinete elétrico:

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | :---: | --- |
| `id` | `string` | Sim | Identificador único em kebab-case (usado em `?compare=` e nos guias) |
| `name` | `string` | Sim | Nome de exibição do modelo |
| `type` | `string` | Sim | `"Bike elétrica"` ou `"Patinete elétrico"` |
| `price` | `number` | Sim | Preço de referência em BRL |
| `range` | `number` | Sim | Autonomia declarada pelo fabricante (km) |
| `autonomy` | `string` | Sim | Faixa textual de autonomia (ex.: `"25–35 km"`) |
| `voltage` | `number` | Sim | Tensão nominal da bateria (V) |
| `capacity` | `number` | Sim | Capacidade da bateria (Ah) |
| `batteries` | `number` | Sim | Quantidade de módulos de bateria |
| `energyWh` | `number` | Sim | Energia nominal em Wh (`V * Ah`), usada por `calcMetrics` |
| `energy` | `string` | Sim | Texto formatado da energia (ex.: `"374 Wh"`) |
| `motorW` | `number` | Sim | Potência nominal do motor (W), usada no cálculo de `wPerKg` |
| `motor` | `string` | Sim | Descrição textual do motor |
| `speedKmh` | `number` | Sim | Velocidade máxima numérica (km/h) |
| `speed` | `string` | Sim | Velocidade textual exibida nos cards |
| `wheels` | `string` | Sim | Aro e tipo de pneu |
| `brakes` | `string` | Sim | Sistema de freios |
| `suspension` | `string` | Sim | Tipo de suspensão |
| `weight` | `number \| null` | Sim | Peso do veículo em kg (`null` quando não informado) |
| `weightload` | `string` | Sim | Texto `"peso / carga máxima"` |
| `mode` | `string` | Sim | `"pas"`, `"throttle"` ou `"both"` (define o consumo base em `calcMetrics`) |
| `contran` | `string` | Sim | `"bike"`, `"autopropelido"` ou `"ciclomotor"` |
| `removable` | `boolean \| null` | Sim | Se a bateria é removível |
| `fallbackImage` | `string` | Sim | Imagem local de fallback (`"scooter.webp"`, `"urban.webp"`, `"bike.webp"`) |
| `localImage` | `string` | Não | Caminho local detectado automaticamente em `images/<id>.webp` (prioridade sobre `imageUrl`) |
| `url` | `string` | Sim | Link da oferta/busca no Mercado Livre |
| `description` | `string` | Não | Resumo editorial curto exibido dentro de `<details class="product-details">` |
| `imageUrl` | `string` | Não | URL externa da foto do modelo |
| `imageSource` | `string` | Não | URL da página de origem da imagem |
| `imageCredit` | `string` | Não | Crédito do fabricante/loja |
| `coringa` | `boolean` | Não | Quando `true`, inclui o modelo no atalho rápido **Coringas** (`?coringa=1`) |
| `coringaTag` | `string` | Não | Rótulo exibido na `.coringa-tag` do card (ex.: `"Coringa até R$ 2 mil"`) |
| `rating` | `number` | Não | Nota média (ex.: `4.8`), exibida em `.rating-pill` quando presente |
| `reviews` | `string` | Não | Quantidade de avaliações (ex.: `"1.200+"`) exibida ao lado da nota |
| `mlId` | `string` | Não | ID do anúncio (`MLB...`) ou catálogo (`p:MLB...`) no Mercado Livre para sync via API |
| `originalPrice` | `number` | Não | Preço original antes do desconto (exibe preço riscado e selo `-XX%`) |
| `available` | `boolean` | Não | Quando `false`, exibe selo `"Indisponível no momento"` e move o card para o final |
| `priceUpdatedAt` | `string` | Não | Data ISO (`YYYY-MM-DD`) da última verificação de preço via API |

## Schema de `accessories` (Kit Essencial)

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `id` | `string` | Identificador único |
| `name` | `string` | Nome do acessório |
| `forType` | `string` | Escopo de aplicação (ex.: `"all"`) |
| `forLabel` | `string` | Texto da badge no card (ex.: `"Obrigatório CONTRAN 996"`) |
| `contranRequired` | `boolean` | Indica se é exigido pela Resolução CONTRAN 996/2023 |
| `price` | `number` | Preço médio de referência em BRL |
| `why` | `string` | Justificativa técnica/prática exibida no card |
| `url` | `string` | Link de oferta/busca no Mercado Livre |
