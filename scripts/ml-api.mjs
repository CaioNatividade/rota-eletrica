/**
 * Cliente da API oficial do Mercado Livre (api.mercadolibre.com).
 * Zero dependências externas — usa fetch nativo do Node.js 20+.
 */

const ML_API_BASE = "https://api.mercadolibre.com";

export function parseMlIdentifier(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;

  // Prefixos explícitos: p:MLB23525587 ou item:MLB5274960535
  const explicit = s.match(/^(p|product|item|i):(ML[A-Z]\d+)$/i);
  if (explicit) {
    const kind = explicit[1].toLowerCase().startsWith("p") ? "product" : "item";
    return { kind, id: explicit[2].toUpperCase(), explicit: true };
  }

  // URL de produto de catálogo: /p/MLB23525587
  const urlProd = s.match(/\/p\/(ML[A-Z]\d+)/i);
  if (urlProd) {
    return { kind: "product", id: urlProd[1].toUpperCase(), explicit: true };
  }

  // URL de anúncio: item_id=MLB... ou /MLB-1234567890
  const urlItem =
    s.match(/item_id(?:%3A|:|=)(ML[A-Z]\d+)/i) ||
    s.match(/\/(ML[A-Z]-?\d+)/i);
  if (urlItem) {
    return {
      kind: "item",
      id: urlItem[1].replace("-", "").toUpperCase(),
      explicit: true,
    };
  }

  // ID puro: MLB12345678 (<= 8 dígitos geralmente catálogo; >= 9 geralmente anúncio)
  const bare = s.match(/^(ML[A-Z])-?(\d+)$/i);
  if (bare) {
    const id = `${bare[1].toUpperCase()}${bare[2]}`;
    const kind = bare[2].length <= 8 ? "product" : "item";
    return { kind, id, explicit: false };
  }

  return null;
}

export async function getMlAccessToken(env = process.env, fetchFn = fetch) {
  if (env.ML_ACCESS_TOKEN) {
    return {
      accessToken: env.ML_ACCESS_TOKEN.trim(),
      source: "access_token",
      newRefreshToken: null,
    };
  }

  const clientId = (env.ML_CLIENT_ID || "").trim();
  const clientSecret = (env.ML_CLIENT_SECRET || "").trim();
  const refreshToken = (env.ML_REFRESH_TOKEN || "").trim();

  if (!clientId || !clientSecret) {
    return null;
  }

  const body = new URLSearchParams();
  body.set("client_id", clientId);
  body.set("client_secret", clientSecret);

  if (refreshToken) {
    body.set("grant_type", "refresh_token");
    body.set("refresh_token", refreshToken);
  } else {
    body.set("grant_type", "client_credentials");
  }

  const res = await fetchFn(`${ML_API_BASE}/oauth/token`, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Falha ao autenticar no Mercado Livre (${res.status}): ${text.slice(0, 200)}`,
    );
  }

  const data = await res.json();
  return {
    accessToken: data.access_token,
    source: refreshToken ? "refresh_token" : "client_credentials",
    newRefreshToken: data.refresh_token || null,
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJsonWithRetry(url, accessToken, fetchFn = fetch, retries = 2) {
  const headers = { accept: "application/json" };
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const opts = { headers };
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
      opts.signal = AbortSignal.timeout(10000);
    }

    const res = await fetchFn(url, opts);
    if (res.status === 429 && attempt < retries) {
      const retryAfter = Number(res.headers?.get?.("retry-after")) || attempt + 1;
      await sleep(Math.min(5000, retryAfter * 1000));
      continue;
    }

    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    return { ok: true, status: res.status, data: await res.json() };
  }

  return { ok: false, status: 429, data: null };
}

function normalizeImageUrl(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;
  return s.replace(/^http:\/\//i, "https://");
}

function formatReviewCount(total) {
  const n = Number(total);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n >= 1000) {
    const rounded = Math.floor(n / 100) * 100;
    return `${rounded.toLocaleString("pt-BR")}+`;
  }
  return n.toLocaleString("pt-BR");
}

function extractItemSnapshot(data, rawMlId) {
  const price = typeof data.price === "number" && data.price > 0 ? data.price : null;
  const rawOrig =
    typeof data.original_price === "number" && data.original_price > 0
      ? data.original_price
      : null;
  const originalPrice = rawOrig && price && rawOrig > price ? rawOrig : null;

  const status = data.status || null;
  const qty =
    typeof data.available_quantity === "number" ? data.available_quantity : null;
  const available =
    status === "active" && (qty === null || qty > 0);

  const pic =
    data.pictures?.[0]?.secure_url ||
    data.pictures?.[0]?.url ||
    data.secure_thumbnail ||
    data.thumbnail ||
    null;

  return {
    mlId: rawMlId,
    kind: "item",
    resolvedItemId: data.id || null,
    title: data.title || null,
    price,
    originalPrice,
    available,
    status,
    imageUrl: normalizeImageUrl(pic),
    rating: null,
    reviews: null,
    attributes: Array.isArray(data.attributes) ? data.attributes : [],
  };
}

function extractProductSnapshot(data, rawMlId) {
  const winner = data.buy_box_winner || null;
  const price =
    winner && typeof winner.price === "number" && winner.price > 0
      ? winner.price
      : null;
  const rawOrig =
    winner && typeof winner.original_price === "number" && winner.original_price > 0
      ? winner.original_price
      : null;
  const originalPrice = rawOrig && price && rawOrig > price ? rawOrig : null;

  const status = data.status || (winner ? "active" : "paused");
  const available = Boolean(
    data.status === "active" && winner && (price !== null),
  );

  const pic = data.pictures?.[0]?.url || data.pictures?.[0]?.secure_url || null;

  return {
    mlId: rawMlId,
    kind: "product",
    resolvedItemId: winner?.item_id || null,
    title: data.name || null,
    price,
    originalPrice,
    available,
    status,
    imageUrl: normalizeImageUrl(pic),
    rating: null,
    reviews: null,
    attributes: Array.isArray(data.attributes) ? data.attributes : [],
  };
}

export async function fetchMlSnapshot(rawMlId, accessToken, fetchFn = fetch) {
  const parsed = parseMlIdentifier(rawMlId);
  if (!parsed) return null;

  const tryOrder = parsed.explicit
    ? [parsed.kind]
    : parsed.kind === "product"
      ? ["product", "item"]
      : ["item", "product"];

  let snapshot = null;
  for (const kind of tryOrder) {
    const endpoint =
      kind === "product"
        ? `${ML_API_BASE}/products/${parsed.id}`
        : `${ML_API_BASE}/items/${parsed.id}`;

    const res = await fetchJsonWithRetry(endpoint, accessToken, fetchFn);
    if (res.ok && res.data) {
      snapshot =
        kind === "product"
          ? extractProductSnapshot(res.data, rawMlId)
          : extractItemSnapshot(res.data, rawMlId);
      break;
    }
    if (res.status !== 404) {
      // Erro diferente de 404 (ex.: 401/403/500): não tenta o outro endpoint
      return { errorStatus: res.status, mlId: rawMlId };
    }
  }

  if (!snapshot) return { errorStatus: 404, mlId: rawMlId };

  // Busca de avaliações em modo best-effort (não falha o item)
  if (snapshot.resolvedItemId) {
    const rev = await fetchJsonWithRetry(
      `${ML_API_BASE}/reviews/item/${snapshot.resolvedItemId}`,
      accessToken,
      fetchFn,
      0,
    ).catch(() => ({ ok: false }));

    if (rev.ok && rev.data) {
      const avg = Number(rev.data.rating_average);
      const total = Number(rev.data.paging?.total);
      if (Number.isFinite(avg) && avg > 0) {
        snapshot.rating = Math.round(avg * 10) / 10;
        snapshot.reviews = formatReviewCount(total);
      }
    }
  }

  return snapshot;
}
