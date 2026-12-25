#!/usr/bin/env node
/**
 * @file hydrate_factory_banks.mjs
 * @brief Hidrata y verifica semillas Factory en <SuiteWorkspaceRoot> desde ABDFactoryBanks por SHA-256.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(THIS_DIR, '../..');
const SUITE_ROOT = path.resolve(SHARED_ROOT, '..');

export function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex').toLowerCase();
}

function readSuiteConfigBanksDir() {
  try {
    const base = process.platform === 'win32'
      ? (process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'))
      : (process.platform === 'darwin'
        ? path.join(os.homedir(), 'Library', 'Application Support')
        : (process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config')));
    const cfgPath = path.join(base, 'ABDSynths', 'suite_config.json');
    if (!fs.existsSync(cfgPath)) return '';
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    return String(parsed?.banksRootDir || '');
  } catch {
    return '';
  }
}

export function resolveSuiteWorkspaceDir(explicitDir = '') {
  if (explicitDir) return path.resolve(explicitDir);
  if (process.env.ABDSYNTHS_BANKS_DIR) return path.resolve(process.env.ABDSYNTHS_BANKS_DIR);
  const fromCfg = readSuiteConfigBanksDir();
  if (fromCfg) return path.resolve(fromCfg);
  const sibling = path.join(SUITE_ROOT, 'WORKING FOLDER');
  if (fs.existsSync(sibling)) return sibling;
  throw new Error('No se pudo resolver <SuiteWorkspaceRoot>. Usa --workspace <dir> o ABDSYNTHS_BANKS_DIR.');
}

function copyAtomicVerified(srcPath, dstPath) {
  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  const tmp = `${dstPath}.${process.pid}.${Date.now()}.tmp`;
  fs.copyFileSync(srcPath, tmp);
  fs.renameSync(tmp, dstPath);
}

function findMatchingSource(seed, { factoryRepoDir, suiteRoot }) {
  const candidates = [];
  if (seed.seedRelPath) candidates.push(path.join(factoryRepoDir, seed.seedRelPath));
  candidates.push(path.join(factoryRepoDir, 'heavy_cache', seed.modelFolder, seed.fileName));
  if (seed.localDevFallbackRel) candidates.push(path.join(suiteRoot, seed.localDevFallbackRel));
  for (const cand of candidates) {
    if (!fs.existsSync(cand)) continue;
    const st = fs.statSync(cand);
    if (!st.isFile() || (seed.sizeBytes && st.size !== seed.sizeBytes)) continue;
    if (sha256File(cand) === String(seed.sha256 || '').toLowerCase()) return cand;
  }
  return '';
}

export function hydrateFactoryBanks(opts = {}) {
  const factoryRepoDir = path.resolve(opts.factoryRepoDir || path.join(SUITE_ROOT, 'ABDFactoryBanks'));
  const catalogPath = path.resolve(opts.catalogPath || path.join(factoryRepoDir, 'factory_banks_catalog.json'));
  const workspaceDir = resolveSuiteWorkspaceDir(opts.workspaceDir || '');
  const suiteRoot = path.resolve(opts.suiteRoot || SUITE_ROOT);
  const tierFilter = String(opts.tier || 'all').toLowerCase();
  const productFilter = String(opts.productId || '').toLowerCase();
  const checkOnly = Boolean(opts.checkOnly);
  const dryRun = Boolean(opts.dryRun);
  const force = Boolean(opts.force);
  const allowMissingHeavy = Boolean(opts.allowMissingHeavy);

  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const seeds = (catalog.seeds || []).filter((s) => {
    if (tierFilter !== 'all' && String(s.tier || '').toLowerCase() !== tierFilter) return false;
    if (productFilter && String(s.productId || '').toLowerCase() !== productFilter) return false;
    return true;
  });

  if (!checkOnly && !dryRun) {
    for (const dir of ['_meta', '_covers', '_inbox', '_pending']) {
      fs.mkdirSync(path.join(workspaceDir, dir), { recursive: true });
    }
  }

  const results = [];
  let hasError = false;
  for (const seed of seeds) {
    const targetPath = path.join(workspaceDir, 'ABDSynths', seed.modelFolder, 'Banks', 'Factory', seed.fileName);
    const expectedSha = String(seed.sha256 || '').toLowerCase();
    const exists = fs.existsSync(targetPath) && fs.statSync(targetPath).isFile();
    if (exists && !force) {
      const actualSha = sha256File(targetPath);
      if (actualSha === expectedSha) {
        results.push({ productId: seed.productId, fileName: seed.fileName, tier: seed.tier, status: 'verified', targetPath });
        continue;
      }
      hasError = true;
      results.push({ productId: seed.productId, fileName: seed.fileName, tier: seed.tier, status: 'hash_mismatch', targetPath, actualSha, expectedSha });
      continue;
    }

    const srcPath = findMatchingSource(seed, { factoryRepoDir, suiteRoot });
    if (!srcPath) {
      const missingStatus = seed.tier === 'heavy' && allowMissingHeavy ? 'skipped_missing_heavy' : 'missing_source';
      if (missingStatus === 'missing_source') hasError = true;
      results.push({ productId: seed.productId, fileName: seed.fileName, tier: seed.tier, status: missingStatus, targetPath });
      continue;
    }

    if (checkOnly || dryRun) {
      results.push({ productId: seed.productId, fileName: seed.fileName, tier: seed.tier, status: 'pending_hydrate', targetPath, srcPath });
      continue;
    }

    copyAtomicVerified(srcPath, targetPath);
    results.push({ productId: seed.productId, fileName: seed.fileName, tier: seed.tier, status: 'hydrated', targetPath, srcPath });
  }

  return { ok: !hasError, workspaceDir, catalogPath, results };
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--workspace') opts.workspaceDir = argv[++i];
    else if (a === '--catalog') opts.catalogPath = argv[++i];
    else if (a === '--product') opts.productId = argv[++i];
    else if (a === '--tier') opts.tier = argv[++i];
    else if (a === '--check') opts.checkOnly = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--force') opts.force = true;
    else if (a === '--allow-missing-heavy') opts.allowMissingHeavy = true;
    else if (a === '--json') opts.json = true;
  }
  return opts;
}

if (isCliMain(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  const summary = hydrateFactoryBanks(opts);
  if (opts.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`Workspace: ${summary.workspaceDir}`);
    for (const r of summary.results) console.log(`  [${r.status}] ${r.productId} -> ${r.fileName}`);
  }
  process.exitCode = summary.ok ? 0 : 1;
}
