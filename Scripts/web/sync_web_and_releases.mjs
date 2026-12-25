#!/usr/bin/env node
/**
 * @file sync_web_and_releases.mjs
 * @brief Sincroniza declarativamente los 23 productos hacia ABDSynths-releases y ABDSynthsWeb.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';
import { compileSuiteCatalog } from './product_catalog_compiler.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');
const SUITE_ROOT = path.resolve(SHARED_ROOT, '..');

function writeIfChanged(filePath, content, checkOnly, diffs) {
  const prev = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : null;
  if (prev === content) return false;
  if (checkOnly) { diffs.push(filePath); return true; }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
  return true;
}

function copyFileIfChanged(srcPath, dstPath, checkOnly, diffs) {
  if (!srcPath || !fs.existsSync(srcPath)) return false;
  const srcBuf = fs.readFileSync(srcPath);
  const dstBuf = fs.existsSync(dstPath) ? fs.readFileSync(dstPath) : null;
  if (dstBuf && Buffer.compare(srcBuf, dstBuf) === 0) return false;
  if (checkOnly) { diffs.push(dstPath); return true; }
  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  fs.copyFileSync(srcPath, dstPath);
  return true;
}

async function syncReleasesRepo(products, suiteRoot, checkOnly, diffs) {
  const relRoot = path.join(suiteRoot, 'ABDSynths-releases');
  if (!fs.existsSync(relRoot)) return;
  const catalogPath = path.join(relRoot, 'manifests', 'catalog.json');
  const prevCat = fs.existsSync(catalogPath) ? JSON.parse(fs.readFileSync(catalogPath, 'utf8')) : {};
  const nextCat = {
    repository: prevCat.repository || 'ajabadia/ABDSynths-releases',
    manifestBaseUrl: prevCat.manifestBaseUrl || 'https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests',
    products: {},
  };

  for (const p of products) {
    if (p.iconAbsPath) {
      copyFileIfChanged(p.iconAbsPath, path.join(relRoot, 'icons', `${p.productId}_512.png`), checkOnly, diffs);
    }
    const mPath = path.join(relRoot, 'manifests', `${p.productId}.json`);
    const prev = fs.existsSync(mPath) ? JSON.parse(fs.readFileSync(mPath, 'utf8')) : {};
    const iconRel = p.iconAbsPath ? `icons/${p.productId}_512.png` : (prev.image || '');
    const manifest = {
      product: p.productId,
      appName: prev.appName || p.name,
      archetype: p.archetype,
      engineTypeId: p.contractSummary.engineTypeId,
      contractId: p.contractSummary.contractId,
      category: p.category.toUpperCase(),
      categoryEs: p.category.toUpperCase(),
      tagline: p.tagline,
      taglineEs: p.taglineEs,
      description: p.description,
      descriptionEs: p.descriptionEs,
      formats: p.formats,
      icon: iconRel,
      image: iconRel,
      accentColor: p.colors.primary,
      version: prev.version || p.version,
      channel: prev.channel || (prev.prerelease ? 'beta' : 'prod'),
      prerelease: prev.prerelease === true,
      publishedAt: prev.publishedAt || '2026-12-24T00:00:00Z',
      releaseNotes: prev.releaseNotes || `${p.name} — ${p.taglineEs}`,
      releaseUrl: prev.releaseUrl || `https://github.com/ajabadia/ABDSynths-releases/releases`,
      assets: prev.assets || { windows: '', macos: '', linux: '' },
      ...(prev.sha256 ? { sha256: prev.sha256 } : {}),
      ...(prev.channels ? { channels: prev.channels } : {}),
      ...(prev.history ? { history: prev.history } : {}),
    };
    writeIfChanged(mPath, `${JSON.stringify(manifest, null, 2)}\n`, checkOnly, diffs);
    nextCat.products[p.productId] = {
      appName: manifest.appName,
      archetype: p.archetype,
      manifest: `manifests/${p.productId}.json`,
      latestVersion: manifest.version,
      prerelease: manifest.prerelease,
      channel: manifest.channel,
      ...(manifest.channels ? { channels: Object.fromEntries(Object.entries(manifest.channels).map(([k, v]) => [k, v.version])) } : {}),
      tag: `${p.productId}-v${manifest.version}`,
    };
  }
  writeIfChanged(catalogPath, `${JSON.stringify(nextCat, null, 2)}\n`, checkOnly, diffs);
  if (!checkOnly) {
    const bpPath = path.join(relRoot, 'scripts', 'build-pages.mjs');
    if (fs.existsSync(bpPath)) {
      const { buildProductPages } = await import(pathToFileURL(bpPath).href);
      buildProductPages(relRoot);
    }
  }
}

function syncWebSiteRepo(products, sharedRoot, suiteRoot, checkOnly, diffs) {
  const webRoot = path.join(suiteRoot, 'ABDSynthsWeb', 'abd-ia_synths');
  if (!fs.existsSync(webRoot)) return;
  for (const p of products) {
    if (p.iconAbsPath) {
      copyFileIfChanged(p.iconAbsPath, path.join(webRoot, 'public', 'images', 'icons', `${p.productId}_512.png`), checkOnly, diffs);
    }
  }
  const modelsSrc = path.join(sharedRoot, 'Assets', 'models');
  if (fs.existsSync(modelsSrc)) {
    for (const f of fs.readdirSync(modelsSrc)) {
      if (/\.(webp|png)$/i.test(f)) copyFileIfChanged(path.join(modelsSrc, f), path.join(webRoot, 'public', 'images', 'models', f), checkOnly, diffs);
    }
  }
  const cleanList = products.map(({ iconAbsPath, ...rest }) => rest);
  const tsHeader = '// Auto-generated by ABDShared web:sync from Contracts + synth.manifest.json\nimport type { Instrument } from "./types";\n\n';
  const tsBody = `export const generatedSuiteInstruments: Instrument[] = ${JSON.stringify(cleanList, null, 2)};\n`;
  writeIfChanged(path.join(webRoot, 'src', 'data', 'instruments', 'generated_suite.ts'), tsHeader + tsBody, checkOnly, diffs);

  for (const loc of ['es', 'en']) {
    const msgPath = path.join(webRoot, 'messages', loc, 'instruments.json');
    const prev = fs.existsSync(msgPath) ? JSON.parse(fs.readFileSync(msgPath, 'utf8')) : {};
    for (const p of cleanList) {
      const key = p.id.replace(/^abd-?/i, '').replace(/-/g, '').toLowerCase();
      prev[key] = {
        tagline: loc === 'es' ? p.taglineEs : p.tagline,
        description: loc === 'es' ? p.descriptionEs : p.description,
      };
    }
    writeIfChanged(msgPath, `${JSON.stringify(prev, null, 2)}\n`, checkOnly, diffs);
  }
}

export async function runWebSync(argv = [], io = { log: console.log, error: console.error }) {
  const checkOnly = (argv || []).includes('--check');
  const diffs = [];
  const products = compileSuiteCatalog(SHARED_ROOT);
  await syncReleasesRepo(products, SUITE_ROOT, checkOnly, diffs);
  syncWebSiteRepo(products, SHARED_ROOT, SUITE_ROOT, checkOnly, diffs);

  if (checkOnly && diffs.length > 0) {
    io.error(`[web:sync] ${diffs.length} archivo(s) desincronizados:\n  - ${diffs.slice(0, 10).join('\n  - ')}`);
    return 1;
  }
  io.log(`[web:sync] ${checkOnly ? 'Check OK' : 'Sincronizados'} ${products.length} productos en ABDSynths-releases y ABDSynthsWeb.`);
  return 0;
}

if (isCliMain(import.meta.url)) {
  runWebSync(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
