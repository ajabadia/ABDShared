/**
 * @file audit_rules.mjs
 * @brief Catálogo determinista de reglas para abd-tools suite:audit, synth:doctor y synth:certify.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CATALOG_PATH = path.resolve(HERE, '..', '..', 'Contracts', 'audit_rules_catalog.json');

export const SEVERITY_RANK = Object.freeze({
  cosmetic: 0, low: 1, medium: 2, high: 3, danger: 4,
});

function loadCatalog() {
  try {
    return JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  } catch {
    return { rules: [], customRules: [] };
  }
}

export const AUDIT_RULES = Object.freeze(loadCatalog().rules || []);

const ARCH_RE = /\b(juce_add_plugin|juce_add_gui_app|juce_add_binary_data|juce_generate_juce_header|find_package\s*\(\s*JUCE\b|FetchContent_MakeAvailable\s*\(\s*JUCE\b|JuceHeader\.h|juce_[a-z_]+\.h|juce::|JUCE_MODULES|juce_shim)\b/;

export function stripCommentsForCode(normPath, text) {
  if (/(\.cmake$|CMakeLists\.txt$)/i.test(normPath)) {
    return text.replace(/#[^\r\n]*/g, '');
  }
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\r\n]/g, ' '))
    .replace(/\/\/[^\r\n]*/g, '');
}

function findLineNumber(text, regex) {
  const m = regex.exec(text);
  if (!m) return 1;
  let line = 1;
  for (let i = 0; i < m.index; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function isExcludedPath(norm) {
  return /(^|\/)(_Deprecados|node_modules|dist|build[^/]*|\.git|SDKs|Vendor|Docs|\.tools)(\/|$)/i.test(norm)
    || /(^|\/)httplib\.h$/i.test(norm)
    || /_wasm\.js$/i.test(norm)
    || /\.(gen\.(js|mjs|ts|h|cpp)|wasm|png|webp|jpe?g|gif|ico|icns|ttf|woff2?|syx|wav|mp3|ogg|flac|bin|pdf|zip)$/i.test(norm);
}

function isArchTarget(norm) {
  if (/^Source\/UI\/WebUI\//i.test(norm) && /\.(js|mjs|ts|css|html|json)$/i.test(norm)) return false;
  return norm === 'CMakeLists.txt'
    || /^dry\//i.test(norm)
    || /^wasm\//i.test(norm)
    || /^DspSources.*\.cmake$/i.test(norm)
    || /^(Source|Tests|tests)\//i.test(norm);
}

function pathBasename(p) {
  const idx = p.lastIndexOf('/');
  return idx >= 0 ? p.slice(idx + 1) : p;
}

export function evaluateRepoRules(repoInfo, files, { domain = 'all', minSeverity = 'cosmetic' } = {}) {
  const catalog = loadCatalog();
  const activeRules = new Map((catalog.rules || []).filter((r) => r.enabled !== false).map((r) => [r.id, r]));
  const customRules = (catalog.customRules || []).filter((r) => r.enabled !== false);
  const minRank = SEVERITY_RANK[minSeverity] ?? 0;
  const findings = [];

  const pushRule = (rule, file, line, detail) => {
    if (!rule) return;
    if (domain !== 'all' && rule.domain !== domain) return;
    if ((SEVERITY_RANK[rule.severity] ?? 0) < minRank) return;
    findings.push({ repo: repoInfo.repo, ruleId: rule.id, severity: rule.severity, domain: rule.domain, file, line, detail });
  };
  const push = (ruleId, file, detail, line = 1) => pushRule(activeRules.get(ruleId), file, line, detail);

  if (repoInfo.requiresManifest && !repoInfo.hasManifest) {
    push('MAN-001', 'synth.manifest.json', 'Falta manifiesto declarativo v1.0.0', 1);
  }

  for (const f of files) {
    const norm = String(f.path).replace(/\\/g, '/');
    if (isExcludedPath(norm)) continue;
    const text = f.content || '';
    const lines = text.length === 0 ? 0 : text.replace(/\r?\n$/, '').split(/\r?\n/).length;

    if (norm === 'Source/State/parameters_schema.json') {
      push('ARCH-002', norm, 'Debe retirarse y usarse ABDShared/Contracts/<modelo>_parameter_spec.json', 1);
    }
    if (/\.abdbank$/i.test(norm) && !/^Tests\/fixtures\//i.test(norm)) {
      push('PATH-001', norm, 'Los bancos .abdbank deben vivir en WORKING FOLDER o ABDFactoryBanks', 1);
    }
    if (isArchTarget(norm)) {
      const stripped = stripCommentsForCode(norm, text);
      if (ARCH_RE.test(stripped)) {
        push('ARCH-001', norm, 'Dependencia JUCE detectada en ruta activa', findLineNumber(stripped, ARCH_RE));
      }
    }
    if (/^Source\/.*(Audio\.cpp|PluginAdapter\.h|PluginAdapter\.cpp)$/i.test(norm)) {
      const rtRe = /renderBlock[\s\S]{0,600}\bstd::(mutex|lock_guard|unique_lock)\b/;
      if (rtRe.test(text)) push('RT-001', norm, 'Uso de mutex cerca de renderBlock', findLineNumber(text, rtRe));
    }
    if (/^WebUI\/src\/.*\.js$/i.test(norm)) {
      const secRe = /\b(eval|Function)\s*\(|document\.write\s*\(/;
      if (secRe.test(text)) push('SEC-001', norm, 'Uso de eval/Function/document.write', findLineNumber(text, secRe));
    }
    if (/^WebUI\/src\/.*\.css$/i.test(norm) && !/(\/|^)themes(\/|\.css$)/i.test(norm)) {
      const cssNoComments = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
      let cssClean = cssNoComments;
      for (let k = 0; k < 2; k += 1) cssClean = cssClean.replace(/var\([^()\n]*\)/g, 'VAR');
      const uiRe = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(\s*\d/i;
      if (uiRe.test(cssClean)) push('UI-001', norm, 'Literal de color CSS prohibido', findLineNumber(cssClean, uiRe));
      if (!/\/(styles|components)\//i.test(norm) && !/^[A-Za-z0-9_-]+\.css$/i.test(pathBasename(norm))) {
        push('PATH-002', norm, 'CSS fuera de styles/ o components/', 1);
      }
    }
    if (/^(Source|WebUI\/src)\//i.test(norm)) {
      const isCpp = /\.(h|hpp|cpp)$/i.test(norm);
      const isWeb = /\.(js|mjs|ts|css)$/i.test(norm);
      const limit = norm.endsWith('WebUI/src/main.js') ? 150 : (isCpp ? 300 : (isWeb ? 200 : 99999));
      const hasException = text.split(/\r?\n/, 10).some((l) => /EXCEPCI[ÓO]N|\bexception\b/i.test(l));
      if (!hasException && lines >= limit && !/\/themes\//i.test(norm)) {
        push('HYG-001', norm, `${lines} líneas (límite < ${limit})`, limit);
      }
      const emojiRe = /\p{Emoji_Presentation}|(?![\u00A9\u00AE\u2122\u2190-\u21FF\u25A0-\u25FF])\p{Extended_Pictographic}/u;
      if (!/Tests\//i.test(norm) && emojiRe.test(text)) {
        push('UI-002', norm, 'Contiene emoji pictográfico', findLineNumber(text, emojiRe));
      }
    }
    for (const cr of customRules) {
      if (cr.pathRegex && !new RegExp(cr.pathRegex, 'i').test(norm)) continue;
      const body = cr.stripComments ? stripCommentsForCode(norm, text) : text;
      const re = new RegExp(cr.contentRegex, cr.flags || '');
      if (re.test(body)) pushRule(cr, norm, findLineNumber(body, re), cr.detail || cr.title);
    }
  }
  return findings;
}
