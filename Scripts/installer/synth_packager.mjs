#!/usr/bin/env node
/**
 * @file synth_packager.mjs
 * @brief Empaqueta binarios compilados (CLAP, VST3, Standalone) en _releases_staging con SHA-256.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { sha256File } from '../banks/hydrate_factory_banks.mjs';
import { isCliMain } from '../lib/cliUtils.mjs';
import { currentOsKey, loadSuiteProducts, resolveSuiteRoots } from './installer_paths.mjs';

const VALID_CHANNELS = new Set(['prod', 'beta', 'alpha']);

function parseArgs(argv) {
  const opts = { product: '', all: false, manager: false, channel: 'prod', version: '', out: '', dryRun: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--all') opts.all = true;
    else if (a === '--manager') opts.manager = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--product') opts.product = String(argv[++i] || '');
    else if (a === '--channel') opts.channel = String(argv[++i] || 'prod').toLowerCase();
    else if (a === '--version') opts.version = String(argv[++i] || '');
    else if (a === '--out') opts.out = String(argv[++i] || '');
  }
  return opts;
}

function isIgnoredArtifactName(lower) {
  if (lower === 'referencesynth.vst3') return true;
  if (['cl.exe', 'ping.exe', 'taskkill.exe', 'link.exe', 'vst3_helper.exe'].includes(lower)) return true;
  return /(test|smoke|validation|probe|helper|cmake|compiler|worker|harness)/.test(lower);
}

export function scanBuildArtifacts(repoDir, expectedNameLower = '') {
  const buildRoots = ['build-dry/Release', 'build_dry/Release', 'build/Release', 'build-dry', 'build_dry', 'build'];
  const collectFromDir = (dir, depth, out) => {
    if (depth > 3) return;
    const parentName = path.basename(dir).toUpperCase();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['CMakeFiles', '_deps', 'node_modules', '_sdks', 'ABDShared_build'].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      const lower = entry.name.toLowerCase();
      if (isIgnoredArtifactName(lower)) continue;
      if (lower.endsWith('.clap')) out.push({ format: 'clap', path: full });
      else if (lower.endsWith('.vst3')) out.push({ format: 'vst3', path: full });
      else if (lower.endsWith('.component') && entry.isDirectory()) out.push({ format: 'au', path: full });
      else if (lower.endsWith('.app') && entry.isDirectory()) out.push({ format: 'standalone', path: full });
      else if (entry.isFile() && ((lower.endsWith('.dll') && (parentName === 'VST2' || lower.endsWith('_vst2.dll'))) || (lower.endsWith('.so') && parentName === 'VST2'))) {
        out.push({ format: 'vst2', path: full });
      } else if (entry.isFile() && lower.endsWith('.exe')) {
        out.push({ format: 'standalone', path: full });
      } else if (entry.isFile() && expectedNameLower && lower === expectedNameLower && (fs.statSync(full).mode & 0o111) !== 0) {
        out.push({ format: 'standalone', path: full });
      } else if (entry.isDirectory()) {
        collectFromDir(full, depth + 1, out);
      }
    }
  };
  for (const rel of buildRoots) {
    const cand = path.join(repoDir, rel);
    if (!fs.existsSync(cand)) continue;
    const found = [];
    collectFromDir(cand, 0, found);
    if (found.length > 0) return found;
  }
  return [];
}

function copyEntryRecursive(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const e of fs.readdirSync(src)) copyEntryRecursive(path.join(src, e), path.join(dst, e));
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

function createZipFromDir(sourceDir, zipPath) {
  fs.mkdirSync(path.dirname(zipPath), { recursive: true });
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
  if (process.platform === 'win32') {
    execFileSync('powershell.exe', [
      '-NoProfile', '-Command',
      `Compress-Archive -Path '${sourceDir}\\*' -DestinationPath '${zipPath}' -Force`,
    ], { stdio: 'pipe' });
  } else {
    execFileSync('zip', ['-r', '-q', '-y', zipPath, '.'], { cwd: sourceDir, stdio: 'pipe' });
  }
}

export function packageProduct(product, opts = {}) {
  const { sharedRoot, suiteRoot, stagingRoot, releasesRepoDir } = resolveSuiteRoots(opts);
  const channel = VALID_CHANNELS.has(opts.channel) ? opts.channel : 'prod';
  const manifestFile = path.join(releasesRepoDir, 'manifests', `${product.productId}.json`);
  let version = opts.version || '0.1.0';
  if (!opts.version && fs.existsSync(manifestFile)) {
    const rel = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
    version = rel?.channels?.[channel]?.version || rel?.version || version;
  }

  const repoDir = path.join(suiteRoot, product.repo);
  const expectedNameLower = (product.repo || product.productId || '').toLowerCase();
  const artifacts = scanBuildArtifacts(repoDir, expectedNameLower);
  const osKey = currentOsKey();
  const stageDir = path.join(opts.out ? path.resolve(opts.out) : stagingRoot, product.productId, channel, version);
  const payloadDir = path.join(stageDir, 'payload');
  const bundleName = `${product.productId}-${version}-${osKey}.zip`;
  const bundlePath = path.join(stageDir, bundleName);

  const summary = {
    productId: product.productId,
    repo: product.repo,
    version,
    channel,
    os: osKey,
    stageDir,
    formatsFound: [...new Set(artifacts.map((a) => a.format))],
    artifacts: artifacts.map((a) => ({ format: a.format, name: path.basename(a.path), source: a.path })),
    bundleFile: artifacts.length > 0 ? bundleName : '',
    sha256: '',
    createdAt: new Date().toISOString(),
  };

  if (opts.dryRun) return { ...summary, dryRun: true };

  fs.rmSync(payloadDir, { recursive: true, force: true });
  fs.mkdirSync(payloadDir, { recursive: true });
  for (const art of artifacts) {
    const fUp = art.format.toUpperCase();
    const fmtFolder = fUp === 'STANDALONE' ? 'Standalone' : fUp;
    copyEntryRecursive(art.path, path.join(payloadDir, fmtFolder, path.basename(art.path)));
  }
  if (artifacts.length > 0) {
    createZipFromDir(payloadDir, bundlePath);
    summary.sha256 = sha256File(bundlePath);
  }
  fs.writeFileSync(path.join(stageDir, 'package_manifest.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  return summary;
}

export function runSynthPackage(argv = [], io = console) {
  const opts = parseArgs(argv);
  const { sharedRoot } = resolveSuiteRoots();
  const products = loadSuiteProducts(sharedRoot);
  const targets = opts.manager
    ? [{ productId: 'abdpluginmanager', repo: 'ABDPluginManager' }]
    : (opts.all
      ? products
      : products.filter((p) => p.productId === opts.product || p.repo.toLowerCase() === opts.product.toLowerCase()));

  if (targets.length === 0) {
    io.error('[synth:package] Especifica --product <id> o --all.');
    return 1;
  }

  for (const p of targets) {
    const res = packageProduct(p, opts);
    const fmtText = res.formatsFound.length > 0 ? res.formatsFound.join(',') : 'sin binarios en build/';
    io.log(`[synth:package] ${res.productId} (${res.channel} ${res.version}) -> ${fmtText}${res.sha256 ? ` | sha256=${res.sha256.slice(0, 12)}...` : ''}`);
  }
  return 0;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runSynthPackage(process.argv.slice(2));
}
