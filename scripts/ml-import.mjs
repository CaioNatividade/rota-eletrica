#!/usr/bin/env node
/**
 * Pré-cadastro rápido de produtos a partir de um ID ou URL do Mercado Livre.
 *
 * Uso:
 *   node scripts/ml-import.mjs MLB5274960535
 *   node scripts/ml-import.mjs "https://www.mercadolivre.com.br/.../p/MLB23525587"
 *
 * Credenciais opcionais (recomendadas):
 *   ML_ACCESS_TOKEN ou ML_CLIENT_ID + ML_CLIENT_SECRET (+ ML_REFRESH_TOKEN)
 */

import {
  getMlAccessToken,
  fetchMlSnapshot,
  parseMlIdentifier,
} from "./ml-api.mjs";

function slugify(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function findAttr(attrs, patterns) {
  for (const attr of attrs || []) {
    const key = `${attr.id || ""} ${attr.name || ""}`.toLowerCase();
    if (patterns.some((re) => re.test(key)) && attr.value_name) {
      return String(attr.value_name).trim();
    }
  }
  return "";
}

function extractFirstNumber(str) {
  const m = String(str || "").match(/(\d+(?:[.,]\d+)?)/);
  return m ? m[1].replace(",", ".") : "";
}

async function main() {
  const rawArg = process.argv[2];
  if (!rawArg) {
    console.error("Uso: node scripts/ml-import.mjs <MLB_ID ou URL>");
    process.exit(1);
  }

  const parsed = parseMlIdentifier(rawArg);
  if (!parsed) {
    console.error(`Não foi possível identificar um código MLB em: ${rawArg}`);
    process.exit(1);
  }

  const auth = await getMlAccessToken(process.env);
  if (!auth) {
    console.warn(
      "Aviso: nenhuma credencial ML configurada (ML_CLIENT_ID/ML_CLIENT_SECRET). Tentando leitura sem token...",
    );
  }

  const snap = await fetchMlSnapshot(rawArg, auth?.accessToken || null);
  if (!snap || snap.errorStatus) {
    console.error(
      `Falha ao consultar ${parsed.id} na API do ML (HTTP ${snap?.errorStatus || "erro"}). Configure ML_CLIENT_ID e ML_CLIENT_SECRET.`,
    );
    process.exit(1);
  }

  const mlIdFormatted = parsed.kind === "product" ? `p:${parsed.id}` : parsed.id;
  const attrs = snap.attributes || [];
  const motorRaw = findAttr(attrs, [/power|pot[eê]ncia|motor/]);
  const voltRaw = findAttr(attrs, [/voltage|tens[aã]o|voltagem/]);
  const capRaw = findAttr(attrs, [/capacity|capacidade|amper/]);
  const speedRaw = findAttr(attrs, [/max.*speed|velocidade/]);
  const rangeRaw = findAttr(attrs, [/autonom|alcance|range/]);
  const weightRaw = findAttr(attrs, [/^weight$|^peso$/]);
  const loadRaw = findAttr(attrs, [/max.*weight|peso.*m[aá]x|carga/]);
  const wheelRaw = findAttr(attrs, [/wheel|aro|roda|pneu/]);
  const brakeRaw = findAttr(attrs, [/brake|freio/]);

  const isScooter = /patinete|scooter/i.test(snap.title || "");
  const type = isScooter ? "Patinete elétrico" : "Bike elétrica";

  const summary = {
    id: slugify(snap.title || parsed.id),
    name: snap.title || "",
    type,
    price: snap.price ?? "",
    originalPrice: snap.originalPrice ?? "",
    available: snap.available,
    mlId: mlIdFormatted,
    range: extractFirstNumber(rangeRaw),
    voltage: extractFirstNumber(voltRaw),
    capacity: extractFirstNumber(capRaw),
    motorW: extractFirstNumber(motorRaw),
    speedKmh: extractFirstNumber(speedRaw),
    weight: extractFirstNumber(weightRaw),
    loadKg: extractFirstNumber(loadRaw),
    wheels: wheelRaw,
    brakes: brakeRaw,
    imageUrl: snap.imageUrl || "",
    rating: snap.rating ?? "",
    reviews: snap.reviews ?? "",
  };

  console.log("\n=== Dados extraídos do Mercado Livre ===");
  console.log(JSON.stringify(summary, null, 2));

  console.log("\n=== Linha pronta (TSV) para colar na aba Veiculos ===");
  const cols = [
    summary.id,
    "TRUE",
    summary.name,
    summary.type,
    summary.price,
    "COLE_SEU_LINK_AFILIADO_AQUI",
    summary.range,
    summary.voltage,
    summary.capacity,
    "1",
    summary.motorW,
    summary.speedKmh,
    summary.weight,
    summary.wheels,
    summary.brakes,
    "",
    "",
    isScooter ? "throttle" : "both",
    "autopropelido",
    "",
    "",
    "",
    "",
    "",
    isScooter ? "scooter.webp" : "bike.webp",
    summary.loadKg,
    "",
    summary.imageUrl,
    "",
    "",
    summary.rating,
    summary.reviews,
    summary.mlId,
  ];
  console.log(cols.join("\t"));
}

main().catch((err) => {
  console.error("Erro:", err.message || err);
  process.exit(1);
});
