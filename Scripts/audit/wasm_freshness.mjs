#!/usr/bin/env node
/**
 * @file wasm_freshness.mjs
 * @brief Sella y verifica frescura C++ <-> WASM + commit de ABDShared (abd-tools wasm:stamp).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');
const SUITE_ROOT = path.resolve(SHARED_ROOT, '..');

function parseArgs(argv) {
  const out = { repo: '.', all: false, write: false, check: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--repo' && argv[i + 1]) out.repo = argv[++i];
    else if (a === '--all') out.all = true;
    else if (a === '--write') out.write = true;
    else if (a === '--check') out.check = true;
  }
  if (!out.write && !out.check) out.check = true;
  return out;
}

function walkCppFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('build') || e.name === '.git') continue;
    const fp = path.join(dir, e.name);
    if (e.isDirectory()) walkCppFiles(fp, out);
    else if (/\.(h|hpp|c|cpp|cmake)$/i.test(e.name)) out.push(fp);
  }
  return out;
}

export function computeFilesSha256(filePaths, baseRoot = SUITE_ROOT) {
  const h = crypto.createHash('sha256');
  const sorted = [...new Set(filePaths)].sort();
  for (const fp of sorted) {
    if (!fs.existsSync(fp) || !fs.statSync(fp).isFile()) continue;
    h.update(path.relative(baseRoot, fp).replace(/\\/g, '/'));
    h.update('\0');
    h.update(fs.readFileSync(fp));
    h.update('\0');
  }
  return h.digest('hex');
}

export function findWasmBinary(repoRoot) {
  for (const rel of ['WebUI/src/wasm', 'WebUI/public/wasm', 'WebUI/public/worklet']) {
    const dir = path.join(repoRoot, rel);
    if (!fs.existsSync(dir)) continue;
    const hit = fs.readdirSync(dir).find((f) => f.endsWith('.wasm'));
    if (hit) return path.join(dir, hit);
  }
  const legacyDir = path.join(repoRoot, 'WebUI/wasm');
  if (fs.existsSync(legacyDir)) {
    const files = fs.readdirSync(legacyDir);
    const wasmHit = files.find((f) => f.endsWith('.wasm')) || files.find((f) => f.endsWith('_dsp.js'));
    if (wasmHit) return path.join(legacyDir, wasmHit);
  }
  const junoDir = path.join(repoRoot, 'Source/UI/WebUI/wasm');
  if (fs.existsSync(junoDir)) {
    const hit = fs.readdirSync(junoDir).find((f) => f.endsWith('.wasm'));
    if (hit) return path.join(junoDir, hit);
  }
  return null;
}

function readGitHead(dir) {
  const r = spawnSync('git', ['rev-parse', '--short=8', 'HEAD'], { cwd: dir, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : 'nogit';
}

export function computeSynthWasmMeta(repoRoot) {
  const wasmPath = findWasmBinary(repoRoot);
  if (!wasmPath) return null;
  const manifestPath = path.join(repoRoot, 'synth.manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
  const dspFiles = [
    ...walkCppFiles(path.join(repoRoot, 'Source')),
    ...walkCppFiles(path.join(repoRoot, 'wasm')),
    ...walkCppFiles(path.join(SHARED_ROOT, 'Code', 'SynthCore')),
  ];
  const dspCfg = path.join(repoRoot, 'DspSources.cmake');
  if (fs.existsSync(dspCfg)) dspFiles.push(dspCfg);

  return {
    schema: 'abd.wasmBuildMeta.v1',
    productId: manifest.productId || path.basename(repoRoot).toLowerCase(),
    wasmFile: path.relative(repoRoot, wasmPath).replace(/\\/g, '/'),
    wasmSha256: crypto.createHash('sha256').update(fs.readFileSync(wasmPath)).digest('hex'),
    dspSourcesSha256: computeFilesSha256(dspFiles),
    sharedCommit: readGitHead(SHARED_ROOT),
  };
}

export function runWasmFreshness(argv, io = { log: console.log, error: console.error }) {
  const opts = parseArgs(argv);
  const catalog = JSON.parse(fs.readFileSync(path.join(SHARED_ROOT, 'Contracts', 'suite_products.json'), 'utf8'));
  const targets = opts.all
    ? (catalog.products || []).filter((p) => p.requiresManifest !== false).map((p) => path.join(SUITE_ROOT, p.repo))
    : [path.resolve(process.cwd(), opts.repo)];

  let checked = 0;
  let failures = 0;
  for (const repoRoot of targets) {
    if (!fs.existsSync(repoRoot)) continue;
    const actual = computeSynthWasmMeta(repoRoot);
    if (!actual) continue;
    checked += 1;
    const metaPath = path.join(path.dirname(path.join(repoRoot, actual.wasmFile)), 'wasm-build-meta.json');
    if (opts.write) {
      fs.writeFileSync(metaPath, JSON.stringify(actual, null, 2) + '\n', 'utf8');
      io.log(`[wasm:stamp] Stamped ${path.basename(repoRoot)} (${actual.wasmFile}, shared=${actual.sharedCommit})`);
    } else {
      if (!fs.existsSync(metaPath)) {
        io.error(`[wasm:stamp] MISSING ${path.relative(SUITE_ROOT, metaPath)}`);
        failures += 1;
        continue;
      }
      const saved = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      if (saved.wasmSha256 !== actual.wasmSha256 || saved.dspSourcesSha256 !== actual.dspSourcesSha256) {
        io.error(`[wasm:stamp] STALE ${path.basename(repoRoot)}: C++ DSP o .wasm desincronizado respecto a wasm-build-meta.json`);
        failures += 1;
      }
    }
  }
  if (!opts.write) io.log(`[wasm:stamp] Verificados ${checked} binarios WASM (${failures} fallos).`);
  return failures === 0 ? 0 : 1;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runWasmFreshness(process.argv.slice(2));
}
