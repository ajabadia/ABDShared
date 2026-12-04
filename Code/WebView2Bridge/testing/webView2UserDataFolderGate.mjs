#!/usr/bin/env node
/**
 * webView2UserDataFolderGate.mjs — Gate de la carpeta de datos de WebView2 (S11.3).
 *
 * La carpeta por proceso vive en UN solo sitio: `abd::webview2::webView2UserDataFolder`
 * (`Code/WebView2Bridge/WebView2UserDataFolder.h`). Este gate impide que la
 * consolidación se deshaga con la próxima copia:
 *
 *  1. `helper local`      — un proyecto (fuera de `Code/WebView2Bridge`) declara
 *                           su propia función de carpeta por PID
 *                           (`getAndPrepareWebView2UserDataFolder`,
 *                           `cz101WebView2UserDataFolder`, ...).
 *  2. `base reinventada`  — un proyecto lee `WEBVIEW2_USER_DATA_FOLDER` o arma
 *                           la ruta bajo `userApplicationDataDirectory` a mano.
 *  3. `PID a mano`        — un proyecto combina `GetCurrentProcessId()` con una
 *                           carpeta de datos en vez de delegar en el helper.
 *  4. `sin calificar`     — `webView2UserDataFolder(` sin `abd::webview2::`
 *                           delante (se puede tapar con un helper local o un
 *                           `using`).
 *
 * Sale con 1 si hay cualquier fallo, con 2 si no se escanea ningún proyecto
 * (un verde sobre un árbol vacío no vale nada) y con 0 si todo pasa.
 *
 * Uso (desde el workspace que contiene los proyectos y `ABDShared`):
 *   node ABDShared/Code/WebView2Bridge/testing/webView2UserDataFolderGate.mjs --root .
 *   node .../webView2UserDataFolderGate.mjs --root . --label workspace
 *   node .../webView2UserDataFolderGate.mjs --root ABDShared --shared ABDShared
 *        (modo de un solo repo, el que corre el CI de ABDShared)
 */

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, extname, resolve, dirname, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
/** Raíz por defecto de ABDShared (`...\ABDShared\Code\WebView2Bridge\testing`). */
export const SHARED_DEFAULT = resolve(HERE, "..", "..", "..");

const BRIDGE_REL = join("Code", "WebView2Bridge");
const HEADER_NAME = "WebView2UserDataFolder.h";
const SHARED_INCLUDE = "WebView2Bridge/WebView2UserDataFolder.h";
const SHARED_QUALIFIED = /\babd::webview2::webView2UserDataFolder\s*\(/;
const SHARED_CALL = /\babd::webview2::webView2UserDataFolder\s*\(/g;

const SKIP_DIRS = new Set([
  "node_modules", ".git", ".vs", ".claude", "JUCE", "juce", "Modules", "modules",
  "ThirdParty", "third_party", "ThirdPartyCode", "ExternalDependencies",
  "_Deprecados", "_Deprecados_", "_backups", "_RESOURCES", "scratch", "out", "Out",
  // Fallback legacy de ABDShared: su `Code/WebView2Bridge` es una copia entera
  // del canónico, no un proyecto que deba consumirlo.
  "ABDSharedCode",
]);
const isSkipDir = (name) => SKIP_DIRS.has(name) || /^build/i.test(name);

const SOURCE_EXT = new Set([".h", ".hpp", ".hxx", ".cpp", ".cxx", ".cc", ".mm", ".m"]);
const MAX_BYTES = 4 * 1024 * 1024;

/** Quita comentarios: un helper citado en un comentario no es código. */
const stripComments = (text) => text
  .replace(/\/\*[\s\S]*?\*\//g, " ")
  .replace(/(^|[^:])\/\/[^\n]*/g, "$1");

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith("--")) { args._.push(argv[i]); continue; }
    args[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
  }
  return args;
}

/**
 * Escanea un workspace sin ejecutar el proceso de salida.
 *
 * @param {{root?: string, shared?: string}} options
 * @returns {{ok: boolean, findings: Array<{project: string, file: string, rule: string, detail: string}>,
 *            projects: Array<{project: string, calls: number, declarations: number}>, scanned: number}}
 */
export function scanWorkspace({ root, shared = SHARED_DEFAULT, sharedOnly = false } = {}) {
  const sharedRoot = resolve(shared ?? SHARED_DEFAULT);
  const workspace = resolve(root ?? dirname(sharedRoot));
  const findings = [];
  const stats = new Map();
  const add = (project, file, rule, detail) => findings.push({ project, file, rule, detail });

  const header = join(sharedRoot, BRIDGE_REL, HEADER_NAME);
  if (!existsSync(header)) {
    add("(gate)", header, "helper compartido ausente", `no existe ${HEADER_NAME}`);
  } else if (!/inline\s+juce::File\s+webView2UserDataFolder\s*\(/.test(readFileSync(header, "utf8"))) {
    add("(gate)", header, "helper compartido sin declaracion",
      "no declara `inline juce::File webView2UserDataFolder(const juce::String&)`");
  }

  const bridge = resolve(sharedRoot, BRIDGE_REL);
  let scanned = 0;

  const bump = (project, field) => {
    const entry = stats.get(project) ?? { project, calls: 0, declarations: 0 };
    entry[field] += 1;
    stats.set(project, entry);
  };

  const checkFile = (file, raw) => {
    const rel = file.slice(workspace.length + 1).split(sep).join("/");
    const project = rel.includes("/") ? rel.split("/")[0] : "(raíz)";
    const code = stripComments(raw);
    scanned += 1;

    const calls = (code.match(SHARED_CALL) ?? []).length;
    // Cuenta por archivo: si el proyecto tiene N ficheros, basta con que uno
    // llame al helper; `declarations` es el contador de copias locales.
    if (calls > 0) {
      bump(project, "calls");
      return calls;
    }

    // 1. Declaración local, aunque se llame distinto: un nombre de función que
    //    mezcle `webview` con `user-data`/`folder`. `withUserDataFolder(...)`
    //    (setter de JUCE) u `openDataFolder(...)` no son candidatos.
    const seen = new Set();
    for (const match of code.matchAll(/([A-Za-z_][\w:]*)\s*\(/g)) {
      const name = match[1];
      if (name === "abd::webview2::webView2UserDataFolder") continue;
      const flat = name.replace(/::/g, "").toLowerCase();
      if (!/web.?view/.test(flat)) continue;
      if (!/(user_?data|userdata|udf|profile.?data)/.test(flat)) continue;
      const key = `${name}:${flat}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (flat === "webview2userdatafolder") {
        add(project, rel, "sin calificar",
          `llama \`${name}(...)\` sin \`abd::webview2::\`: puede tapar el helper compartido`);
      } else {
        add(project, rel, "helper local",
          `declara \`${name}(...)\` fuera de \`Code/WebView2Bridge\`; delega en el helper compartido`);
        bump(project, "declarations");
      }
    }

    // 2. La base del helper (variable de entorno o userApplicationDataDirectory)
    //    reinventada fuera de ABDShared.
    if (/WEBVIEW2_USER_DATA_FOLDER/.test(code)) {
      add(project, rel, "base reinventada",
        "lee `WEBVIEW2_USER_DATA_FOLDER` fuera del helper; el override vive en uno solo");
    }
    if (/userApplicationDataDirectory/.test(code) && /getChildFile\s*\(\s*["']WebView2["']/.test(code)) {
      add(project, rel, "base reinventada",
        "arma la ruta `.../ABDSynths/<producto>/WebView2` a mano en vez de llamar al helper");
    }

    // 3. Aislamiento por PID recalculado en el proyecto.
    if (/(?:GetCurrentProcessId|getCurrentProcessId)\s*\(/.test(code) && /user_?data.?folder/i.test(code)) {
      add(project, rel, "PID a mano",
        "calcula la carpeta con `GetCurrentProcessId()` fuera del helper compartido");
    }
    return 0;
  };

  const walk = (dir, depth) => {
    if (depth > 14) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!isSkipDir(entry.name)) walk(full, depth + 1);
        continue;
      }
      if (!entry.isFile() || !SOURCE_EXT.has(extname(entry.name).toLowerCase())) continue;
      if (full.startsWith(bridge + sep)) continue; // el dueño del helper
      let size = 0;
      try {
        size = statSync(full).size;
      } catch {
        continue;
      }
      if (size > MAX_BYTES) continue;
      let text;
      try {
        text = readFileSync(full, "utf8");
      } catch {
        continue;
      }
      checkFile(full, text);
    }
  };

  walk(workspace, 0);

  // Un verde sobre un árbol sin proyectos no demuestra nada: el escaneo tiene
  // que haber visto al menos un consumidor real del helper. En modo
  // `--shared-only` (CI de ABDShared, que no lleva los proyectos al lado) solo
  // se vigila el dueño del helper: cabecera presente y ni una copia local.
  const consumers = [...stats.values()].filter((s) => s.calls > 0);
  if (scanned === 0) {
    add("(gate)", workspace, "escaneo vacío",
      `no escaneé ninguna fuente C++; ¿es la raíz correcta? pasa --root <workspace> (raíz: ${workspace})`);
  } else if (!sharedOnly && consumers.length === 0) {
    add("(gate)", workspace, "escaneo vacío",
      "no encontré ningún proyecto que llame al helper; ¿es la raíz correcta? pasa --root <workspace>");
  }

  return {
    ok: findings.length === 0,
    findings,
    projects: [...stats.values()].sort((a, b) => a.project.localeCompare(b.project)),
    scanned,
  };
}

const isDirectRun = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (isDirectRun) {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log("uso: node webView2UserDataFolderGate.mjs [--root <workspace>] [--shared <ABDShared>] [--label <nombre>] [--shared-only]");
    console.log("  --shared-only  vigila solo ABDShared (CI del repo, sin proyectos hermanos al lado)");
    process.exit(0);
  }
  const sharedRoot = args.shared && args.shared !== true ? resolve(args.shared) : SHARED_DEFAULT;
  const root = args.root && args.root !== true ? resolve(args.root) : dirname(sharedRoot);
  const label = typeof args.label === "string" ? args.label : root === sharedRoot ? "ABDShared" : root.split(sep).pop();
  const sharedOnly = args["shared-only"] === true;

  console.log(`[gate webview2] ${label}: escaneando ${root}`);
  const result = scanWorkspace({ root, shared: sharedRoot, sharedOnly });

  for (const entry of result.projects) {
    const state = entry.calls > 0 ? "ok" : "sin uso";
    console.log(`  ${state.padEnd(8)} ${entry.project}: ${entry.calls} llamada(s) al helper, ${entry.declarations} copia(s) local(es)`);
  }
  for (const finding of result.findings) {
    console.log(`FAIL  ${finding.file}: ${finding.rule} — ${finding.detail}`);
  }
  console.log(`[gate webview2] ${result.scanned} fuentes C++ escaneadas, ${result.findings.length} fallo(s)`);
  if (!result.ok) process.exit(1);
  console.log("[gate webview2] PASS");
}
