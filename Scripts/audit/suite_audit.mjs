#!/usr/bin/env node
/**
 * @file suite_audit.mjs
 * @brief Auditor declarativo determinista sobre git ls-files (abd-tools suite:audit).
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';
import { SEVERITY_RANK, evaluateRepoRules } from './audit_rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');
const SUITE_ROOT = path.resolve(SHARED_ROOT, '..');

function parseArgs(argv) {
  const out = { scope: 'suite', domain: 'all', minSeverity: 'cosmetic', format: 'table', failOn: 'none', outFile: '' };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--scope' && argv[i + 1]) out.scope = argv[++i];
    else if (a === '--domain' && argv[i + 1]) out.domain = argv[++i];
    else if (a === '--min-severity' && argv[i + 1]) out.minSeverity = argv[++i];
    else if (a === '--format' && argv[i + 1]) out.format = argv[++i];
    else if (a === '--fail-on' && argv[i + 1]) out.failOn = argv[++i];
    else if (a === '--out' && argv[i + 1]) out.outFile = argv[++i];
  }
  return out;
}

function walkRelFiles(baseDir, prefix = '', acc = []) {
  for (const ent of fs.readdirSync(baseDir, { withFileTypes: true })) {
    if (/^(_Deprecados|node_modules|dist|build[^/]*|\.git|SDKs|Docs|\.tools)$/i.test(ent.name)) continue;
    const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
    const abs = path.join(baseDir, ent.name);
    if (ent.isDirectory()) walkRelFiles(abs, rel, acc);
    else if (ent.isFile()) acc.push(rel);
  }
  return acc;
}

export function listFilesFast(repoDir) {
  let rels = [];
  if (fs.existsSync(path.join(repoDir, '.git'))) {
    const res = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
      cwd: repoDir, encoding: 'buffer', maxBuffer: 32 * 1024 * 1024,
    });
    if (res.status === 0 && res.stdout) rels = res.stdout.toString('utf8').split('\0').filter(Boolean);
  } else {
    rels = walkRelFiles(repoDir);
  }
  const out = [];
  for (const rel of rels) {
    const norm = rel.replace(/\\/g, '/');
    if (!/^(Source|Tests|tests|dry|wasm|Wasm|WebUI\/src|CMakeLists\.txt$|DspSources.*\.cmake$)|\.abdbank$/i.test(norm)) continue;
    if (/\.(wasm|png|webp|jpe?g|gif|ico|icns|ttf|woff2?|syx|wav|mp3|ogg|flac|bin|pdf|zip)$/i.test(norm)) continue;
    const abs = path.join(repoDir, norm);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) continue;
    const content = /\.abdbank$/i.test(norm) ? '' : fs.readFileSync(abs, 'utf8');
    out.push({ path: norm, content });
  }
  return out;
}

export function resolveAuditTargets(scope) {
  const catalog = JSON.parse(fs.readFileSync(path.join(SHARED_ROOT, 'Contracts', 'suite_products.json'), 'utf8'));
  const products = (catalog.products || []).map((p) => ({
    repo: p.repo,
    productId: p.productId,
    archetype: p.archetype,
    dir: path.join(SUITE_ROOT, p.repo),
    requiresManifest: p.archetype !== 'suite_tool',
    hasManifest: fs.existsSync(path.join(SUITE_ROOT, p.repo, 'synth.manifest.json')),
  })).filter((p) => fs.existsSync(p.dir));

  if (scope === 'shared') {
    return [{ repo: 'ABDShared', productId: 'abdshared', archetype: 'shared', dir: SHARED_ROOT, requiresManifest: false, hasManifest: false }];
  }
  if (scope === 'synths') {
    return products.filter((p) => p.archetype !== 'suite_tool');
  }
  if (scope.startsWith('repo:')) {
    const key = scope.slice(5).toLowerCase();
    return products.filter((p) => p.productId.toLowerCase() === key || p.repo.toLowerCase() === key);
  }
  return products;
}

function formatMarkdown(targets, findings, opts) {
  const lines = [
    `# Informe suite:audit (${new Date().toISOString().slice(0, 10)})`,
    '',
    `- **Scope:** \`${opts.scope}\` · **Dominio:** \`${opts.domain}\` · **Severidad mínima:** \`${opts.minSeverity}\``,
    `- **Repositorios:** ${targets.length} · **Hallazgos:** ${findings.length}`,
    '',
    '| Severidad | Repo | Regla | Archivo:Línea | Detalle |',
    '|---|---|---|---|---|',
  ];
  for (const f of findings) {
    const loc = f.line > 1 ? `${f.file}:${f.line}` : f.file;
    lines.push(`| ${f.severity.toUpperCase()} | ${f.repo} | ${f.ruleId} | \`${loc}\` | ${f.detail} |`);
  }
  return lines.join('\n') + '\n';
}

export function runSuiteAudit(argv, io = { log: console.log, error: console.error }) {
  const opts = parseArgs(argv);
  const targets = resolveAuditTargets(opts.scope);
  const allFindings = [];
  for (const t of targets) {
    const files = listFilesFast(t.dir);
    allFindings.push(...evaluateRepoRules(t, files, { domain: opts.domain, minSeverity: opts.minSeverity }));
  }

  const sevRank = { danger: 5, high: 4, medium: 3, low: 2, cosmetic: 1 };
  allFindings.sort((a, b) => (sevRank[b.severity] || 0) - (sevRank[a.severity] || 0)
    || a.repo.localeCompare(b.repo)
    || a.file.localeCompare(b.file)
    || a.line - b.line);

  let rendered = '';
  if (opts.format === 'json') {
    rendered = JSON.stringify({ reposScanned: targets.length, totalFindings: allFindings.length, findings: allFindings }, null, 2);
  } else if (opts.format === 'markdown') {
    rendered = formatMarkdown(targets, allFindings, opts);
  } else {
    const counts = { danger: 0, high: 0, medium: 0, low: 0, cosmetic: 0 };
    for (const f of allFindings) counts[f.severity] = (counts[f.severity] || 0) + 1;
    const summary = Object.entries(counts).filter(([, v]) => v > 0).map(([k, v]) => `${k}=${v}`).join(', ') || '0';
    const rows = [`[suite:audit] Repos: ${targets.length} | Hallazgos: ${allFindings.length} (${summary}) [scope=${opts.scope}, domain=${opts.domain}, min=${opts.minSeverity}]`];
    for (const f of allFindings.slice(0, 80)) {
      const loc = f.line > 1 ? `${f.file}:${f.line}` : f.file;
      rows.push(`  [${f.severity.toUpperCase()}] ${f.repo} | ${f.ruleId} | ${loc} — ${f.detail}`);
    }
    if (allFindings.length > 80) {
      rows.push(`  ... (+${allFindings.length - 80} hallazgos omitidos; usa --format markdown o filtra con --repo / --min-severity)`);
    }
    rendered = rows.join('\n');
  }

  if (opts.outFile) {
    const outAbs = path.resolve(process.cwd(), opts.outFile);
    fs.mkdirSync(path.dirname(outAbs), { recursive: true });
    fs.writeFileSync(outAbs, rendered + '\n', 'utf8');
    io.log(`[suite:audit] Informe escrito en: ${outAbs} (${allFindings.length} hallazgos)`);
  } else {
    io.log(rendered);
  }

  if (opts.failOn !== 'none') {
    const threshold = SEVERITY_RANK[opts.failOn] ?? 4;
    if (allFindings.some((f) => (SEVERITY_RANK[f.severity] ?? 0) >= threshold)) return 1;
  }
  return 0;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runSuiteAudit(process.argv.slice(2));
}
