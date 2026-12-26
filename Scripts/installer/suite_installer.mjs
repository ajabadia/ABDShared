#!/usr/bin/env node
/**
 * @file suite_installer.mjs
 * @brief Instalador/actualizador CLI para CLAP, VST3, Standalone y Factory Banks.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { hydrateFactoryBanks, sha256File } from '../banks/hydrate_factory_banks.mjs';
import { isCliMain } from '../lib/cliUtils.mjs';
import { extractZip, installFromPayload, pickChannelEntry, readReleaseManifest } from './installer_archive.mjs';
import {
  currentOsKey,
  loadSuiteProducts,
  readInstalledState,
  resolveInstallRoots,
  resolveSuiteRoots,
  writeInstalledState,
} from './installer_paths.mjs';

function parseArgs(argv) {
  const opts = {
    action: 'status', product: '', all: false, channel: 'prod',
    formats: ['clap', 'vst3', 'standalone'], withBanks: false,
    installRoot: '', workingFolder: '', manifestDir: '', stagingDir: '', dryRun: false, json: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (['status', 'install', 'update', 'verify'].includes(a)) opts.action = a;
    else if (a === '--all') opts.all = true;
    else if (a === '--with-banks') opts.withBanks = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--product') opts.product = String(argv[++i] || '');
    else if (a === '--channel') opts.channel = String(argv[++i] || 'prod').toLowerCase();
    else if (a === '--formats') opts.formats = String(argv[++i] || '').toLowerCase().split(',').filter(Boolean);
    else if (a === '--install-root') opts.installRoot = String(argv[++i] || '');
    else if (a === '--working-folder') opts.workingFolder = String(argv[++i] || '');
    else if (a === '--manifest-dir') opts.manifestDir = String(argv[++i] || '');
    else if (a === '--staging-dir') opts.stagingDir = String(argv[++i] || '');
  }
  return opts;
}

export function getSuiteInstallStatus(opts = {}) {
  const { sharedRoot, stagingRoot, releasesRepoDir } = resolveSuiteRoots(opts);
  const manifestDir = path.resolve(opts.manifestDir || path.join(releasesRepoDir, 'manifests'));
  const roots = resolveInstallRoots(opts.installRoot);
  const state = readInstalledState(roots.statePath);
  const products = loadSuiteProducts(sharedRoot);
  const channel = opts.channel || 'prod';
  const rows = products.map((p) => {
    const manifest = readReleaseManifest(manifestDir, p.productId);
    const rel = pickChannelEntry(manifest, channel);
    const inst = state.products[p.productId] || null;
    const stagedDir = path.join(stagingRoot, p.productId, channel, rel.version);
    return {
      productId: p.productId,
      repo: p.repo,
      archetype: p.archetype,
      availableVersion: rel.version,
      channel: rel.channel,
      installedVersion: inst?.version || '',
      installedFormats: inst?.formats || [],
      stagedReady: fs.existsSync(path.join(stagedDir, 'package_manifest.json')),
      updateAvailable: Boolean(inst?.version && inst.version !== rel.version),
    };
  });
  return { roots, rows };
}

export function installOrUpdateProducts(targets, opts = {}) {
  const { stagingRoot, releasesRepoDir } = resolveSuiteRoots(opts);
  const manifestDir = path.resolve(opts.manifestDir || path.join(releasesRepoDir, 'manifests'));
  const roots = resolveInstallRoots(opts.installRoot);
  const state = readInstalledState(roots.statePath);
  const channel = opts.channel || 'prod';
  const osKey = currentOsKey();
  const results = [];

  for (const p of targets) {
    const manifest = readReleaseManifest(manifestDir, p.productId);
    const rel = pickChannelEntry(manifest, channel);
    const stageDir = path.join(stagingRoot, p.productId, channel, rel.version);
    const pkgPath = path.join(stageDir, 'package_manifest.json');
    const pkg = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')) : null;
    const bundlePath = pkg?.bundleFile ? path.join(stageDir, pkg.bundleFile) : '';
    const expectedSha = rel.sha256?.[osKey] || pkg?.sha256 || '';
    let shaVerified = true;
    if (bundlePath && fs.existsSync(bundlePath) && expectedSha) {
      shaVerified = sha256File(bundlePath) === String(expectedSha).toLowerCase();
      if (!shaVerified) {
        results.push({ productId: p.productId, ok: false, error: 'SHA-256 mismatch' });
        continue;
      }
    }

    let installedFormats = [];
    if (!opts.dryRun) {
      const payloadDir = path.join(stageDir, 'payload');
      if (bundlePath && fs.existsSync(bundlePath) && !fs.existsSync(payloadDir)) {
        extractZip(bundlePath, payloadDir);
      }
      if (fs.existsSync(payloadDir)) {
        installedFormats = installFromPayload(payloadDir, roots, opts.formats || ['clap', 'vst3', 'standalone']);
      }
      let banksStatus = 'skipped';
      if (opts.withBanks) {
        try {
          hydrateFactoryBanks({ productId: p.productId, workspaceDir: opts.workingFolder, allowMissingHeavy: true });
          banksStatus = 'hydrated';
        } catch {
          banksStatus = 'no_workspace';
        }
      }
      state.products[p.productId] = {
        version: rel.version,
        channel,
        formats: installedFormats,
        sha256: expectedSha,
        banksStatus,
        installedAt: new Date().toISOString(),
      };
    }
    results.push({ productId: p.productId, ok: true, version: rel.version, channel, installedFormats, shaVerified });
  }

  if (!opts.dryRun) writeInstalledState(roots.statePath, state);
  return { roots, results };
}

export function runSuiteInstaller(argv = [], io = console) {
  const opts = parseArgs(argv);
  if (opts.action === 'status' || opts.action === 'verify') {
    const status = getSuiteInstallStatus(opts);
    if (opts.json) { io.log(JSON.stringify(status, null, 2)); return 0; }
    for (const r of status.rows) {
      io.log(`[suite:installer] ${r.productId} | disp=${r.availableVersion} (${r.channel}) | inst=${r.installedVersion || 'no'} | staged=${r.stagedReady ? 'si' : 'no'}`);
    }
    return 0;
  }
  const { sharedRoot } = resolveSuiteRoots(opts);
  const products = loadSuiteProducts(sharedRoot);
  const targets = opts.all
    ? products
    : products.filter((p) => p.productId === opts.product || p.repo.toLowerCase() === opts.product.toLowerCase());
  if (targets.length === 0) {
    io.error('[suite:installer] Especifica --product <id> o --all.');
    return 1;
  }
  const out = installOrUpdateProducts(targets, opts);
  const failed = out.results.some((r) => !r.ok);
  if (opts.json) { io.log(JSON.stringify(out, null, 2)); return failed ? 1 : 0; }
  for (const r of out.results) {
    io.log(`[suite:installer] ${r.productId} -> ${r.ok ? `OK (${r.version}, formatos: ${r.installedFormats.join(',') || 'manifest'})` : `ERROR: ${r.error}`}`);
  }
  return failed ? 1 : 0;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runSuiteInstaller(process.argv.slice(2));
}
