# Motor de Física, Matchmaker e CONTRAN

Toda a lógica de cálculo físico, pontuação de aderência ao perfil e enquadramento legal reside em `calc.js`.

## 1. Motor Físico (`calcMetrics(product, profile)`)

Calcula métricas estimadas para cada veículo com base no perfil do condutor.

### Entradas de `profile` (e valores padrão)

- `riderWeight`: peso do condutor em kg (padrão `75`; limitado na UI de `app.js` entre `30` e `180` kg).
- `terrain`: `"flat"`, `"mixed"` (padrão) ou `"hills"`.
- `kwhPrice`: tarifa de energia em R$/kWh (padrão `0.85`, mínimo `0.1`).

### Fórmulas

1. **Peso total do conjunto:**
   $$\text{totalWeight} = \text{riderWeight} + (\text{product.weight} \lor 35)$$
   *(Quando `product.weight` é `null`, assume-se `35` kg como referência.)*

2. **Consumo base por modo de condução (`baseWhKm`):**
   - `mode === "pas"` (pedal assistido): `9.5 Wh/km`
   - `mode === "throttle"` (acelerador puro): `15.5 Wh/km`
   - `mode === "both"` ou outro: `14.0 Wh/km`

3. **Fatores de correção:**
   - `terrainFactor`: `0.85` (`"flat"`), `1.0` (`"mixed"`), `1.32` (`"hills"`).
   - `weightFactor`: `0.65 + 0.35 * (totalWeight / 105)`.
   - `whPerKm = baseWhKm * terrainFactor * weightFactor`.

4. **Autonomia real estimada (`realRange`):**
   - Considera 85% de energia útil da bateria (`usableWh = product.energyWh * 0.85`) para preservar ciclos e margem de segurança:
     $$\text{realRange} = \max\left(5, \operatorname{round}\left(\frac{\text{usableWh}}{\text{whPerKm}}\right)\right)$$

5. **Força em subidas (`wPerKg` e `hillLabel`):**
   - `wPerKg = product.motorW / totalWeight`
   - Classificação:
     - `wPerKg >= 8.5` → `"Forte em ladeiras"`
     - `wPerKg >= 5.0` → `"Subidas médias"`
     - `< 5.0` → `"Melhor no plano"`

6. **Custo de recarga e eficiência financeira:**
   - Considera 15% de perda no carregador (`1.15`):
     - `chargeCost = (product.energyWh / 1000) * 1.15 * kwhPrice`
     - `costPerKm = chargeCost / realRange`
     - `whPerReal = product.energyWh / product.price`

## 2. Algoritmo de Recomendação (`computeMatchScores`)

Recebe a lista de itens já processados por `calcMetrics` e calcula um `matchScore` percentual relativo ao conjunto avaliado.

### Presets de Foco (`FOCUS_PRESETS` em `app.js`)

| Preset | `prioAutonomy` | `prioPower` | `prioWeight` | `prioPrice` |
| --- | :---: | :---: | :---: | :---: |
| `balanced` | 4 | 3 | 3 | 4 |
| `autonomy` | 5 | 2 | 2 | 2 |
| `power` | 2 | 5 | 2 | 2 |

### Normalização e Escala

1. Cada dimensão é normalizada via min-max no universo dos produtos:
   - `sAuto`: `realRange` (maior é melhor).
   - `sPower`: `wPerKg` (maior é melhor).
   - `sWeight`: `product.weight` invertido (menor é melhor; quando `weight === null`, recebe valor neutro `0.45`).
   - `sPrice`: `product.price` invertido (menor é melhor).
   - Se `max === min`, a função `norm` retorna `0.5`.
2. Calcula-se `rawScore` como média ponderada pelos pesos do preset dividido por `totalPrio`.
3. O `rawScore` é reescalado para a faixa visual entre **58** e **97** (`Math.round(58 + ((rawScore - minRaw) / (maxRaw - minRaw)) * 39)`), ou `85` caso todos tenham a mesma pontuação.

## 3. Enquadramento Legal (`getContranBadge`)

Baseado na **Resolução CONTRAN nº 996/2023**:

- `"bike"` e `"autopropelido"`: até 1.000 W nominais e corte em 32 km/h → badge `badge-ok` (**Sem CNH/Placa**).
- `"ciclomotor"`: acima desses limites → badge `badge-warn` (**Exige CNH/ACC e Placa**).

## 4. Calculadora de Bateria (`renderBattery` em `app.js`)

Permite simular qualquer bateria fora do catálogo a partir de três inputs (`#voltage`, `#capacity`, `#consumption`) e da tarifa `#kwhPrice`:

- `energy = voltage * capacity` (Wh nominais)
- `estRange = (energy * 0.85) / consumption`
- `chargeCost = (energy / 1000) * 1.15 * kwhPrice`
- Barra visual `#charge` proporcional a `2160 Wh` (`Math.min(100, (energy / 2160) * 100)`).
