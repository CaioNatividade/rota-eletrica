const CONFIG = {
  // Cole aqui os links do seu grupo de WhatsApp e canal do Telegram quando criar
  whatsappGroupUrl: "",
  telegramChannelUrl: "",
};

const byId = (id) => document.getElementById(id);

const defaults = {
  type: "Todos",
  budget: "99999",
  distance: "0",
  weight: "0",
  removable: "all",
  contranFilter: "all",
  sortBy: "match",
};

const TERRAIN_LABELS = {
  flat: "Terreno plano",
  mixed: "Terreno misto",
  hills: "Ladeiras fortes",
};

const FOCUS_PRESETS = {
  balanced: { prioAutonomy: 4, prioPower: 3, prioWeight: 3, prioPrice: 4 },
  autonomy: { prioAutonomy: 5, prioPower: 2, prioWeight: 2, prioPrice: 2 },
  power: { prioAutonomy: 2, prioPower: 5, prioWeight: 2, prioPrice: 2 },
};

const FOCUS_LABELS = {
  balanced: "Equilibrado",
  autonomy: "Foco em autonomia",
  power: "Foco em potência",
};

let currentTerrain = "mixed";
let currentFocus = "balanced";

const params = new URLSearchParams(location.search);
let type = ["Todos", "Bike elétrica", "Patinete elétrico"].includes(
  params.get("type"),
)
  ? params.get("type")
  : defaults.type;

let onlyCoringa = params.get("coringa") === "1";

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

if (byId("sortByMobile")) {
  byId("sortByMobile").value = byId("sortBy").value;
}

const initialCompareParam = params.get("compare");
let compareIds = initialCompareParam
  ? initialCompareParam
      .split(",")
      .filter((id) => products.some((p) => p.id === id))
      .slice(0, 3)
  : [];

let compareMsgTimer = null;

function getProfile() {
  const rawWeight = Number(byId("riderWeightInput")?.value ?? byId("riderWeight").value);
  const riderWeight = Math.min(180, Math.max(30, rawWeight || 75));
  const preset = FOCUS_PRESETS[currentFocus] || FOCUS_PRESETS.balanced;
  return {
    riderWeight,
    terrain: currentTerrain,
    focus: currentFocus,
    kwhPrice: Math.max(0.1, Number(byId("kwhPrice").value) || 0.85),
    ...preset,
  };
}

function updateButtons() {
  byId("types")
    .querySelectorAll("button")
    .forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.type === type));
    });

  const budget = byId("budget").value;
  const sortBy = byId("sortBy").value;
  const noExtra =
    type === "Todos" &&
    byId("distance").value === "0" &&
    byId("weight").value === "0" &&
    byId("removable").value === "all" &&
    byId("contranFilter").value === "all";

  let activeQuick = "";
  if (noExtra && onlyCoringa && budget === "99999" && sortBy === "match") activeQuick = "coringa";
  else if (noExtra && !onlyCoringa && budget === "99999" && sortBy === "match") activeQuick = "best-match";
  else if (noExtra && !onlyCoringa && budget === "3000" && sortBy === "match") activeQuick = "budget-3k";
  else if (noExtra && !onlyCoringa && budget === "99999" && sortBy === "power-desc") activeQuick = "hills";
  else if (noExtra && !onlyCoringa && budget === "99999" && sortBy === "range-desc") activeQuick = "autonomy";

  byId("quickPicks")
    ?.querySelectorAll("[data-quick]")
    .forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.quick === activeQuick));
    });
}

function updateCompareButtons() {
  byId("catalog")
    .querySelectorAll("[data-compare]")
    .forEach((btn) => {
      const isCompared = compareIds.includes(btn.dataset.compare);
      btn.setAttribute("aria-pressed", String(isCompared));
      btn.textContent = isCompared ? "✓ Comparar" : "+ Comparar";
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
  if (onlyCoringa) {
    url.searchParams.set("coringa", "1");
  } else {
    url.searchParams.delete("coringa");
  }
  if (compareIds.length) {
    url.searchParams.set("compare", compareIds.join(","));
  } else {
    url.searchParams.delete("compare");
  }
  history.replaceState(null, "", url);
}

function updateProfileLabels() {
  const profile = getProfile();
  byId("terrainGroup")
    ?.querySelectorAll("button")
    .forEach((btn) => {
      btn.setAttribute(
        "aria-pressed",
        String(btn.dataset.terrain === currentTerrain),
      );
    });

  byId("focusGroup")
    ?.querySelectorAll("button")
    .forEach((btn) => {
      btn.setAttribute(
        "aria-pressed",
        String(btn.dataset.focus === currentFocus),
      );
    });

  const summary = byId("profileSummaryText");
  if (summary) {
    summary.innerHTML = `Calculado para <strong>${profile.riderWeight} kg</strong> · ${TERRAIN_LABELS[profile.terrain] || "Terreno misto"} · ${FOCUS_LABELS[profile.focus] || "Equilibrado"} · ${moneyCent.format(profile.kwhPrice)}/kWh`;
  }
}

function renderActiveFilterChips() {
  const chipsContainer = byId("activeFilterChips");
  const badge = byId("activeFiltersBadge");
  const active = [];

  if (onlyCoringa) {
    active.push({ key: "coringa", label: "Modelos coringa" });
  }
  if (type !== defaults.type) {
    active.push({ key: "type", label: type });
  }
  if (byId("budget").value !== defaults.budget) {
    const opt = byId("budget").selectedOptions[0]?.textContent;
    active.push({ key: "budget", label: opt });
  }
  if (byId("distance").value !== defaults.distance) {
    const opt = byId("distance").selectedOptions[0]?.textContent;
    active.push({ key: "distance", label: `Autonomia: ${opt}` });
  }
  if (byId("weight").value !== defaults.weight) {
    const opt = byId("weight").selectedOptions[0]?.textContent;
    active.push({ key: "weight", label: `Peso: ${opt}` });
  }
  if (byId("removable").value !== defaults.removable) {
    active.push({ key: "removable", label: "Bateria removível" });
  }
  if (byId("contranFilter").value !== defaults.contranFilter) {
    active.push({ key: "contranFilter", label: "Sem CNH / Sem placa" });
  }

  if (badge) {
    badge.textContent = String(active.length);
    badge.hidden = active.length === 0;
  }

  if (!chipsContainer) return;
  if (!active.length) {
    chipsContainer.hidden = true;
    chipsContainer.innerHTML = "";
    return;
  }

  chipsContainer.hidden = false;
  chipsContainer.innerHTML =
    active
      .map(
        (f) =>
          `<button type="button" class="filter-chip" data-clear-filter="${escapeHtml(f.key)}" aria-label="Remover filtro ${escapeHtml(f.label)}">${escapeHtml(f.label)} <span aria-hidden="true">✕</span></button>`,
      )
      .join("") +
    `<button type="button" class="filter-chip-clear" data-clear-all="true">Limpar tudo</button>`;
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

  let hiddenNoWeight = 0;

  const items = enrichedAll.filter(({ product, metrics }) => {
    const contranOk =
      contranFilter === "all" || product.contran !== "ciclomotor";
    const baseMatch =
      (!onlyCoringa || product.coringa === true) &&
      (type === "Todos" || product.type === type) &&
      product.price <= budget &&
      (!distance || metrics.realRange >= distance) &&
      (removable !== "yes" || product.removable === true) &&
      contranOk;

    if (!baseMatch) return false;
    if (weight && product.weight === null) {
      hiddenNoWeight += 1;
      return false;
    }
    return !weight || product.weight <= weight;
  });

  items.sort((a, b) => {
    const aUnavail = a.product.available === false ? 1 : 0;
    const bUnavail = b.product.available === false ? 1 : 0;
    if (aUnavail !== bUnavail) return aUnavail - bUnavail;

    if (sortBy === "price-asc") return a.product.price - b.product.price;
    if (sortBy === "range-desc")
      return b.metrics.realRange - a.metrics.realRange;
    if (sortBy === "power-desc") return b.metrics.wPerKg - a.metrics.wPerKg;
    return b.matchScore - a.matchScore;
  });

  const countText =
    (items.length === 1
      ? "1 opção encontrada"
      : `${items.length} opções encontradas`) +
    ` · calculado para ${profile.riderWeight} kg` +
    (hiddenNoWeight
      ? ` · ${hiddenNoWeight} sem peso informado oculto${hiddenNoWeight > 1 ? "s" : ""}`
      : "");
  byId("count").textContent = countText;

  byId("catalog").innerHTML =
    items
      .map(({ product, metrics, matchScore }, index) => {
        const isCompared = compareIds.includes(product.id);
        const isUnavailable = product.available === false;
        const isTopPick =
          !isUnavailable && sortBy === "match" && index === 0 && items.length > 1;
        const img = resolveProductImage(product);
        const store = detectStore(product.url);
        const hasDiscount =
          typeof product.originalPrice === "number" &&
          product.originalPrice > product.price;
        const discountPct = hasDiscount
          ? Math.round(
              ((product.originalPrice - product.price) / product.originalPrice) *
                100,
            )
          : 0;
        const matchLabel =
          matchScore >= 90
            ? "Top Match"
            : matchScore >= 78
              ? "Ótimo Match"
              : "Match";
        const installment = money.format(Math.round(product.price / 12));

        const photoHtml = `
      <div class="product-photo ${img.isCustom ? "contain" : ""}">
        <span class="match-pill" title="Compatibilidade calculada para o seu perfil">${matchLabel} ${matchScore}%</span>
        <img src="${escapeHtml(img.src)}" alt="Foto ilustrativa de ${escapeHtml(product.name)}" loading="lazy" referrerpolicy="no-referrer"
          onerror="this.onerror=null;this.src='${escapeHtml(img.fallback)}';this.parentElement.classList.remove('contain');">
      </div>
      ${
        img.isExternal && product.imageSource
          ? `<a class="image-credit" href="${escapeHtml(product.imageSource)}" target="_blank" rel="noopener">Imagem: ${escapeHtml(product.imageCredit || "Fabricante")} ↗</a>`
          : ""
      }`;

        const metaParts = [];
        if (isUnavailable) {
          metaParts.push(`<span class="unavailable-pill">Indisponível no momento</span>`);
        }
        if (product.coringaTag) {
          metaParts.push(`<span class="coringa-tag">${escapeHtml(product.coringaTag)}</span>`);
        }
        if (product.rating) {
          metaParts.push(
            `<span class="rating-pill" title="Avaliação média (${escapeHtml(store.name)})">★ ${numberFmt.format(product.rating)}${product.reviews ? ` <small>(${escapeHtml(product.reviews)})</small>` : ""}</span>`,
          );
        }
        const metaRowHtml = metaParts.length
          ? `<div class="card-meta-row">${metaParts.join("")}</div>`
          : "";

        const priceHtml = hasDiscount
          ? `<p class="price"><span class="price-old">${money.format(product.originalPrice)}</span> ${money.format(product.price)} <span class="discount-pill">-${discountPct}%</span></p>`
          : `<p class="price">${money.format(product.price)} <small>referência</small></p>`;

        return `
      <article class="product ${isTopPick ? "product-top-pick" : ""} ${isUnavailable ? "product-unavailable" : ""}">
        ${isTopPick ? `<div class="top-pick-banner">★ Melhor escolha pro seu perfil</div>` : ""}
        ${photoHtml}
        <div class="product-body">
          <p class="eyebrow">${escapeHtml(product.type)} · ${product.energyWh} Wh</p>
          <h3>${escapeHtml(product.name)}</h3>
          ${metaRowHtml}

          ${priceHtml}
          <p class="price-installment">${isUnavailable ? `Anúncio pausado ou sem estoque (${escapeHtml(store.short)})` : `ou até 12x de ${installment} (${escapeHtml(store.short)})`}</p>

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
            <span>Motor: ${escapeHtml(product.motor)} · Máx: ${escapeHtml(product.speed)}</span>
            <span>Bateria: ${product.voltage} V / ${product.capacity.toLocaleString("pt-BR")} Ah · Peso/carga: ${escapeHtml(product.weightload)}</span>
          </p>

          <details class="product-details">
            <summary>Mais especificações e custo/km</summary>
            ${product.description ? `<p class="product-desc">${escapeHtml(product.description)}</p>` : ""}
            <p>
              Autonomia fábrica: <strong>${escapeHtml(product.autonomy)}</strong><br>
              Rodas: ${escapeHtml(product.wheels)}<br>
              Freios: ${escapeHtml(product.brakes)}<br>
              Suspensão: ${escapeHtml(product.suspension)}<br>
              Custo estimado por km: <strong>${moneyCent.format(metrics.costPerKm)}/km</strong>
            </p>
          </details>

          <div class="card-actions">
            <a class="button" href="${escapeHtml(product.url)}" target="_blank" rel="sponsored noopener" data-track-origin="vitrine-card" data-track-label="${escapeHtml(product.name)}">${escapeHtml(isUnavailable ? "Conferir anúncio" : store.cta)} <span>↗</span></a>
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
  renderActiveFilterChips();
}

function showCompareMessage(msg) {
  const el = byId("compareMsg");
  if (!el) return;
  el.textContent = msg;
  clearTimeout(compareMsgTimer);
  if (msg) {
    compareMsgTimer = setTimeout(() => {
      el.textContent = "";
    }, 3500);
  }
}

function renderCompareBar() {
  const bar = byId("compareBar");
  const chips = byId("compareChips");
  const openBtn = byId("openCompare");

  if (!compareIds.length) {
    bar.hidden = true;
    document.body.classList.remove("has-compare-bar");
    showCompareMessage("");
    return;
  }

  bar.hidden = false;
  document.body.classList.add("has-compare-bar");
  chips.innerHTML = compareIds
    .map((id) => {
      const p = products.find((item) => item.id === id);
      if (!p) return "";
      return `<span class="compare-chip">${escapeHtml(p.name)} <button type="button" data-remove-compare="${escapeHtml(id)}" aria-label="Remover ${escapeHtml(p.name)}">✕</button></span>`;
    })
    .join("");

  if (compareIds.length < 2) {
    openBtn.textContent = "Selecione +1 para comparar";
    openBtn.disabled = true;
  } else {
    openBtn.textContent = `Comparar (${compareIds.length}/3)`;
    openBtn.disabled = false;
  }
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
      render: (s) => getContranBadge(s.product.contran, false).text,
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
      render: (s, isWinner) =>
        `<a class="button ${isWinner ? "lime" : ""}" href="${escapeHtml(s.product.url)}" target="_blank" rel="sponsored noopener" data-track-origin="compare-modal" data-track-label="${escapeHtml(s.product.name)}">${escapeHtml(detectStore(s.product.url).cta)} ↗</a>`,
    },
  ];

  const winCounts = selected.map(
    (s) => rows.filter((r) => r.best && r.best(s)).length,
  );
  const maxWins = Math.max(...winCounts);

  byId("compareTableWrap").innerHTML = `
    <table class="compare-table">
      <thead>
        <tr>
          <th>Especificação</th>
          ${selected
            .map((s, idx) => {
              const isWinner = maxWins > 0 && winCounts[idx] === maxWins;
              return `<th>${escapeHtml(s.product.name)}${isWinner ? `<br><span class="winner-pill">★ Vencedor (${winCounts[idx]})</span>` : ""}</th>`;
            })
            .join("")}
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (row) => `
          <tr>
            <th>${row.label}</th>
            ${selected
              .map((s, idx) => {
                const isWinner = maxWins > 0 && winCounts[idx] === maxWins;
                return `<td class="${row.best && row.best(s) ? "best" : ""}">${row.render(s, isWinner)}</td>`;
              })
              .join("")}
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
  onlyCoringa = false;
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
  if (byId("sortByMobile")) byId("sortByMobile").value = defaults.sortBy;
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

  const tariffNote = byId("labTariffNote");
  if (tariffNote) {
    tariffNote.innerHTML = `Tarifa usada: <strong>${moneyCent.format(kwhPrice)}/kWh</strong> (<a href="#matchmaker">alterar no perfil ↑</a>)`;
  }

  byId("range").textContent =
    `${voltage} V × ${capacity} Ah = ${numberFmt.format(energy)} Wh nominais. Usando 85% dessa energia (${numberFmt.format(energy * 0.85)} Wh úteis) e consumo de ${consumption} Wh/km, a autonomia estimada é de aproximadamente ${numberFmt.format(estRange)} km.`;
}

// Event Listeners
byId("quickPicks")?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-quick]");
  if (!btn) return;
  const pick = btn.dataset.quick;
  type = defaults.type;
  onlyCoringa = pick === "coringa";
  for (const id of ["budget", "distance", "weight", "removable", "contranFilter"]) {
    byId(id).value = defaults[id];
  }
  if (pick === "budget-3k") {
    byId("budget").value = "3000";
    byId("sortBy").value = "match";
  } else if (pick === "hills") {
    byId("sortBy").value = "power-desc";
  } else if (pick === "autonomy") {
    byId("sortBy").value = "range-desc";
  } else {
    byId("sortBy").value = "match";
  }
  if (byId("sortByMobile")) byId("sortByMobile").value = byId("sortBy").value;
  syncURL();
  renderCatalog();
});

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
    if (id === "sortBy" && byId("sortByMobile")) {
      byId("sortByMobile").value = byId("sortBy").value;
    }
    syncURL();
    renderCatalog();
  });
}

if (byId("sortByMobile")) {
  byId("sortByMobile").addEventListener("change", () => {
    byId("sortBy").value = byId("sortByMobile").value;
    syncURL();
    renderCatalog();
  });
}

if (byId("filtersToggle") && byId("filtersPanel")) {
  byId("filtersToggle").addEventListener("click", () => {
    const isOpen = byId("filtersPanel").classList.toggle("open");
    byId("filtersToggle").setAttribute("aria-expanded", String(isOpen));
  });
}

if (byId("activeFilterChips")) {
  byId("activeFilterChips").addEventListener("click", (event) => {
    const clearAllBtn = event.target.closest("[data-clear-all]");
    if (clearAllBtn) {
      clearFilters();
      return;
    }
    const chip = event.target.closest("[data-clear-filter]");
    if (!chip) return;
    const key = chip.dataset.clearFilter;
    if (key === "coringa") onlyCoringa = false;
    else if (key === "type") type = defaults.type;
    else if (byId(key)) byId(key).value = defaults[key];
    syncURL();
    renderCatalog();
  });
}

const weightInput = byId("riderWeightInput");
const weightSlider = byId("riderWeight");

function selectAllOnFocus(input) {
  if (!input) return;
  let justFocused = false;
  input.addEventListener("focus", () => {
    justFocused = true;
    input.select();
  });
  input.addEventListener("mouseup", (event) => {
    if (justFocused) {
      event.preventDefault();
      justFocused = false;
    }
  });
}

selectAllOnFocus(weightInput);
selectAllOnFocus(byId("kwhPrice"));

function applyProfileChange() {
  updateProfileLabels();
  renderCatalog();
  renderBattery();
}

weightInput.addEventListener("input", () => {
  const val = Number(weightInput.value);
  if (val >= 40 && val <= 150) {
    weightSlider.value = String(Math.round(val));
  }
  applyProfileChange();
});

weightInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    const clamped = Math.min(180, Math.max(30, Number(weightInput.value) || 75));
    weightInput.value = String(clamped);
    weightSlider.value = String(Math.min(150, Math.max(40, Math.round(clamped))));
    applyProfileChange();
    weightInput.blur();
  }
});

weightInput.addEventListener("blur", () => {
  const clamped = Math.min(180, Math.max(30, Number(weightInput.value) || 75));
  weightInput.value = String(clamped);
  weightSlider.value = String(Math.min(150, Math.max(40, Math.round(clamped))));
  applyProfileChange();
});

weightSlider.addEventListener("input", () => {
  weightInput.value = weightSlider.value;
  applyProfileChange();
});

byId("terrainGroup").addEventListener("click", (event) => {
  const btn = event.target.closest("[data-terrain]");
  if (!btn) return;
  currentTerrain = btn.dataset.terrain;
  applyProfileChange();
});

byId("focusGroup").addEventListener("click", (event) => {
  const btn = event.target.closest("[data-focus]");
  if (!btn) return;
  currentFocus = btn.dataset.focus;
  applyProfileChange();
});

byId("kwhPrice").addEventListener("input", applyProfileChange);

byId("catalog").addEventListener("click", (event) => {
  const btn = event.target.closest("[data-compare]");
  if (!btn) return;
  const id = btn.dataset.compare;
  if (compareIds.includes(id)) {
    compareIds = compareIds.filter((item) => item !== id);
    showCompareMessage("");
  } else if (compareIds.length < 3) {
    compareIds = [...compareIds, id];
    showCompareMessage("");
  } else {
    showCompareMessage(
      "Máximo de 3 modelos. Remova um para adicionar outro.",
    );
    return;
  }
  syncURL();
  updateCompareButtons();
  renderCompareBar();
});

byId("compareChips").addEventListener("click", (event) => {
  const btn = event.target.closest("[data-remove-compare]");
  if (!btn) return;
  const id = btn.dataset.removeCompare;
  compareIds = compareIds.filter((item) => item !== id);
  showCompareMessage("");
  syncURL();
  updateCompareButtons();
  renderCompareBar();
});

byId("clearCompare").addEventListener("click", () => {
  compareIds = [];
  showCompareMessage("");
  syncURL();
  updateCompareButtons();
  renderCompareBar();
});

byId("openCompare").addEventListener("click", openCompareModal);
byId("closeCompare").addEventListener("click", () =>
  byId("compareModal").close(),
);
byId("compareModal").addEventListener("click", (event) => {
  if (event.target === byId("compareModal")) {
    byId("compareModal").close();
  }
});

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
    .map((item) => {
      const store = detectStore(item.url);
      return `
    <article class="kit-card">
      <div class="badges-row">
        <span class="badge ${item.contranRequired ? "badge-ok" : ""}">${escapeHtml(item.forLabel)}</span>
      </div>
      <h3>${escapeHtml(item.name)}</h3>
      <p class="kit-why">${escapeHtml(item.why)}</p>
      <p class="price">${money.format(item.price)} <small>média (${escapeHtml(store.short)})</small></p>
      <a class="button" href="${escapeHtml(item.url)}" target="_blank" rel="sponsored noopener" data-track-origin="kit-essencial" data-track-label="${escapeHtml(item.name)}">${escapeHtml(store.cta)} <span>↗</span></a>
    </article>
  `;
    })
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

function renderCatalogUpdatedNote() {
  if (typeof catalogMeta === "undefined" || !catalogMeta?.updatedAt) return;
  const banner = document.querySelector(".demo-banner");
  if (!banner) return;
  const parts = String(catalogMeta.updatedAt).split("-");
  if (parts.length !== 3) return;
  const brDate = `${parts[2]}/${parts[1]}/${parts[0]}`;
  const span = document.createElement("span");
  span.className = "catalog-updated";
  span.textContent = ` Última verificação: ${brDate}.`;
  banner.appendChild(span);
}

setupPromoLinks();
renderCatalogUpdatedNote();
updateProfileLabels();
renderCatalog();
renderCompareBar();
renderBattery();
renderKit();
