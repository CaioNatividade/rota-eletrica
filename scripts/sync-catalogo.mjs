#!/usr/bin/env node
/**
 * Sincroniza o catálogo do Rota Elétrica (produtos.js + cache-buster nos HTMLs)
 * a partir da planilha Google Sheets "Catálogo Rota Elétrica".
 *
 * Modos de leitura:
 *   1. CLI `gsheets` (padrão local):
 *        node scripts/sync-catalogo.mjs
 *   2. Google Sheets API v4 (GitHub Actions com secret GOOGLE_SHEETS_API_KEY):
 *        GOOGLE_SHEETS_API_KEY=... node scripts/sync-catalogo.mjs --source api
 *   3. CSV público (planilha compartilhada como "Qualquer pessoa com o link pode ver"):
 *        node scripts/sync-catalogo.mjs --source public-csv
 *   4. Arquivo JSON local (testes / offline):
 *        node scripts/sync-catalogo.mjs --input caminho/arquivo.json
 *
 * Flags:
 *   --dry-run   Valida e exibe o resumo das alterações sem gravar arquivos.
 *   --no-bump   Não altera a query string ?v= nos arquivos HTML.
 */

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

const DEFAULT_SHEET_ID = "1FAbSXen4J852UcX-But9yDAdb2L0F7g0347OERoFoGk";
const VALID_TYPES = new Set(["Bike elétrica", "Patinete elétrico"]);
const VALID_MODES = new Set(["pas", "throttle", "both"]);
const VALID_CONTRAN = new Set(["bike", "autopropelido", "ciclomotor"]);
const IMAGE_EXTS = [".webp", ".jpg", ".jpeg", ".png"];

const HTML_TARGETS = [
  "index.html",
  "guias/foston-s09-pro-vs-honeywhale-m2-pro.html",
  "guias/melhores-bikes-eletricas-sem-cnh.html",
  "guias/patinete-ou-bike-eletrica-subidas.html",
];

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    noBump: false,
    source: null,
    input: null,
    veiculosFile: null,
    acessoriosFile: null,
    sheetId: process.env.CATALOG_SHEET_ID || DEFAULT_SHEET_ID,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--no-bump") opts.noBump = true;
    else if (arg === "--source") opts.source = argv[++i];
    else if (arg === "--input") opts.input = argv[++i];
    else if (arg === "--veiculos") opts.veiculosFile = argv[++i];
    else if (arg === "--acessorios") opts.acessoriosFile = argv[++i];
    else if (arg === "--sheet-id") opts.sheetId = argv[++i];
  }
  if (!opts.source && !opts.input && !opts.veiculosFile) {
    if (process.env.GOOGLE_SHEETS_API_KEY) opts.source = "api";
    else if (process.env.SHEETS_PUBLIC_CSV === "1") opts.source = "public-csv";
    else opts.source = "gsheets";
  }
  return opts;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

async function fetchTab(opts, tabName, range) {
  if (opts.source === "gsheets") {
    const out = execFileSync(
      "gsheets",
      ["readonly", "read", opts.sheetId, `${tabName}!${range}`, "--json"],
      {
        encoding: "utf8",
        maxBuffer: 10 * 1024 * 1024,
        shell: process.platform === "win32",
      },
    );
    return JSON.parse(out);
  }

  if (opts.source === "api") {
    const key = process.env.GOOGLE_SHEETS_API_KEY;
    if (!key) {
      throw new Error("Variável GOOGLE_SHEETS_API_KEY não definida para --source api.");
    }
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${opts.sheetId}/values/${encodeURIComponent(`${tabName}!${range}`)}?key=${encodeURIComponent(key)}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Erro HTTP ${res.status} ao ler aba ${tabName} via Sheets API.`);
    }
    const json = await res.json();
    return json.values || [];
  }

  if (opts.source === "public-csv") {
    const url = `https://docs.google.com/spreadsheets/d/${opts.sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(
        `Erro HTTP ${res.status} ao ler aba ${tabName} via CSV público. Verifique se a planilha permite leitura via link.`,
      );
    }
    const text = await res.text();
    if (text.trim().startsWith("<!DOCTYPE") || text.trim().startsWith("<html")) {
      throw new Error(
        `A aba ${tabName} retornou HTML em vez de CSV. A planilha precisa estar compartilhada como "Qualquer pessoa com o link pode ver" ou usar GOOGLE_SHEETS_API_KEY.`,
      );
    }
    return parseCsv(text);
  }

  throw new Error(`Fonte desconhecida: ${opts.source}`);
}

function readJsonFile(filePath) {
  return JSON.parse(fs.readFileSync(path.resolve(filePath), "utf8").replace(/^\uFEFF/, ""));
}

async function loadSheetData(opts) {
  if (opts.veiculosFile || opts.acessoriosFile) {
    return {
      veiculos: opts.veiculosFile ? readJsonFile(opts.veiculosFile) : [],
      acessorios: opts.acessoriosFile ? readJsonFile(opts.acessoriosFile) : [],
    };
  }
  if (opts.input) {
    const raw = readJsonFile(opts.input);
    return {
      veiculos: raw.veiculos || [],
      acessorios: raw.acessorios || [],
    };
  }
  const [veiculos, acessorios] = await Promise.all([
    fetchTab(opts, "Veiculos", "A1:AF500"),
    fetchTab(opts, "Acessorios", "A1:I500"),
  ]);
  return { veiculos, acessorios };
}

function rowsToObjects(rows) {
  if (!rows || rows.length < 2) return [];
  const headers = rows[0].map((h) => String(h || "").trim());
  const objects = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((cell) => String(cell ?? "").trim() === "")) continue;
    const obj = { __row: i + 1 };
    headers.forEach((header, colIdx) => {
      if (!header) return;
      obj[header] = row[colIdx] !== undefined ? String(row[colIdx]).trim() : "";
    });
    objects.push(obj);
  }
  return objects;
}

function parseBool(val, defaultVal = false) {
  if (val === undefined || val === null || val === "") return defaultVal;
  const s = String(val).trim().toLowerCase();
  if (["true", "1", "sim", "yes", "verdadeiro"].includes(s)) return true;
  if (["false", "0", "nao", "não", "no", "falso"].includes(s)) return false;
  return defaultVal;
}

function parseNullableBool(val) {
  if (val === undefined || val === null || val === "") return null;
  const s = String(val).trim().toLowerCase();
  if (["true", "1", "sim", "yes", "verdadeiro"].includes(s)) return true;
  if (["false", "0", "nao", "não", "no", "falso"].includes(s)) return false;
  return null;
}

function parseNumber(val) {
  if (val === undefined || val === null || val === "") return null;
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  let s = String(val).trim();
  if (!s) return null;
  // Remove currency symbols and spaces
  s = s.replace(/R\$/gi, "").replace(/\s+/g, "");
  // Handle pt-BR formatting like 5.039,39 or 10,4
  if (s.includes(",") && s.includes(".")) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (s.includes(",")) {
    s = s.replace(",", ".");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function formatPtBrNumber(n) {
  return Number.isInteger(n)
    ? n.toLocaleString("pt-BR")
    : n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

function findLocalImage(id) {
  const imagesDir = path.join(ROOT_DIR, "images");
  if (!fs.existsSync(imagesDir)) return null;
  for (const ext of IMAGE_EXTS) {
    const filename = `${id}${ext}`;
    if (fs.existsSync(path.join(imagesDir, filename))) {
      return `images/${filename}`;
    }
  }
  return null;
}

function buildProducts(rows, errors) {
  const seenIds = new Set();
  const products = [];
  let localImagesCount = 0;

  for (const r of rows) {
    const ctx = `Veiculos linha ${r.__row} (${r.id || r.name || "sem id"})`;
    if (!parseBool(r.ativo, true)) continue;

    const id = r.id;
    if (!id || !/^[a-z0-9-]+$/.test(id)) {
      errors.push(`${ctx}: 'id' inválido (use apenas letras minúsculas, números e hífen).`);
      continue;
    }
    if (seenIds.has(id)) {
      errors.push(`${ctx}: 'id' duplicado '${id}'.`);
      continue;
    }
    seenIds.add(id);

    const name = r.name;
    if (!name) errors.push(`${ctx}: 'name' é obrigatório.`);

    const type = r.type;
    if (!VALID_TYPES.has(type)) {
      errors.push(`${ctx}: 'type' inválido ('${type}'). Use: ${[...VALID_TYPES].join(", ")}.`);
    }

    const price = parseNumber(r.price);
    if (price === null || price <= 0) {
      errors.push(`${ctx}: 'price' inválido ('${r.price}').`);
    }

    const url = r.url;
    if (!url || !/^https?:\/\//i.test(url)) {
      errors.push(`${ctx}: 'url' deve começar com https://.`);
    }

    const range = parseNumber(r.range);
    const voltage = parseNumber(r.voltage);
    const capacity = parseNumber(r.capacity);
    const batteries = parseNumber(r.batteries) ?? 1;
    const motorW = parseNumber(r.motorW);
    const speedKmh = parseNumber(r.speedKmh);
    const weight = parseNumber(r.weight);
    const loadKg = parseNumber(r.loadKg);

    if (range !== null && range <= 0) errors.push(`${ctx}: 'range' inválido.`);
    if (voltage === null || voltage <= 0) errors.push(`${ctx}: 'voltage' inválido.`);
    if (capacity === null || capacity <= 0) errors.push(`${ctx}: 'capacity' inválido.`);
    if (motorW === null || motorW <= 0) errors.push(`${ctx}: 'motorW' inválido.`);
    if (speedKmh === null || speedKmh <= 0) errors.push(`${ctx}: 'speedKmh' inválido.`);

    const mode = r.mode;
    if (!VALID_MODES.has(mode)) {
      errors.push(`${ctx}: 'mode' inválido ('${mode}'). Use: ${[...VALID_MODES].join(", ")}.`);
    }

    const contran = r.contran;
    if (!VALID_CONTRAN.has(contran)) {
      errors.push(`${ctx}: 'contran' inválido ('${contran}'). Use: ${[...VALID_CONTRAN].join(", ")}.`);
    }

    const energyWh =
      voltage && capacity ? Math.round(voltage * capacity * batteries) : 0;
    const energy =
      batteries > 1
        ? `${energyWh.toLocaleString("pt-BR")} Wh (${batteries}x ${voltage}V ${formatPtBrNumber(capacity)}Ah)`
        : `${energyWh.toLocaleString("pt-BR")} Wh`;

    const autonomy = r.autonomy || (range !== null ? `Até ${range} km` : "—");
    const motor = r.motor || `${motorW}W`;
    const speed = r.speed || `${speedKmh} km/h`;

    let weightload = r.weightload;
    if (!weightload) {
      if (weight !== null && loadKg !== null) {
        weightload = `${formatPtBrNumber(weight)} kg / ${loadKg} kg`;
      } else if (weight !== null) {
        weightload = `${formatPtBrNumber(weight)} kg`;
      } else if (loadKg !== null) {
        weightload = `N/I / ${loadKg} kg`;
      } else {
        weightload = "Não informado";
      }
    }

    const fallbackImage =
      r.fallbackImage || (type === "Patinete elétrico" ? "scooter.webp" : "bike.webp");
    const localImage = findLocalImage(id);
    if (localImage) localImagesCount++;

    const product = {
      id,
      name,
      type,
      price,
      range,
      autonomy,
      voltage,
      capacity,
      batteries,
      energyWh,
      energy,
      motorW,
      motor,
      speedKmh,
      speed,
      wheels: r.wheels || "Não informado",
      brakes: r.brakes || "Não informado",
      suspension: r.suspension || "Não informado",
      weight,
      weightload,
      mode,
      contran,
      removable: parseNullableBool(r.removable),
    };

    if (r.coringaTag) {
      product.coringa = true;
      product.coringaTag = r.coringaTag;
    }

    const rating = parseNumber(r.rating);
    if (rating !== null && rating > 0) {
      product.rating = rating;
      if (r.reviews) product.reviews = r.reviews;
    }

    if (r.description) {
      product.description = r.description;
    }

    product.fallbackImage = fallbackImage;

    if (localImage) {
      product.localImage = localImage;
    }
    if (r.imageUrl) {
      product.imageUrl = r.imageUrl;
    }
    if (r.imageSource) {
      product.imageSource = r.imageSource;
    }
    if (r.imageCredit) {
      product.imageCredit = r.imageCredit;
    }

    product.url = url;
    products.push(product);
  }

  return { products, localImagesCount };
}

function buildAccessories(rows, errors) {
  const seenIds = new Set();
  const accessories = [];

  for (const r of rows) {
    const ctx = `Acessorios linha ${r.__row} (${r.id || r.name || "sem id"})`;
    if (!parseBool(r.ativo, true)) continue;

    const id = r.id;
    if (!id || !/^[a-z0-9-]+$/.test(id)) {
      errors.push(`${ctx}: 'id' inválido.`);
      continue;
    }
    if (seenIds.has(id)) {
      errors.push(`${ctx}: 'id' duplicado '${id}'.`);
      continue;
    }
    seenIds.add(id);

    const price = parseNumber(r.price);
    if (price === null || price <= 0) {
      errors.push(`${ctx}: 'price' inválido ('${r.price}').`);
    }
    if (!r.name) errors.push(`${ctx}: 'name' é obrigatório.`);
    if (!r.url || !/^https?:\/\//i.test(r.url)) {
      errors.push(`${ctx}: 'url' deve começar com https://.`);
    }

    accessories.push({
      id,
      name: r.name,
      forType: r.forType || "all",
      forLabel: r.forLabel || "Bikes e Patinetes",
      contranRequired: parseBool(r.contranRequired, false),
      price,
      why: r.why || "",
      url: r.url,
    });
  }

  return accessories;
}

function loadExistingCatalog() {
  const filePath = path.join(ROOT_DIR, "produtos.js");
  if (!fs.existsSync(filePath)) return { products: [], accessories: [] };
  const code = fs.readFileSync(filePath, "utf8");
  const sandbox = {};
  vm.runInNewContext(
    code + "\nthis.__products = products; this.__accessories = accessories;",
    sandbox,
  );
  return {
    products: sandbox.__products || [],
    accessories: sandbox.__accessories || [],
  };
}

function formatProdutosJs(products, accessories) {
  return (
    `// Arquivo gerado automaticamente por scripts/sync-catalogo.mjs\n` +
    `// Fonte: Google Sheets "Catálogo Rota Elétrica"\n\n` +
    `const products = ${JSON.stringify(products, null, 2)};\n\n` +
    `const accessories = ${JSON.stringify(accessories, null, 2)};\n`
  );
}

function computeNextVersion(currentHtml) {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const today = `${y}${m}${d}`;

  const match = currentHtml.match(/produtos\.js\?v=(\d{8})([a-z]?)/);
  if (match && match[1] === today) {
    const suffix = match[2]
      ? String.fromCharCode(match[2].charCodeAt(0) + 1)
      : "a";
    return `${today}${suffix}`;
  }
  return `${today}a`;
}

function bumpCacheBusters() {
  const indexPath = path.join(ROOT_DIR, "index.html");
  const nextVer = computeNextVersion(fs.readFileSync(indexPath, "utf8"));
  let updatedFiles = 0;

  for (const relPath of HTML_TARGETS) {
    const fullPath = path.join(ROOT_DIR, relPath);
    if (!fs.existsSync(fullPath)) continue;
    const before = fs.readFileSync(fullPath, "utf8");
    const after = before.replace(
      /(produtos\.js\?v=)[^"']+/g,
      `$1${nextVer}`,
    );
    if (after !== before) {
      fs.writeFileSync(fullPath, after, "utf8");
      updatedFiles++;
    }
  }
  return { nextVer, updatedFiles };
}

function printDiffSummary(prev, next) {
  const prevMap = new Map(prev.products.map((p) => [p.id, p]));
  const nextMap = new Map(next.products.map((p) => [p.id, p]));

  const added = next.products.filter((p) => !prevMap.has(p.id));
  const removed = prev.products.filter((p) => !nextMap.has(p.id));
  const priceChanged = next.products.filter((p) => {
    const old = prevMap.get(p.id);
    return old && old.price !== p.price;
  });

  console.log(`Veículos ativos: ${next.products.length} (antes: ${prev.products.length})`);
  console.log(`Acessórios ativos: ${next.accessories.length} (antes: ${prev.accessories.length})`);
  if (added.length) console.log(`  + Adicionados: ${added.map((p) => p.id).join(", ")}`);
  if (removed.length) console.log(`  - Removidos/pausados: ${removed.map((p) => p.id).join(", ")}`);
  if (priceChanged.length) {
    console.log("  ~ Preços alterados:");
    for (const p of priceChanged) {
      console.log(`      ${p.id}: R$ ${prevMap.get(p.id).price} -> R$ ${p.price}`);
    }
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  console.log(
    `Lendo catálogo (fonte: ${opts.veiculosFile ? "arquivos locais" : opts.input || opts.source})...`,
  );

  const raw = await loadSheetData(opts);
  const errors = [];

  const { products, localImagesCount } = buildProducts(
    rowsToObjects(raw.veiculos),
    errors,
  );
  const accessories = buildAccessories(rowsToObjects(raw.acessorios), errors);

  if (errors.length) {
    console.error("\nErros de validação encontrados:");
    for (const err of errors) console.error(`  - ${err}`);
    process.exit(1);
  }

  const prev = loadExistingCatalog();
  printDiffSummary(prev, { products, accessories });
  console.log(`Imagens locais detectadas em images/: ${localImagesCount}`);

  const nextContent = formatProdutosJs(products, accessories);
  const outPath = path.join(ROOT_DIR, "produtos.js");
  const prevContent = fs.existsSync(outPath) ? fs.readFileSync(outPath, "utf8") : "";

  if (opts.dryRun) {
    console.log("\n[dry-run] Validação OK. Nenhum arquivo foi modificado.");
    return;
  }

  if (nextContent === prevContent) {
    console.log("\nprodutos.js já está atualizado. Nenhuma alteração necessária.");
    return;
  }

  fs.writeFileSync(outPath, nextContent, "utf8");
  console.log(`\nprodutos.js atualizado com sucesso.`);

  if (!opts.noBump) {
    const { nextVer, updatedFiles } = bumpCacheBusters();
    console.log(`Cache-buster atualizado para ?v=${nextVer} em ${updatedFiles} arquivo(s) HTML.`);
  }
}

main().catch((err) => {
  console.error("Falha na sincronização:", err.message || err);
  process.exit(1);
});
