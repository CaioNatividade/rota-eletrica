const CONFIG = {
  // Cole aqui os links do seu grupo de WhatsApp e canal do Telegram quando criar
  whatsappGroupUrl: "",
  telegramChannelUrl: "",
};

const byId = (id) => document.getElementById(id);
const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});
const moneyCent = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const numberFmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

const defaults = {
  type: "Todos",
  budget: "99999",
  distance: "0",
  weight: "0",
  removable: "all",
  contranFilter: "all",
  sortBy: "match",
};

const params = new URLSearchParams(location.search);
let type = ["Todos", "Bike elétrica", "Patinete elétrico"].includes(
  params.get("type"),
)
  ? params.get("type")
  : defaults.type;

for (const id of [
  "budget",
  "distance",
  "weight",
  "removable",
  "contranFilter",
  "sortBy",
]) {
  const value = params.get(id);
  const el = byId(id);
  if (el && [...el.options].some((option) => option.value === value)) {
    el.value = value;
  }
}

let compareIds = [];

function getProfile() {
  return {
    riderWeight: Number(byId("riderWeight").value) || 75,
    terrain: byId("terrain").value || "mixed",
    kwhPrice: Math.max(0.1, Number(byId("kwhPrice").value) || 0.85),
    prioAutonomy: Number(byId("prioAutonomy").value) || 4,
    prioPower: Number(byId("prioPower").value) || 3,
    prioWeight: Number(byId("prioWeight").value) || 3,
    prioPrice: Number(byId("prioPrice").value) || 4,
  };
}

function calcMetrics(product, profile) {
  const vehicleWeight = product.weight || 35;
  const totalWeight = profile.riderWeight + vehicleWeight;

  let baseWhKm = 14.0;
  if (product.mode === "pas") baseWhKm = 9.5;
  else if (product.mode === "throttle") baseWhKm = 15.5;

  const terrainFactor =
    profile.terrain === "flat"
      ? 0.85
      : profile.terrain === "hills"
        ? 1.32
        : 1.0;
  const weightFactor = 0.65 + 0.35 * (totalWeight / 105);
  const whPerKm = baseWhKm * terrainFactor * weightFactor;

  const usableWh = product.energyWh * 0.85;
  const realRange = Math.max(5, Math.round(usableWh / whPerKm));

  const wPerKg = product.motorW / totalWeight;
  let hillLabel = "Melhor no plano";
  if (wPerKg >= 8.5) hillLabel = "Forte em ladeiras";
  else if (wPerKg >= 5.0) hillLabel = "Subidas médias";

  const chargeCost = (product.energyWh / 1000) * 1.15 * profile.kwhPrice;
  const costPerKm = chargeCost / realRange;

  return {
    realRange,
    wPerKg,
    hillLabel,
    chargeCost,
    costPerKm,
    whPerReal: product.energyWh / product.price,
  };
}

function computeMatchScores(itemsWithMetrics, profile) {
  const ranges = itemsWithMetrics.map((x) => x.metrics.realRange);
  const powers = itemsWithMetrics.map((x) => x.metrics.wPerKg);
  const prices = itemsWithMetrics.map((x) => x.product.price);
  const weights = itemsWithMetrics
    .filter((x) => x.product.weight !== null)
    .map((x) => x.product.weight);

  const minMax = (arr) => ({ min: Math.min(...arr), max: Math.max(...arr) });
  const rMM = minMax(ranges);
  const pMM = minMax(powers);
  const prMM = minMax(prices);
  const wMM = weights.length ? minMax(weights) : { min: 13, max: 51 };

  const norm = (val, mm, invert = false) => {
    if (mm.max === mm.min) return 0.5;
    const ratio = (val - mm.min) / (mm.max - mm.min);
    return invert ? 1 - ratio : ratio;
  };

  const totalPrio =
    profile.prioAutonomy +
    profile.prioPower +
    profile.prioWeight +
    profile.prioPrice;

  return itemsWithMetrics.map((entry) => {
    const { product, metrics } = entry;
    const sAuto = norm(metrics.realRange, rMM, false);
    const sPower = norm(metrics.wPerKg, pMM, false);
    const sWeight =
      product.weight !== null ? norm(product.weight, wMM, true) : 0.45;
    const sPrice = norm(product.price, prMM, true);

    const score01 =
      (sAuto * profile.prioAutonomy +
        sPower * profile.prioPower +
        sWeight * profile.prioWeight +
        sPrice * profile.prioPrice) /
      totalPrio;

    return {
      ...entry,
      matchScore: Math.round(score01 * 100),
    };
  });
}

function getContranBadge(contran) {
  if (contran === "bike") {
    return {
      text: "CONTRAN 996: Bike Elétrica (Sem CNH/Placa)",
      cls: "badge-ok",
      isFree: true,
    };
  }
  if (contran === "autopropelido") {
    return {
      text: "CONTRAN 996: Autopropelido (Sem CNH/Placa)",
      cls: "badge-ok",
      isFree: true,
    };
  }
  return {
    text: "Ciclomotor: Exige CNH/ACC e Placa",
    cls: "badge-warn",
    isFree: false,
  };
}

function updateButtons() {
  byId("types")
    .querySelectorAll("button")
    .forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.type === type));
    });
}

function syncURL() {
  const url = new URL(location.href);
  for (const id of [
    "type",
    "budget",
    "distance",
    "weight",
    "removable",
    "contranFilter",
    "sortBy",
  ]) {
    const value = id === "type" ? type : byId(id).value;
    if (value === defaults[id]) url.searchParams.delete(id);
    else url.searchParams.set(id, value);
  }
  history.replaceState(null, "", url);
}

function updateProfileLabels() {
  byId("riderWeightText").textContent = byId("riderWeight").value + " kg";
  byId("prioAutonomyText").textContent = byId("prioAutonomy").value;
  byId("prioPowerText").textContent = byId("prioPower").value;
  byId("prioWeightText").textContent = byId("prioWeight").value;
  byId("prioPriceText").textContent = byId("prioPrice").value;
}

function escapeHtml(str) {
  return String(str).replace(
    /[&<>"']/g,
    (s) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        s
      ],
  );
}

function renderCatalog() {
  const profile = getProfile();
  const budget = Number(byId("budget").value);
  const distance = Number(byId("distance").value);
  const weight = Number(byId("weight").value);
  const removable = byId("removable").value;
  const contranFilter = byId("contranFilter").value;
  const sortBy = byId("sortBy").value;

  const enrichedAll = computeMatchScores(
    products.map((product) => ({
      product,
      metrics: calcMetrics(product, profile),
    })),
    profile,
  );

  const items = enrichedAll.filter(({ product, metrics }) => {
    const contranOk =
      contranFilter === "all" || product.contran !== "ciclomotor";
    return (
      (type === "Todos" || product.type === type) &&
      product.price <= budget &&
      (!distance || metrics.realRange >= distance) &&
      (!weight || (product.weight !== null && product.weight <= weight)) &&
      (removable !== "yes" || product.removable === true) &&
      contranOk
    );
  });

  items.sort((a, b) => {
    if (sortBy === "price-asc") return a.product.price - b.product.price;
    if (sortBy === "range-desc")
      return b.metrics.realRange - a.metrics.realRange;
    if (sortBy === "power-desc") return b.metrics.wPerKg - a.metrics.wPerKg;
    return b.matchScore - a.matchScore;
  });

  byId("count").textContent =
    (items.length === 1
      ? "1 opção encontrada"
      : `${items.length} opções encontradas`) +
    ` · calculado para ${profile.riderWeight} kg`;

  byId("catalog").innerHTML =
    items
      .map(({ product, metrics, matchScore }) => {
        const contran = getContranBadge(product.contran);
        const isCompared = compareIds.includes(product.id);
        const imgSrc = product.imageUrl || product.fallbackImage || "bike.webp";
        const isExternal = Boolean(product.imageUrl);

        const photoHtml = `
      <div class="product-photo ${isExternal ? "contain" : ""}">
        <span class="match-pill">Match ${matchScore}%</span>
        <img src="${escapeHtml(imgSrc)}" alt="Foto ilustrativa de ${escapeHtml(product.name)}" loading="lazy" referrerpolicy="no-referrer"
          onerror="this.onerror=null;this.src='${escapeHtml(product.fallbackImage || "bike.webp")}';this.parentElement.classList.remove('contain');">
      </div>
      ${
        product.imageUrl && product.imageSource
          ? `<a class="image-credit" href="${escapeHtml(product.imageSource)}" target="_blank" rel="noopener">Imagem: ${escapeHtml(product.imageCredit || "Fabricante")} ↗</a>`
          : ""
      }`;

        return `
      <article class="product">
        ${photoHtml}
        <div class="product-body">
          <p class="eyebrow">${escapeHtml(product.type)} · ${product.energyWh} Wh</p>
          <h3>${escapeHtml(product.name)}</h3>
          <div class="badges-row">
            <span class="badge ${contran.cls}">${contran.text}</span>
          </div>

          <div class="calc-strip" title="Cálculos baseados no seu perfil de peso e terreno">
            <div>
              <strong>~${metrics.realRange} km</strong>
              <span>Autonomia real</span>
            </div>
            <div>
              <strong>${numberFmt.format(metrics.wPerKg)} W/kg</strong>
              <span>${metrics.hillLabel}</span>
            </div>
            <div>
              <strong>${moneyCent.format(metrics.chargeCost)}</strong>
              <span>Por recarga</span>
            </div>
          </div>

          <p class="specs">
            <span>Autonomia fábrica: <strong>${escapeHtml(product.autonomy)}</strong></span>
            <span>Motor: ${escapeHtml(product.motor)} · Máx: ${escapeHtml(product.speed)}</span>
            <span>Bateria: ${product.voltage} V / ${product.capacity.toLocaleString("pt-BR")} Ah (${escapeHtml(product.energy)})</span>
            <span>Peso / carga: ${escapeHtml(product.weightload)}</span>
          </p>

          <details class="product-details">
            <summary>Mais especificações e custo/km</summary>
            <p>
              Rodas: ${escapeHtml(product.wheels)}<br>
              Freios: ${escapeHtml(product.brakes)}<br>
              Suspensão: ${escapeHtml(product.suspension)}<br>
              Custo estimado por km: <strong>${moneyCent.format(metrics.costPerKm)}/km</strong>
            </p>
          </details>

          <p class="price">${money.format(product.price)} <small>referência</small></p>
          <p class="price-note">Confira preço atualizado e estoque no anúncio.</p>

          <div class="card-actions">
            <a class="button" href="${escapeHtml(product.url)}" target="_blank" rel="noopener">Ver no Mercado Livre <span>↗</span></a>
            <button type="button" class="compare-btn" data-compare="${escapeHtml(product.id)}" aria-pressed="${isCompared}">
              ${isCompared ? "✓ Comparar" : "+ Comparar"}
            </button>
          </div>
        </div>
      </article>
    `;
      })
      .join("") ||
    `
    <div class="empty">
      <p>Nenhuma opção atende a todos os filtros atuais. Tente aumentar o orçamento ou mudar o filtro de peso/CONTRAN.</p>
      <button id="empty-clear" type="button">Limpar filtros</button>
    </div>`;

  const emptyClear = byId("empty-clear");
  if (emptyClear) emptyClear.addEventListener("click", clearFilters);
  updateButtons();
}

function renderCompareBar() {
  const bar = byId("compareBar");
  const chips = byId("compareChips");
  if (!compareIds.length) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  chips.innerHTML = compareIds
    .map((id) => {
      const p = products.find((item) => item.id === id);
      if (!p) return "";
      return `<span class="compare-chip">${escapeHtml(p.name)} <button type="button" data-remove-compare="${escapeHtml(id)}" aria-label="Remover ${escapeHtml(p.name)}">✕</button></span>`;
    })
    .join("");
  byId("openCompare").textContent = `Comparar (${compareIds.length}/3)`;
  byId("openCompare").disabled = compareIds.length < 2;
}

function openCompareModal() {
  if (compareIds.length < 2) return;
  const profile = getProfile();
  const selected = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean)
    .map((product) => ({ product, metrics: calcMetrics(product, profile) }));

  const minPrice = Math.min(...selected.map((s) => s.product.price));
  const maxEnergy = Math.max(...selected.map((s) => s.product.energyWh));
  const maxRange = Math.max(...selected.map((s) => s.metrics.realRange));
  const maxPower = Math.max(...selected.map((s) => s.metrics.wPerKg));
  const validWeights = selected
    .map((s) => s.product.weight)
    .filter((w) => w !== null);
  const minWeight = validWeights.length ? Math.min(...validWeights) : null;

  const rows = [
    {
      label: "Preço de referência",
      render: (s) => money.format(s.product.price),
      best: (s) => s.product.price === minPrice,
    },
    {
      label: "Categoria / CONTRAN 996",
      render: (s) => getContranBadge(s.product.contran).text,
    },
    {
      label: "Energia da bateria",
      render: (s) =>
        `${s.product.energyWh} Wh (${s.product.voltage}V ${s.product.capacity}Ah)`,
      best: (s) => s.product.energyWh === maxEnergy,
    },
    {
      label: `Autonomia real (${profile.riderWeight} kg)`,
      render: (s) => `~${s.metrics.realRange} km`,
      best: (s) => s.metrics.realRange === maxRange,
    },
    {
      label: "Força em subidas (W/kg)",
      render: (s) =>
        `${numberFmt.format(s.metrics.wPerKg)} W/kg (${s.metrics.hillLabel})`,
      best: (s) => s.metrics.wPerKg === maxPower,
    },
    {
      label: "Motor / Velocidade máx.",
      render: (s) => `${s.product.motor} · ${s.product.speed}`,
    },
    {
      label: "Peso do veículo",
      render: (s) =>
        s.product.weight !== null ? `${s.product.weight} kg` : "Não informado",
      best: (s) => minWeight !== null && s.product.weight === minWeight,
    },
    {
      label: "Custo por recarga",
      render: (s) =>
        `${moneyCent.format(s.metrics.chargeCost)} (${moneyCent.format(s.metrics.costPerKm)}/km)`,
    },
    {
      label: "Freios / Rodas",
      render: (s) => `${s.product.brakes} · Aro ${s.product.wheels}`,
    },
    {
      label: "Link",
      render: (s) =>
        `<a class="button lime" href="${escapeHtml(s.product.url)}" target="_blank" rel="noopener">Ver no ML ↗</a>`,
    },
  ];

  byId("compareTableWrap").innerHTML = `
    <table class="compare-table">
      <thead>
        <tr>
          <th>Especificação</th>
          ${selected.map((s) => `<th>${escapeHtml(s.product.name)}</th>`).join("")}
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (row) => `
          <tr>
            <th>${row.label}</th>
            ${selected.map((s) => `<td class="${row.best && row.best(s) ? "best" : ""}">${row.render(s)}</td>`).join("")}
          </tr>
        `,
          )
          .join("")}
      </tbody>
    </table>
  `;

  byId("compareModal").showModal();
}

function clearFilters() {
  type = defaults.type;
  for (const id of [
    "budget",
    "distance",
    "weight",
    "removable",
    "contranFilter",
    "sortBy",
  ]) {
    byId(id).value = defaults[id];
  }
  syncURL();
  renderCatalog();
}

function setupPromoLinks() {
  const waBtn = byId("promoWhatsApp");
  const tgBtn = byId("promoTelegram");
  const status = byId("promoStatus");

  if (CONFIG.whatsappGroupUrl) {
    waBtn.href = CONFIG.whatsappGroupUrl;
    waBtn.target = "_blank";
    waBtn.rel = "noopener";
  } else {
    waBtn.addEventListener("click", (e) => {
      e.preventDefault();
      status.textContent =
        "Grupo de WhatsApp em preparação! Em breve o link oficial estará ativo aqui.";
    });
  }

  if (CONFIG.telegramChannelUrl) {
    tgBtn.href = CONFIG.telegramChannelUrl;
    tgBtn.target = "_blank";
    tgBtn.rel = "noopener";
  } else {
    tgBtn.addEventListener("click", (e) => {
      e.preventDefault();
      status.textContent =
        "Canal do Telegram em preparação! Em breve o link oficial estará ativo aqui.";
    });
  }
}

function renderBattery() {
  const voltage = Number(byId("voltage").value);
  const capacity = Number(byId("capacity").value);
  const consumption = Number(byId("consumption").value);
  const kwhPrice = Math.max(0.1, Number(byId("kwhPrice").value) || 0.85);
  const energy = voltage * capacity;
  const estRange = (energy * 0.85) / consumption;
  const chargeCost = (energy / 1000) * 1.15 * kwhPrice;

  byId("voltageText").textContent = voltage + " V";
  byId("capacityText").textContent = capacity + " Ah";
  byId("consumptionText").textContent = consumption + " Wh/km";
  byId("charge").style.width = Math.min(100, (energy / 2160) * 100) + "%";
  byId("energy").textContent = numberFmt.format(energy) + " Wh nominais";
  byId("chargeCost").textContent =
    `Custo estimado por carga completa: ${moneyCent.format(chargeCost)} (${moneyCent.format(chargeCost / estRange)}/km)`;
  byId("range").textContent =
    `${voltage} V × ${capacity} Ah = ${numberFmt.format(energy)} Wh nominais. Usando 85% dessa energia (${numberFmt.format(energy * 0.85)} Wh úteis) e consumo de ${consumption} Wh/km, a autonomia estimada é de aproximadamente ${numberFmt.format(estRange)} km.`;
}

// Event Listeners
byId("clear").addEventListener("click", clearFilters);
byId("types").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  type = button.dataset.type;
  syncURL();
  renderCatalog();
});

for (const id of [
  "budget",
  "distance",
  "weight",
  "removable",
  "contranFilter",
  "sortBy",
]) {
  byId(id).addEventListener("change", () => {
    syncURL();
    renderCatalog();
  });
}

for (const id of [
  "riderWeight",
  "terrain",
  "kwhPrice",
  "prioAutonomy",
  "prioPower",
  "prioWeight",
  "prioPrice",
]) {
  byId(id).addEventListener("input", () => {
    updateProfileLabels();
    renderCatalog();
    renderBattery();
  });
}

byId("catalog").addEventListener("click", (event) => {
  const btn = event.target.closest("[data-compare]");
  if (!btn) return;
  const id = btn.dataset.compare;
  if (compareIds.includes(id)) {
    compareIds = compareIds.filter((item) => item !== id);
  } else if (compareIds.length < 3) {
    compareIds = [...compareIds, id];
  } else {
    compareIds = [...compareIds.slice(1), id];
  }
  renderCatalog();
  renderCompareBar();
});

byId("compareChips").addEventListener("click", (event) => {
  const btn = event.target.closest("[data-remove-compare]");
  if (!btn) return;
  const id = btn.dataset.removeCompare;
  compareIds = compareIds.filter((item) => item !== id);
  renderCatalog();
  renderCompareBar();
});

byId("clearCompare").addEventListener("click", () => {
  compareIds = [];
  renderCatalog();
  renderCompareBar();
});

byId("openCompare").addEventListener("click", openCompareModal);
byId("closeCompare").addEventListener("click", () =>
  byId("compareModal").close(),
);

for (const id of ["voltage", "capacity", "consumption"]) {
  byId(id).addEventListener("input", renderBattery);
}

let kitFilter = "all";

function renderKit() {
  const grid = byId("kitGrid");
  if (!grid || typeof accessories === "undefined") return;
  const list = accessories.filter(
    (item) => kitFilter === "all" || item.contranRequired,
  );
  grid.innerHTML = list
    .map(
      (item) => `
    <article class="kit-card">
      <div class="badges-row">
        <span class="badge ${item.contranRequired ? "badge-ok" : ""}">${escapeHtml(item.forLabel)}</span>
      </div>
      <h3>${escapeHtml(item.name)}</h3>
      <p class="kit-why">${escapeHtml(item.why)}</p>
      <p class="price">${money.format(item.price)} <small>média no ML</small></p>
      <a class="button" href="${escapeHtml(item.url)}" target="_blank" rel="noopener">Ver oferta no Mercado Livre <span>↗</span></a>
    </article>
  `,
    )
    .join("");

  byId("kitFilters")
    .querySelectorAll("button")
    .forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.kit === kitFilter));
    });
}

byId("kitFilters").addEventListener("click", (event) => {
  const btn = event.target.closest("button");
  if (!btn) return;
  kitFilter = btn.dataset.kit;
  renderKit();
});

setupPromoLinks();
updateProfileLabels();
renderCatalog();
renderCompareBar();
renderBattery();
renderKit();
