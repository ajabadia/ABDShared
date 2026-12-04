#!/usr/bin/env node
/**
 * webviewAssetsGate.mjs — Gates del Bloque 7 de `ROADMAP.md`.
 *
 * `assets`  (T7.3/T7.4): recorre las referencias locales del WebUI empaquetado
 *          (`index.html`, `url(...)` de los CSS e imports de los JS) y falla si
 *          alguna no resuelve contra el `originalFilenames[]` que genero
 *          `juce_add_binary_data`, si el MIME no esta cerrado, o si reaparece
 *          `.replace("-", "_")` en la resolucion (juceaide NO sustituye el guion:
 *          genera `index-C2x_3E2Q.js`). Avisa si el catalogo compilado no cubre la UI
 *          de `dist` (catalogo viejo -> 404 fantasma; reconstruye WebUIAssets).
 * `effects` (T7.6): comprueba `migrados + locales == 56` entre el catalogo y
 *          los `case` reales de `FXSlot::createEffect`, y que cada envoltorio
 *          de `ABDEep/Source/DSP/FX` llame a un motor `abd::dsp` desde su
 *          `process()` (ver `effectsWrapperDelegation.mjs`).
 *
 * Uso:
 *   node webviewAssetsGate.mjs assets --dist <WebUI/dist> --catalog <JuceLibraryCode|BinaryData1.cpp>
 *   node webviewAssetsGate.mjs effects [--shared <ABDShared>] [--eepp <ABDEep>]
 *   node webviewAssetsGate.mjs assets --providers <a.cpp,b.cpp>   (solo el chequeo estatico)
 */

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, extname, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkEffectsWrapperDelegation } from "./effectsWrapperDelegation.mjs";

// S11.8: tipos MIME cerrados. Un recurso servido con octet-stream bloquea el
// modulo ES en WebView2 aunque el fichero exista.
const MIME = new Map(Object.entries({
  ".html": "text/html", ".js": "application/javascript", ".mjs": "application/javascript",
  ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp",
  ".avif": "image/avif", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf",
  ".wasm": "application/wasm", ".json": "application/json", ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
}));

const FAIL = [];
const fail = (msg) => { FAIL.push(msg); console.log(`FAIL  ${msg}`); };
const ok = (msg) => console.log(`ok    ${msg}`);

function argv(list) {
  const out = { _: [] };
  for (let i = 0; i < list.length; i++) {
    if (!list[i].startsWith("--")) { out._.push(list[i]); continue; }
    out[list[i].slice(2)] = list[i + 1] && !list[i + 1].startsWith("--") ? list[++i] : true;
  }
  return out;
}

const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

/** `originalFilenames[]` tal cual lo emitio juceaide (junto a namedResourceList). */
function readOriginals(catalog) {
  if (!catalog || !existsSync(catalog)) return null;
  const isDir = statSync(catalog).isDirectory();
  const root = isDir && /JuceLibraryCode$/i.test(catalog) ? catalog : join(catalog, "JuceLibraryCode");
  const files = isDir ? walk(root).filter((f) => f.endsWith(".cpp")) : [catalog];
  const names = [];
  for (const f of files) {
    const m = readFileSync(f, "utf8").match(/originalFilenames\[\]\s*=\s*\{([\s\S]*?)\};/);
    if (m) for (const s of m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)) names.push(s[1]);
  }
  return names;
}

// Solo rutas de recurso reales: descarta plantillas JS (`${i.name}`), expresiones y
// URLs con esquema. Sin esto, un `from "..."` dentro de un template literal generaria
// un 404 fantasma.
const PATHLIKE = /^[\w./~%+@-]+$/;
const isLocal = (r) => r && PATHLIKE.test(r) && !/^(?:[a-z]+:|\/\/|#|data:|blob:)/i.test(r);

/** Resuelve `ref` respecto del fichero que la cita y devuelve la ruta dentro del bundle. */
function norm(ref, from) {
  const clean = decodeURIComponent(ref.split(/[?#]/)[0]).replace(/\\/g, "/");
  if (clean.startsWith("/")) return clean.slice(1);
  const parts = (from ? from.split("/").slice(0, -1) : []).concat(clean.split("/"));
  const out = [];
  for (const p of parts) {
    if (p === "..") out.pop();
    else if (p !== "." && p !== "") out.push(p);
  }
  return out.join("/");
}

function collectRefs(dist) {
  const refs = new Map(); // ref -> fichero que la cita
  const add = (ref, from) => {
    if (!isLocal(ref)) return;
    const n = norm(ref, from);
    if (n && !refs.has(n)) refs.set(n, from);
  };
  for (const file of walk(dist)) {
    const ext = extname(file).toLowerCase();
    const rel = file.slice(dist.length + 1).replace(/\\/g, "/");
    if (![".html", ".htm", ".css", ".js", ".mjs"].includes(ext)) continue;
    const text = readFileSync(file, "utf8");
    if (ext === ".html" || ext === ".htm") {
      for (const m of text.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)) add(m[1], rel);
      for (const m of text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi))
        for (const i of m[1].matchAll(/(?:import|from)\s*["']([^"']+)["']/g)) add(i[1], rel);
    } else if (ext === ".css") {
      for (const m of text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)) add(m[1], rel);
    } else {
      // Solo rutas del bundle: un especificador bare (`import Dexie from 'dexie'`)
      // lo resuelve el <script type="importmap"> del HTML y no es un fichero del
      // catalogo. Sin este filtro, el `from 'ar'` de un comentario de jszip
      // generaba un 404 fantasma.
      const addJsRef = (spec) => { if (spec.includes("/") || /\.[a-z0-9]{1,8}$/i.test(spec)) add(spec, rel); };
      for (const m of text.matchAll(/(?:import|from)\s*\(?\s*["']([^"']+)["']/g)) addJsRef(m[1]);
      for (const m of text.matchAll(/new\s+URL\(\s*["']([^"']+)["']\s*,\s*import\.meta\.url/g)) addJsRef(m[1]);
    }
  }
  return refs;
}

function checkProviders(list) {
  if (!list) return;
  for (const file of list.split(",").map((s) => s.trim()).filter(Boolean)) {
    if (!existsSync(file)) { fail(`provider inexistente: ${file}`); continue; }
    readFileSync(file, "utf8").split(/\r?\n/).forEach((line, i) => {
      if (/\.replace\(\s*"-"\s*,\s*"_"\s*\)/.test(line))
        fail(`S11.7 .replace("-", "_") en ${file}:${i + 1}`);
    });
  }
  ok("proveedores sin .replace(\"-\", \"_\")");
}

// S11.12: catalogo viejo = 404 fantasma aunque el fichero exista en `dist`; `banks/` (payload) y `abdbank/` (subconjunto delegado) no se embeben y se excluyen.
const UI_EXT = new Set(".html .htm .css .js .mjs .json .webmanifest .wasm .png .webp .avif .jpg .jpeg .gif .svg .ico .woff .woff2 .ttf .otf".split(" "));
function checkCatalogFreshness(dist, lower) {
  const have = new Set(lower);
  const stale = walk(dist).filter((f) => UI_EXT.has(extname(f).toLowerCase()))
    .map((f) => f.slice(dist.length + 1).replace(/\\/g, "/").toLowerCase())
    .filter((rel) => !/^(banks|abdbank)\//.test(rel) && !have.has(rel) && !have.has(rel.split("/").pop()));
  if (!stale.length) return ok(`catalogo al dia: ${lower.length} recursos cubren la UI de dist`);
  fail(`catalogo desfasado: ${stale.length} fichero(s) de dist sin entrada en originalFilenames[] (p.ej. ${stale.slice(0, 3).join(", ")}); reconstruye el target WebUIAssets antes del gate`);
}

function runAssets(a) {
  checkProviders(a.providers);
  if (a.dist) {
    const dist = resolve(a.dist);
    if (!existsSync(dist)) { fail(`dist inexistente: ${dist}`); return; }
    const originals = readOriginals(a.catalog ? resolve(a.catalog) : null);
    if (!originals || originals.length === 0) { fail("sin originalFilenames[]: pasa --catalog"); return; }
    const lower = originals.map((o) => o.replace(/\\/g, "/").toLowerCase());
    const refs = collectRefs(dist);
    let missing = 0;
    for (const [ref, from] of refs) {
      if (/^juce(\.min)?\.js$/i.test(ref.split("/").pop())) continue; // lo sirve JUCE
      const base = ref.toLowerCase().split("/").pop();
      const hit = lower.some((o) => o === ref.toLowerCase() || o.split("/").pop() === base);
      if (!hit) { fail(`404 ${ref} (citado en ${from})`); missing++; }
      else if (!MIME.has(extname(ref).toLowerCase())) fail(`MIME no cerrado para ${ref}`);
    }
    if (!lower.includes("index.html")) fail("index.html no esta en originalFilenames del catalogo");
    checkCatalogFreshness(dist, lower);
    ok(`dist=${dist} referencias=${refs.size} 404=${missing} catalog=${originals.length}`);
  }
}

const CASES = /^\s*case\s+(\d+)\s*:/gm;

function runEffects(a) {
  const shared = a.shared || resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
  const eepp = a.eepp || resolve(shared, "..", "ABDEep");
  const catalog = join(shared, "Docs/dsp/EFECTOS_CATALOGO_EMULACION.md");
  const factory = join(eepp, "Source/DSP/FX/FXSlot_Factory.cpp");
  if (!existsSync(catalog) || !existsSync(factory)) { fail(`faltan ${catalog} o ${factory}`); return; }
  const rows = [...readFileSync(catalog, "utf8").matchAll(/^\|\s*\*\*(\d+)\*\*\s*\|([^\n]*)$/gm)]
    .map((m) => ({ id: Number(m[1]), migrated: /✅/.test(m[2]), local: /🔒/.test(m[2]), candidate: /🎯/.test(m[2]) }));
  const cases = [...readFileSync(factory, "utf8").matchAll(CASES)].map((m) => Number(m[1]));
  const migrated = rows.filter((r) => r.migrated).length;
  const local = rows.filter((r) => r.local).length;
  const pending = rows.filter((r) => r.candidate).length;
  if (rows.length !== 56) fail(`catalogo: ${rows.length} filas (esperado 56)`);
  if (migrated + local !== 56) fail(`gate migrados+locales=${migrated + local} (esperado 56)`);
  if (pending !== 0) fail(`catalogo: ${pending} filas aun en 🎯`);
  if (new Set(cases).size !== 56) fail(`FXSlot::createEffect: ${new Set(cases).size} tipos (esperado 56)`);
  const diff = rows.map((r) => r.id).filter((id) => !cases.includes(id));
  const extra = cases.filter((c) => !rows.some((r) => r.id === c));
  if (diff.length) fail(`catalogo sin case: ${diff.join(",")}`);
  if (extra.length) fail(`case sin fila: ${extra.join(",")}`);
  ok(`catalogo filas=${rows.length} migrados=${migrated} locales=${local} casos=${new Set(cases).size}`);
  checkEffectsWrapperDelegation(join(eepp, "Source/DSP/FX"), { fail, ok });
}

const a = argv(process.argv.slice(2));
const cmd = a._[0];
if (cmd === "assets") runAssets(a);
else if (cmd === "effects") runEffects(a);
else { console.log("uso: node webviewAssetsGate.mjs assets|effects [opciones]"); process.exit(2); }
if (FAIL.length) { console.log(`\n${FAIL.length} fallo(s)`); process.exit(1); }
console.log("\nPASS");
