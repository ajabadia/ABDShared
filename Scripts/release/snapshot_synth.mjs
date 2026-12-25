#!/usr/bin/env node
/**
 * @file snapshot_synth.mjs
 * @brief Crea snapshots ZIP reproducibles de un sinte y su snapshot limpio de ABDShared.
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
const EXCLUDED_SEGMENTS = new Set(['node_modules', '.git', '_Deprecados', '.tools', '.vs']);

function parseArgs(argv) {
  const out = { repo: '.', outDir: '', check: false, dryRun: false, includeBinaries: false, withSdks: false, all: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--repo' && argv[i + 1]) out.repo = argv[++i];
    else if (a === '--out-dir' && argv[i + 1]) out.outDir = argv[++i];
    else if (a === '--check') out.check = true;
    else if (a === '--dry-run') out.dryRun = true;
    else if (a === '--include-binaries') out.includeBinaries = true;
    else if (a === '--with-sdks') out.withSdks = true;
    else if (a === '--all') out.all = true;
  }
  return out;
}

function shouldKeepRelPath(rel, includeBinaries) {
  const norm = rel.replace(/\\/g, '/');
  const parts = norm.split('/');
  if (parts.some((p) => EXCLUDED_SEGMENTS.has(p))) return false;
  if (parts.some((p) => /^build($|[-_])/i.test(p))) return false;
  if (!includeBinaries && parts.some((p) => p === 'dist' || p === 'out')) return false;
  if (/\.(zip|pdb|ilk|obj|tlog|lastbuildstate)$/i.test(norm)) return false;
  return true;
}

export function listCleanRepoFiles(repoRoot, { includeBinaries = false, prefixAllowList = null } = {}) {
  const gitRes = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: repoRoot, encoding: 'buffer', maxBuffer: 64 * 1024 * 1024,
  });
  if (gitRes.status !== 0 || !gitRes.stdout) return [];
  const rawList = gitRes.stdout.toString('utf8').split('\0').filter(Boolean);
  return rawList.filter((rel) => {
    const norm = rel.replace(/\\/g, '/');
    if (prefixAllowList && !prefixAllowList.some((p) => norm === p || norm.startsWith(`${p}/`))) return false;
    if (!shouldKeepRelPath(norm, includeBinaries)) return false;
    const abs = path.join(repoRoot, norm);
    return fs.existsSync(abs) && fs.statSync(abs).isFile();
  });
}

function readGitHead(repoRoot) {
  const res = spawnSync('git', ['rev-parse', '--short=8', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' });
  return res.status === 0 ? res.stdout.trim() : 'nogit';
}

function sha256File(absPath) {
  return crypto.createHash('sha256').update(fs.readFileSync(absPath)).digest('hex');
}

function resolveTargetRepo(repoArg) {
  const direct = path.resolve(process.cwd(), repoArg);
  if (fs.existsSync(path.join(direct, 'synth.manifest.json')) || fs.existsSync(path.join(direct, 'package.json'))) return direct;
  const catalogPath = path.join(SHARED_ROOT, 'Contracts', 'suite_products.json');
  if (fs.existsSync(catalogPath)) {
    const cat = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
    const hit = (cat.products || []).find((p) => p.productId.toLowerCase() === repoArg.toLowerCase() || p.repo.toLowerCase() === repoArg.toLowerCase());
    if (hit && fs.existsSync(path.join(SUITE_ROOT, hit.repo))) return path.join(SUITE_ROOT, hit.repo);
  }
  const sibling = path.join(SUITE_ROOT, repoArg);
  return fs.existsSync(sibling) ? sibling : direct;
}

function runSingleSnapshot(opts, io) {
  const synthRoot = resolveTargetRepo(opts.repo);
  if (!fs.existsSync(synthRoot)) {
    io.error(`[synth:snapshot] Repo no encontrado: ${synthRoot}`);
    return 1;
  }
  const manifestPath = path.join(synthRoot, 'synth.manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : null;
  const productId = manifest?.productId || path.basename(synthRoot).toLowerCase();
  const repoName = path.basename(synthRoot);

  const synthFiles = listCleanRepoFiles(synthRoot, { includeBinaries: opts.includeBinaries });
  const sharedPrefixes = ['Code', 'Contracts', 'Components', 'Assets', 'Scripts', 'Utils', 'Docs', 'package.json', 'CMakeLists.txt'];
  if (opts.withSdks) sharedPrefixes.push('SDKs');
  const sharedFiles = listCleanRepoFiles(SHARED_ROOT, {
    includeBinaries: false,
    prefixAllowList: sharedPrefixes,
  });
  const sharedSha = readGitHead(SHARED_ROOT);
  const synthSha = readGitHead(synthRoot);
  const stamp = new Date().toISOString().replace(/[:T]/g, '').slice(0, 13);
  const outDir = opts.outDir ? path.resolve(process.cwd(), opts.outDir) : path.join(SUITE_ROOT, '_backups');
  const zipPath = path.join(outDir, `${productId}_${stamp}_${synthSha}.zip`);

  const entries = [
    ...synthFiles.map((rel) => ({ arc: `${repoName}/${rel.replace(/\\/g, '/')}`, abs: path.join(synthRoot, rel) })),
    ...sharedFiles.map((rel) => ({ arc: `ABDShared/${rel.replace(/\\/g, '/')}`, abs: path.join(SHARED_ROOT, rel) })),
  ];

  const factoryBank = manifest?.banks?.factoryBankId;
  const lightBankAbs = factoryBank ? path.join(SUITE_ROOT, 'ABDFactoryBanks', 'light', manifest?.banks?.abdModelFolder || repoName, factoryBank) : '';
  if (lightBankAbs && fs.existsSync(lightBankAbs)) {
    entries.push({ arc: `ABDFactoryBanks/light/${manifest?.banks?.abdModelFolder || repoName}/${factoryBank}`, abs: lightBankAbs });
  }

  const snapshotManifest = {
    schemaVersion: '1.0.0',
    createdAt: new Date().toISOString(),
    productId,
    repoName,
    synthCommit: synthSha,
    sharedCommit: sharedSha,
    fileCount: entries.length,
    restoreHint: `Extraer en carpeta raiz y ejecutar: node ABDShared/Scripts/abd-tools.mjs synth:build --repo ${repoName}`,
    files: entries.map((e) => ({ path: e.arc, bytes: fs.statSync(e.abs).size, sha256: sha256File(e.abs) })),
  };

  if (opts.check || opts.dryRun) {
    io.log(`[synth:snapshot] OK (${productId}): ${entries.length} archivos limpios -> ${zipPath}`);
    return entries.length > 0 ? 0 : 1;
  }

  fs.mkdirSync(outDir, { recursive: true });
  const pyScript = [
    'import json, sys, zipfile',
    'payload = json.load(sys.stdin)',
    'with zipfile.ZipFile(payload["zipPath"], "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:',
    '    zf.writestr("SNAPSHOT_MANIFEST.json", payload["manifestJson"])',
    '    for item in payload["entries"]:',
    '        zf.write(item["abs"], item["arc"])',
  ].join('\n');

  const pyCmd = process.platform === 'win32' ? 'python' : 'python3';
  const res = spawnSync(pyCmd, ['-c', pyScript], {
    input: JSON.stringify({ zipPath, manifestJson: JSON.stringify(snapshotManifest, null, 2), entries: entries.map(({ abs, arc }) => ({ abs, arc })) }),
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  if (res.status !== 0) {
    io.error(`[synth:snapshot] Fallo empaquetando ZIP: ${res.stderr || res.error?.message}`);
    return 1;
  }
  const mb = (fs.statSync(zipPath).size / (1024 * 1024)).toFixed(2);
  io.log(`[synth:snapshot] Snapshot creado: ${zipPath} (${mb} MB, ${entries.length} archivos)`);
  return 0;
}

export function runSynthSnapshot(argv, io = { log: console.log, error: console.error }) {
  const opts = parseArgs(argv);
  if (!opts.all) return runSingleSnapshot(opts, io);
  const cat = JSON.parse(fs.readFileSync(path.join(SHARED_ROOT, 'Contracts', 'suite_products.json'), 'utf8'));
  const targets = (cat.products || []).filter((p) => p.archetype !== 'suite_tool' && fs.existsSync(path.join(SUITE_ROOT, p.repo)));
  for (const t of targets) {
    const code = runSingleSnapshot({ ...opts, all: false, repo: t.repo }, io);
    if (code !== 0) return code;
  }
  io.log(`[synth:snapshot] OK --all: ${targets.length} snapshots procesados.`);
  return 0;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runSynthSnapshot(process.argv.slice(2));
}
