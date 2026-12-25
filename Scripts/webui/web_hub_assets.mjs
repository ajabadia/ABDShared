/**
 * @file web_hub_assets.mjs
 * @brief Resolucion de assets estaticos, specs y fallbacks compartidos para serve_web_hub.mjs (< 95 líneas).
 */

import fs from 'node:fs';
import path from 'node:path';
import { resolveBankFallback, safeResolve } from './web_hub_api.mjs';

function firstExistingFile(cands) {
  return cands.find((p) => p && fs.existsSync(p) && fs.statSync(p).isFile()) || '';
}

export function resolveSharedAsset(sharedRoot, relPath) {
  const clean = String(relPath || '').replace(/^\/+/, '');
  if (!clean) return '';
  const assetsDir = path.join(sharedRoot, 'Assets');
  const stripped = clean.startsWith('assets/') ? clean.slice('assets/'.length) : clean;
  return firstExistingFile([
    safeResolve(assetsDir, stripped),
    safeResolve(assetsDir, clean),
    safeResolve(sharedRoot, clean),
  ]);
}

export function resolveSynthSubpath(prod, subPath, { sharedRoot, suiteRoot, products }) {
  const sub = String(subPath || '').replace(/^\/+/, '') || 'index.html';
  const cands = [
    safeResolve(path.join(prod.repoDir, 'WebUI', 'dist'), sub),
    safeResolve(path.join(prod.repoDir, 'Source', 'UI', 'WebUI', 'dist'), sub),
    safeResolve(path.join(prod.repoDir, 'dist', 'webui'), sub),
    safeResolve(path.join(prod.repoDir, 'WebUI', 'public'), sub),
    safeResolve(path.join(prod.repoDir, 'Source', 'UI', 'WebUI'), sub),
    safeResolve(path.join(prod.repoDir, 'dist'), sub),
    safeResolve(path.join(prod.repoDir, 'public'), sub),
  ];
  if (sub.startsWith('specs/')) {
    cands.push(safeResolve(path.join(prod.repoDir, 'Specs'), sub.slice('specs/'.length)));
    cands.push(safeResolve(prod.repoDir, sub));
  }
  let hit = firstExistingFile(cands);
  if (!hit && sub.startsWith('banks/')) {
    hit = resolveBankFallback(suiteRoot, prod.repoName, sub.slice(6), products);
  }
  if (!hit && /^(assets|models|interfaces|engines)\//i.test(sub)) {
    hit = resolveSharedAsset(sharedRoot, sub);
  }
  return hit;
}

export function resolveRootAssetFallback(urlPath, req, ctx) {
  let clean = String(urlPath || '').replace(/^\/+/, '');
  if (clean.startsWith('synth/assets/')) clean = clean.slice('synth/'.length);
  const refMatch = String(req.headers.referer || '').match(/\/synth\/([^/]+)\//);
  const refRepo = refMatch ? decodeURIComponent(refMatch[1]) : '';
  const prod = refRepo ? ctx.byRepo.get(refRepo) : null;

  if (prod) {
    const hit = resolveSynthSubpath(prod, clean, ctx);
    if (hit) return { file: hit };
  }
  if (/^(assets|models|interfaces|engines)\//i.test(clean)) {
    const hit = resolveSharedAsset(ctx.sharedRoot, clean);
    if (hit) return { file: hit };
  }
  if (/\/?banks\/(?:[^/]+\/)?index\.json$/i.test(clean)) {
    return { virtualJson: '[]' };
  }
  return null;
}
