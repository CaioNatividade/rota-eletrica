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

function escapeHtml(str) {
  return String(str).replace(
    /[&<>"']/g,
    (s) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        s
      ],
  );
}

function calcMetrics(product, profile = {}) {
  const riderWeight = Number(profile.riderWeight) || 75;
  const terrain = profile.terrain || "mixed";
  const kwhPrice = Math.max(0.1, Number(profile.kwhPrice) || 0.85);

  const vehicleWeight = product.weight || 35;
  const totalWeight = riderWeight + vehicleWeight;

  let baseWhKm = 14.0;
  if (product.mode === "pas") baseWhKm = 9.5;
  else if (product.mode === "throttle") baseWhKm = 15.5;

  const terrainFactor =
    terrain === "flat" ? 0.85 : terrain === "hills" ? 1.32 : 1.0;
  const weightFactor = 0.65 + 0.35 * (totalWeight / 105);
  const whPerKm = baseWhKm * terrainFactor * weightFactor;

  const usableWh = product.energyWh * 0.85;
  const realRange = Math.max(5, Math.round(usableWh / whPerKm));

  const wPerKg = product.motorW / totalWeight;
  let hillLabel = "Melhor no plano";
  if (wPerKg >= 8.5) hillLabel = "Forte em ladeiras";
  else if (wPerKg >= 5.0) hillLabel = "Subidas médias";

  const chargeCost = (product.energyWh / 1000) * 1.15 * kwhPrice;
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

  const rawEntries = itemsWithMetrics.map((entry) => {
    const { product, metrics } = entry;
    const sAuto = norm(metrics.realRange, rMM, false);
    const sPower = norm(metrics.wPerKg, pMM, false);
    const sWeight =
      product.weight !== null ? norm(product.weight, wMM, true) : 0.45;
    const sPrice = norm(product.price, prMM, true);

    const rawScore =
      (sAuto * profile.prioAutonomy +
        sPower * profile.prioPower +
        sWeight * profile.prioWeight +
        sPrice * profile.prioPrice) /
      totalPrio;

    return { ...entry, rawScore };
  });

  const rawValues = rawEntries.map((e) => e.rawScore);
  const minRaw = Math.min(...rawValues);
  const maxRaw = Math.max(...rawValues);

  return rawEntries.map((entry) => {
    const scaled =
      maxRaw === minRaw
        ? 85
        : Math.round(58 + ((entry.rawScore - minRaw) / (maxRaw - minRaw)) * 39);
    return {
      ...entry,
      matchScore: scaled,
    };
  });
}

function getContranBadge(contran, short = false) {
  if (contran === "bike") {
    return {
      text: short
        ? "✓ Sem CNH/Placa"
        : "CONTRAN 996: Bike Elétrica (Sem CNH/Placa)",
      title: "CONTRAN 996/2023: Bicicleta Elétrica (sem CNH e sem placa)",
      cls: "badge-ok",
      isFree: true,
    };
  }
  if (contran === "autopropelido") {
    return {
      text: short
        ? "✓ Sem CNH/Placa"
        : "CONTRAN 996: Autopropelido (Sem CNH/Placa)",
      title: "CONTRAN 996/2023: Autopropelido (sem CNH e sem placa)",
      cls: "badge-ok",
      isFree: true,
    };
  }
  return {
    text: short ? "! Exige CNH e Placa" : "Ciclomotor: Exige CNH/ACC e Placa",
    title: "Ciclomotor: acima de 1.000 W ou 32 km/h (exige CNH/ACC e placa)",
    cls: "badge-warn",
    isFree: false,
  };
}

function detectStore(url) {
  const u = String(url || "").toLowerCase();
  if (u.includes("mercadolivre.") || u.includes("mercadolibre.") || u.includes("meli.la")) {
    return { id: "ml", name: "Mercado Livre", short: "ML", cta: "Conferir oferta no ML" };
  }
  if (u.includes("amazon.") || u.includes("amzn.to")) {
    return { id: "amazon", name: "Amazon", short: "Amazon", cta: "Conferir na Amazon" };
  }
  if (u.includes("shopee.")) {
    return { id: "shopee", name: "Shopee", short: "Shopee", cta: "Conferir na Shopee" };
  }
  if (u.includes("magazineluiza.") || u.includes("magalu.") || u.includes("parceiromagalu.")) {
    return { id: "magalu", name: "Magalu", short: "Magalu", cta: "Conferir na Magalu" };
  }
  if (u.includes("aliexpress.")) {
    return { id: "aliexpress", name: "AliExpress", short: "AliExpress", cta: "Conferir no AliExpress" };
  }
  return { id: "loja", name: "loja parceira", short: "loja", cta: "Conferir oferta na loja" };
}

function resolveProductImage(product, basePath = "") {
  const fallback = basePath + (product.fallbackImage || "bike.webp");
  if (product.localImage) {
    return { src: basePath + product.localImage, fallback, isCustom: true, isExternal: false };
  }
  if (product.imageUrl) {
    return { src: product.imageUrl, fallback, isCustom: true, isExternal: true };
  }
  return { src: fallback, fallback, isCustom: false, isExternal: false };
}

function initHeaderNav() {
  if (typeof document === "undefined") return;
  const toggle = document.getElementById("navToggle");
  const nav = document.getElementById("mainNav");
  if (!toggle || !nav) return;

  const closeNav = () => {
    nav.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  };

  toggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(isOpen));
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeNav);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("open")) {
      closeNav();
      toggle.focus();
    }
  });
}

function trackEvent(name, params = {}) {
  if (typeof window === "undefined") return;
  window.__rotaEvents = window.__rotaEvents || [];
  window.__rotaEvents.push({ name, params, ts: Date.now() });

  if (typeof window.gtag === "function") {
    window.gtag("event", name, params);
  }
  if (window.umami && typeof window.umami.track === "function") {
    window.umami.track(name, params);
  }
  if (typeof window.plausible === "function") {
    window.plausible(name, { props: params });
  }
  if (Array.isArray(window.dataLayer)) {
    window.dataLayer.push({ event: name, ...params });
  }
  if (location.search.includes("debug=1")) {
    console.debug("[RotaTrack]", name, params);
  }
}

function initTracking() {
  if (typeof document === "undefined") return;
  document.addEventListener("click", (event) => {
    const offerLink = event.target.closest("[data-track-origin]");
    if (offerLink) {
      trackEvent("affiliate_click", {
        origin: offerLink.dataset.trackOrigin,
        label: offerLink.dataset.trackLabel || "",
        store: detectStore(offerLink.href).id,
        url: offerLink.href,
      });
      return;
    }

    const promoBtn = event.target.closest("#promoWhatsApp, #promoTelegram");
    if (promoBtn) {
      trackEvent("promo_group_click", {
        channel: promoBtn.id === "promoWhatsApp" ? "whatsapp" : "telegram",
      });
      return;
    }

    const quickBtn = event.target.closest("[data-quick]");
    if (quickBtn) {
      trackEvent("quick_pick_click", { pick: quickBtn.dataset.quick });
      return;
    }

    const compareOpen = event.target.closest("#openCompare");
    if (compareOpen) {
      const count = document.querySelectorAll("#compareChips .compare-chip").length;
      trackEvent("compare_modal_open", { count });
      return;
    }

    const guideCard = event.target.closest(".guide-link-card");
    if (guideCard) {
      trackEvent("guide_click", { href: guideCard.getAttribute("href") || "" });
    }
  });
}

initHeaderNav();
initTracking();
