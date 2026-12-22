#!/usr/bin/env node
/**
 * @file security_scan.mjs
 * @brief Auditor estático XSS sobre WebUI JS/TS: detecta interpolaciones dinámicas sin escapar en sinks DOM.
 *
 * QUE CUBRE POR DEFECTO: el FUENTE (`WebUI/**`, sin `node_modules` ni `dist`), que
 * es donde se escribe el fallo y donde la regla puede señalar una linea.
 *
 * `--include-dist` mete ademas el bundle compilado (`WebUI/dist`). Ahi se aplica
 * `auditBundledSource`, que parte por sentencias porque el bundle mete cientos de
 * miles de caracteres en una linea y las guardas de `auditSource` (una por linea)
 * darian falsos positivos y falsos negativos a la vez. Lo que el bundle aporta y
 * el fuente no tiene: el codigo de las DEPENDENCIAS tal como sale empaquetado.
 *
 * QUE SE QUEDA FUERA, con o sin la bandera: CSS y HTML (`dist/index.html`, las
 * hojas), que no son JS y tienen sus propios vectores; el worklet binario
 * (`.wasm`), que no es texto; y el codigo de `node_modules` que NO llega al
 * bundle. La regla es heuristica: reconoce los nombres de dato conocidos
 * (name, title, label, author, bankName, fileName, rawHtml...) en un sumidero,
 * asi que una interpolacion con un nombre nuevo no la ve nadie.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { isCliMain } from '../lib/cliUtils.mjs';

export const DEFAULT_FORBIDDEN_INTERPOLATIONS = [
  /\$\{[^}]*\.(name|title|label|author|bankName|fileName)[^}]*\}/,
  /\$\{(newName|bankName|searchTerm|userInput|rawHtml)[^}]*\}/,
  /\+\s*(patch|preset|presetData|bank)\.(name|title)/,
];

const SINK_RE = /(innerHTML|insertAdjacentHTML|outerHTML|lcdSafeUpdate)/;
const SAFE_ASSIGN_RE = /innerText|textContent/;
const ESCAPED_LINE_RE = /escapeHtml|_escapeHtml|escHtml|escAttr|escText/;

export function auditSource(src, extraPatterns = []) {
  const patterns = [...DEFAULT_FORBIDDEN_INTERPOLATIONS, ...extraPatterns];
  const violations = [];
  const lines = String(src ?? '').split(/\r?\n/);

  for (let i = 0; i < lines.length; ++i) {
    const line = lines[i];
    if (!SINK_RE.test(line)) continue;
    if (SAFE_ASSIGN_RE.test(line)) continue;
    if (ESCAPED_LINE_RE.test(line)) continue;

    for (const pat of patterns) {
      if (pat.test(line)) {
        violations.push({
          line: i + 1,
          code: 'UNESCAPED_DATA_IN_SINK',
          pattern: String(pat),
          text: line.trim(),
        });
        break;
      }
    }
  }
  return violations;
}

/**
 * El mismo auditor, sobre un fichero MINIFICADO (un bundle).
 *
 * POR QUE NO VALE `auditSource` TAL CUAL. Las reglas de arriba miran UNA LINEA y
 * descartan la linea entera si ve `textContent` o un escapador: en un fuente
 * formateado eso es una guarda razonable, pero un bundle mete cientos de miles
 * de caracteres en una sola linea. Ahi "la linea" mezcla el sumidero de un
 * componente con la guarda de otro, y salen dos errores opuestos: un fallo real
 * tapado por un `textContent` que esta 90 KB mas alla, y hallazgos falsos porque
 * el `${...}` que casa esta lejisimos del `innerHTML` que casa. Medido en
 * `dist/assets/index-*.js`: 4 hallazgos por linea y 0 al partir por sentencias.
 *
 * Se parte por `;` y `}` (y no por `,`, para no trocear las listas de
 * argumentos) y se aplica la MISMA lista de patrones a cada trozo. No se
 * reporta linea, que en un bundle no significa nada: se reporta el desplazamiento
 * en caracteres desde el principio del fichero.
 */
export function auditBundledSource(src, extraPatterns = []) {
  const text = String(src ?? '');
  const violations = [];
  let offset = 0;

  for (const chunk of text.split(/(?<=[;}])/)) {
    // La sentencia cortada se queda a medias (`...${u.name` sin el `}` de
    // cierre), asi que el texto del hallazgo lleva 40 caracteres de contexto:
    // sin ellos el mensaje parece otra cosa y no se puede buscar en el fuente.
    const contexto = text.slice(offset, offset + chunk.length + 40).trim();

    for (const v of auditSource(chunk, extraPatterns)) {
      violations.push({ offset: offset + (v.offset ?? 0), code: v.code, pattern: v.pattern, text: contexto });
    }
    offset += chunk.length;
  }

  return violations;
}

/** Un fichero es un bundle si alguna linea pasa de 5000 caracteres. */
export function pareceBundle(src) {
  return String(src ?? '').split(String.fromCharCode(10)).some((line) => line.length > 5000);
}


export function auditFile(filePath, extraPatterns = []) {
  const src = fs.readFileSync(filePath, 'utf8');
  const audit = pareceBundle(src) ? auditBundledSource : auditSource;
  return audit(src, extraPatterns).map((v) => ({ file: filePath, ...v }));
}

export function scanDir(dirPath, { extensions = ['.js', '.mjs', '.ts'], extraPatterns = [], includeDist = false } = {}) {
  const findings = [];
  if (!dirPath || !fs.existsSync(dirPath)) return findings;

  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      // `dist` es el bundle COMPILADO y no se versiona: por defecto queda fuera
      // (escanea el fuente, que es donde se escribe el fallo). `--include-dist`
      // lo mete con `auditBundledSource`, que es lo unico que se puede leer ahi.
      if (entry.name === 'dist' && !includeDist) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && extensions.some((ext) => entry.name.endsWith(ext))) {
        findings.push(...auditFile(full, extraPatterns));
      }
    }
  };
  walk(dirPath);
  return findings;
}

export function parseSecurityArgs(argv) {
  const out = { targetDir: process.cwd(), jsonMode: false, includeDist: false, help: false };
  for (let i = 0; i < argv.length; ++i) {
    const a = argv[i];
    if (a === '--help' || a === '-h') out.help = true;
    else if ((a === '--dir' || a === '--root') && argv[i + 1]) out.targetDir = path.resolve(argv[++i]);
    else if (a === '--json') out.jsonMode = true;
    else if (a === '--include-dist') out.includeDist = true;
  }
  return out;
}

export function runSecurityScanCli(argv, io = { log: console.log, error: console.error }) {
  const args = parseSecurityArgs(argv);
  if (args.help) {
    io.log('Usage: security_scan.mjs [--dir <path> | --root <path>] [--include-dist] [--json]');
    return 0;
  }
  const findings = scanDir(args.targetDir, { includeDist: args.includeDist });
  if (args.jsonMode) {
    io.log(JSON.stringify({ ok: findings.length === 0, count: findings.length, findings }, null, 2));
  } else if (findings.length > 0) {
    for (const f of findings) {
      const donde = f.line != null ? `:${f.line}` : `@${f.offset}`;
      io.error(`${f.file}${donde} [${f.code}] ${f.text}`);
    }
  } else {
    io.log(`security_scan: 0 violations in ${args.targetDir}${args.includeDist ? ' (fuente + dist)' : ''}`);
  }
  return findings.length === 0 ? 0 : 1;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runSecurityScanCli(process.argv.slice(2));
}
