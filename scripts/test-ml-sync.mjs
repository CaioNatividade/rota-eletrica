import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

import {
  parseMlIdentifier,
  getMlAccessToken,
  fetchMlSnapshot,
} from "./ml-api.mjs";
import {
  enrichWithMercadoLivre,
  updatePriceHistoryAndDetectDeals,
  formatTelegramAlert,
} from "./sync-catalogo.mjs";

function mockResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    async json() {
      return body;
    },
    async text() {
      return typeof body === "string" ? body : JSON.stringify(body);
    },
  };
}

test("parseMlIdentifier reconhece prefixos, URLs e IDs puros", () => {
  assert.deepEqual(parseMlIdentifier("p:MLB23525587"), {
    kind: "product",
    id: "MLB23525587",
    explicit: true,
  });
  assert.deepEqual(parseMlIdentifier("item:MLB5274960535"), {
    kind: "item",
    id: "MLB5274960535",
    explicit: true,
  });
  assert.deepEqual(
    parseMlIdentifier("https://www.mercadolivre.com.br/x/p/MLB37187580"),
    { kind: "product", id: "MLB37187580", explicit: true },
  );
  assert.deepEqual(
    parseMlIdentifier("https://www.mercadolivre.com.br/x/up/MLBU1?pdp_filters=item_id%3AMLB7986967250"),
    { kind: "item", id: "MLB7986967250", explicit: true },
  );
  assert.equal(parseMlIdentifier("MLB23525587").kind, "product");
  assert.equal(parseMlIdentifier("MLB5274960535").kind, "item");
  assert.equal(parseMlIdentifier("https://amzn.to/abc"), null);
});

test("getMlAccessToken suporta client_credentials, refresh_token e fallback nulo", async () => {
  assert.equal(await getMlAccessToken({}), null);

  const direct = await getMlAccessToken({ ML_ACCESS_TOKEN: "APP_USR-123" });
  assert.equal(direct.accessToken, "APP_USR-123");

  const rotated = await getMlAccessToken(
    { ML_CLIENT_ID: "id", ML_CLIENT_SECRET: "sec", ML_REFRESH_TOKEN: "TG-OLD" },
    async (_url, init) => {
      assert.match(init.body, /grant_type=refresh_token/);
      return mockResponse(200, {
        access_token: "APP_USR-NEW",
        refresh_token: "TG-NEW",
      });
    },
  );
  assert.equal(rotated.accessToken, "APP_USR-NEW");
  assert.equal(rotated.newRefreshToken, "TG-NEW");

  const cc = await getMlAccessToken(
    { ML_CLIENT_ID: "id", ML_CLIENT_SECRET: "sec" },
    async (_url, init) => {
      assert.match(init.body, /grant_type=client_credentials/);
      return mockResponse(200, { access_token: "APP_USR-CC" });
    },
  );
  assert.equal(cc.accessToken, "APP_USR-CC");
  assert.equal(cc.source, "client_credentials");
});

test("enrichWithMercadoLivre atualiza preço/desconto/estoque/foto/nota e preserva link de afiliado", async () => {
  const mockFetch = async (url) => {
    if (url.endsWith("/products/MLB23525587")) {
      return mockResponse(200, {
        id: "MLB23525587",
        name: "Foston S09 Pro",
        status: "active",
        pictures: [{ url: "http://http2.mlstatic.com/foston.webp" }],
        buy_box_winner: {
          item_id: "MLB9990001111",
          price: 1699,
          original_price: 1999,
        },
      });
    }
    if (url.endsWith("/reviews/item/MLB9990001111")) {
      return mockResponse(200, {
        rating_average: 4.82,
        paging: { total: 1245 },
      });
    }
    if (url.endsWith("/items/MLB5274960535")) {
      return mockResponse(200, {
        id: "MLB5274960535",
        title: "Engwe M20",
        status: "paused",
        available_quantity: 0,
        price: 7311,
        pictures: [{ secure_url: "https://http2.mlstatic.com/engwe.webp" }],
      });
    }
    if (url.endsWith("/reviews/item/MLB5274960535")) {
      return mockResponse(403, { error: "forbidden" });
    }
    return mockResponse(404, {});
  };

  const items = [
    {
      id: "foston-s09-pro",
      name: "Foston S09 Pro",
      price: 1899,
      mlId: "p:MLB23525587",
      url: "https://mercadolivre.com/sec/meu-link-afiliado",
      fallbackImage: "scooter.webp",
    },
    {
      id: "engwe-m20-2bat",
      name: "Engwe M20",
      price: 7311,
      mlId: "MLB5274960535",
      url: "https://mercadolivre.com/sec/outro-link",
      imageUrl: "https://engwe.com/manual.png",
      fallbackImage: "bike.webp",
    },
  ];

  const stats = await enrichWithMercadoLivre(items, "TOKEN", {
    fetchFn: mockFetch,
    todayIso: "2026-12-11",
  });

  assert.equal(stats.checked, 2);
  assert.equal(stats.updatedPrices, 1);
  assert.equal(stats.updatedImages, 1);
  assert.equal(stats.updatedReviews, 1);
  assert.equal(stats.unavailable.length, 1);

  // Foston: preço com desconto, imagem https, reviews, link afiliado intacto
  assert.equal(items[0].price, 1699);
  assert.equal(items[0].originalPrice, 1999);
  assert.equal(items[0].available, undefined);
  assert.equal(items[0].imageUrl, "https://http2.mlstatic.com/foston.webp");
  assert.equal(items[0].rating, 4.8);
  assert.equal(items[0].reviews, "1.200+");
  assert.equal(items[0].url, "https://mercadolivre.com/sec/meu-link-afiliado");

  // Engwe: marcado indisponível, imagem manual preservada, 403 em reviews ignorado
  assert.equal(items[1].available, false);
  assert.equal(items[1].imageUrl, "https://engwe.com/manual.png");
});

test("updatePriceHistoryAndDetectDeals detecta quedas >= 8% e ignora indisponíveis", () => {
  const prevHistory = {
    "foston-s09-pro": { lastPrice: 2000, minPrice: 1900, updatedAt: "2026-12-10" },
    "engwe-m20-2bat": { lastPrice: 7500, minPrice: 7300, updatedAt: "2026-12-10" },
    "bike-estavel": { lastPrice: 5000, minPrice: 4900, updatedAt: "2026-12-10" },
  };
  const products = [
    {
      id: "foston-s09-pro",
      name: "Foston S09 Pro",
      price: 1750,
      energyWh: 374,
      motor: "350W",
      url: "https://mercadolivre.com/sec/abc",
    },
    {
      id: "engwe-m20-2bat",
      name: "Engwe M20",
      price: 6000,
      available: false,
      energyWh: 1248,
      motor: "750W",
      url: "https://mercadolivre.com/sec/def",
    },
    {
      id: "bike-estavel",
      name: "Bike Estável",
      price: 4950,
      energyWh: 720,
      motor: "500W",
      url: "https://mercadolivre.com/sec/ghi",
    },
  ];

  const { nextHistory, deals } = updatePriceHistoryAndDetectDeals(
    products,
    prevHistory,
    { todayIso: "2026-12-11", alertDropPct: 8 },
  );

  assert.equal(deals.length, 1);
  assert.equal(deals[0].product.id, "foston-s09-pro");
  assert.equal(deals[0].isNewMin, true);
  assert.equal(nextHistory["foston-s09-pro"].minPrice, 1750);

  const msg = formatTelegramAlert(deals[0]);
  assert.match(msg, /MENOR PREÇO HISTÓRICO/);
  assert.match(msg, /https:\/\/mercadolivre\.com\/sec\/abc/);
});

test("produtos.js gerado carrega sem erros com catalogMeta, mlId e calc.js", () => {
  const sb = {};
  vm.runInNewContext(
    fs.readFileSync("produtos.js", "utf8") +
      "\nthis.meta=catalogMeta;this.p=products;this.a=accessories;",
    sb,
  );
  assert.ok(sb.p.length > 0, "Expected at least 1 active product");
  assert.ok(sb.a.length > 0, "Expected at least 1 active accessory");
  assert.ok(sb.meta && sb.meta.updatedAt);
  assert.ok(sb.p.filter((x) => x.mlId).length >= 10, "Expected mlId populated on ML products");

  const csb = {};
  vm.runInNewContext(
    fs.readFileSync("calc.js", "utf8") + "\nthis.calcMetrics=calcMetrics;",
    csb,
  );
  for (const item of sb.p) {
    const m = csb.calcMetrics(item, { riderWeight: 75, terrain: "mixed", kwhPrice: 0.85 });
    assert.ok(Number.isFinite(m.realRange) && m.realRange > 0);
  }
});
