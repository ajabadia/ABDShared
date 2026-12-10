#!/usr/bin/env node
/**
 * @file security_scan.mjs
 * @brief Auditor estático XSS sobre WebUI JS/TS: detecta interpolaciones dinámicas sin escapar en sinks DOM.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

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

export function auditFile(filePath, extraPatterns = []) {
  const src = fs.readFileSync(filePath, 'utf8');
  return auditSource(src, extraPatterns).map((v) => ({ file: filePath, ...v }));
}

export function scanDir(dirPath, { extensions = ['.js', '.mjs', '.ts'], extraPatterns = [] } = {}) {
  const findings = [];
  if (!dirPath || !fs.existsSync(dirPath)) return findings;

  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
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

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  const args = process.argv.slice(2);
  let targetDir = process.cwd();
  let jsonMode = false;
  for (let i = 0; i < args.length; ++i) {
    if (args[i] === '--dir' && args[i + 1]) targetDir = path.resolve(args[++i]);
    else if (args[i] === '--json') jsonMode = true;
  }
  const findings = scanDir(targetDir);
  if (jsonMode) {
    console.log(JSON.stringify({ ok: findings.length === 0, count: findings.length, findings }, null, 2));
  } else if (findings.length > 0) {
    for (const f of findings) console.error(`${f.file}:${f.line} [${f.code}] ${f.text}`);
  } else {
    console.log(`security_scan: 0 violations in ${targetDir}`);
  }
  process.exitCode = findings.length === 0 ? 0 : 1;
}
