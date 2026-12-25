#!/usr/bin/env node
/**
 * @file synth_new.mjs
 * @brief Generador declarativo de sintetizadores Thin-Shell (abd-tools synth:new).
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';
import { renderVoiceBlueprintH } from './synth_new_templates_dsp.mjs';
import { renderCmakeAndTests } from './synth_new_templates_cmake.mjs';
import { renderPluginAdapterH } from './synth_new_templates_cpp.mjs';
import { renderPluginAdapterCpp } from './synth_new_templates_adapter.mjs';
import { renderManifestJson, renderParamSpecJson, renderWebAndConfigFiles } from './synth_new_templates_web.mjs';
import { renderExtras } from './synth_new_templates_extras.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');
const SUITE_ROOT = path.resolve(SHARED_ROOT, '..');

function parseArgs(argv) {
  const out = {
    id: '', repo: '', title: '', subtitle: '', mode: 'incubate',
    engineType: '', family: 'd50', panelExport: 'createSynthPanel', outDir: '', ephemeral: false, dryRun: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--id' && argv[i + 1]) out.id = argv[++i].toLowerCase();
    else if (a === '--repo' && argv[i + 1]) out.repo = argv[++i];
    else if (a === '--title' && argv[i + 1]) out.title = argv[++i];
    else if (a === '--subtitle' && argv[i + 1]) out.subtitle = argv[++i];
    else if (a === '--mode' && argv[i + 1]) out.mode = argv[++i];
    else if (a === '--engine-type' && argv[i + 1]) out.engineType = argv[++i];
    else if (a === '--family' && argv[i + 1]) out.family = argv[++i];
    else if (a === '--panel-export' && argv[i + 1]) out.panelExport = argv[++i];
    else if (a === '--out-dir' && argv[i + 1]) out.outDir = argv[++i];
    else if (a === '--ephemeral') out.ephemeral = true;
    else if (a === '--dry-run') out.dryRun = true;
  }
  return out;
}

export function allocateProductIds(catalog, productId) {
  const usedTuids = new Set((catalog.products || []).map((p) => String(p.vst3Tuid || '').toUpperCase()));
  const usedAu = new Set((catalog.products || []).map((p) => String(p.auSubtype || '').toUpperCase()));
  const usedPorts = new Set((catalog.products || []).map((p) => Number(p.devPort || 0)));

  const ascii4 = (productId.replace(/^abd/, '').toUpperCase() + 'SYNT').slice(0, 4);
  const hex4 = Array.from(ascii4).map((c) => c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')).join('');
  let tuid = '';
  for (let seq = 1; seq < 9999; seq += 1) {
    const cand = `41424453${hex4}53594E54${String(seq).padStart(8, '0')}`;
    if (!usedTuids.has(cand)) { tuid = cand; break; }
  }
  let auSubtype = ascii4;
  for (let i = 0; usedAu.has(auSubtype.toUpperCase()) && i < 36; i += 1) {
    auSubtype = ascii4.slice(0, 3) + i.toString(36).toUpperCase();
  }
  let devPort = 5370;
  while (usedPorts.has(devPort)) devPort += 1;
  return { vst3Tuid: tuid, auSubtype, devPort };
}

function writeOut(absPath, content) {
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, content, 'utf8');
}

export function runSynthNew(argv, io = { log: console.log, error: console.error }) {
  const opts = parseArgs(argv);
  if (!opts.id || !/^[a-z0-9-]+$/.test(opts.id)) {
    io.error('[synth:new] Se requiere --id <productId> en minusculas alfanumericas (ej. --id abdk1).');
    return 1;
  }
  const catalogPath = path.join(SHARED_ROOT, 'Contracts', 'suite_products.json');
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  if (!opts.ephemeral && (catalog.products || []).some((p) => p.productId === opts.id)) {
    io.error(`[synth:new] El productId "${opts.id}" ya existe en suite_products.json.`);
    return 1;
  }
  const repoName = opts.repo || opts.id.toUpperCase();
  const title = opts.title || repoName;
  const subtitle = opts.subtitle || `${title} Synthesizer`;
  const cleanClass = repoName.replace(/[^A-Za-z0-9]/g, '');
  const className = cleanClass.charAt(0).toUpperCase() + cleanClass.slice(1);
  const alloc = allocateProductIds(catalog, opts.id);
  const ctx = {
    productId: opts.id, repoName, title, subtitle, mode: opts.mode,
    className, upperId: opts.id.toUpperCase().replace(/[^A-Z0-9]/g, '_'),
    cppNs: `abd::${opts.id.replace(/[^a-z0-9]/g, '')}::plugin`,
    regNs: `${cleanClass}::Registry`,
    engineTypeId: opts.engineType || `${opts.id.replace(/^abd/, '')}_synth`,
    contractId: opts.id, parameterSpecId: `${opts.id}_parameter_spec`,
    bundleId: `com.abdsynths.${opts.id}`, themeFamily: opts.family,
    panelExport: opts.panelExport || 'createSynthPanel',
    devPort: alloc.devPort, ephemeral: opts.ephemeral,
  };
  const targetDir = opts.outDir ? path.resolve(process.cwd(), opts.outDir) : path.join(SUITE_ROOT, repoName);

  if (opts.dryRun) {
    io.log(`[synth:new] DRY-RUN OK (${ctx.productId}): dir=${targetDir}, TUID=${alloc.vst3Tuid}, AU=${alloc.auSubtype}, port=${alloc.devPort}`);
    return 0;
  }
  if (fs.existsSync(targetDir)) {
    io.error(`[synth:new] El directorio destino ya existe: ${targetDir}`);
    return 1;
  }

  const cpp = renderCmakeAndTests(ctx);
  const web = renderWebAndConfigFiles(ctx);
  const extras = renderExtras(ctx);
  const specJson = renderParamSpecJson(ctx);
  const specOut = opts.ephemeral
    ? path.join(targetDir, 'Contracts', `${ctx.parameterSpecId}.json`)
    : path.join(SHARED_ROOT, 'Contracts', `${ctx.parameterSpecId}.json`);

  writeOut(specOut, specJson);
  writeOut(path.join(targetDir, 'synth.manifest.json'), renderManifestJson(ctx));
  writeOut(path.join(targetDir, 'package.json'), web.pkg);
  writeOut(path.join(targetDir, 'vite.config.js'), web.viteCfg);
  writeOut(path.join(targetDir, 'vitest.config.js'), web.vitestCfg);
  writeOut(path.join(targetDir, 'build.bat'), web.buildBat.replace(/\r?\n/g, '\r\n'));
  writeOut(path.join(targetDir, '.gitignore'), web.gitignore);
  writeOut(path.join(targetDir, 'README.md'), extras.readme);
  writeOut(path.join(targetDir, 'CHANGELOG.md'), extras.changelog);
  writeOut(path.join(targetDir, 'HANDOFF.md'), extras.handoff);
  writeOut(path.join(targetDir, 'ROADMAP.md'), extras.roadmap);
  writeOut(path.join(targetDir, '.github', 'workflows', 'ci.yml'), extras.ciYml);
  writeOut(path.join(targetDir, '.github', 'workflows', 'release.yml'), extras.releaseYml);
  writeOut(path.join(targetDir, 'wasm', 'CMakeLists.txt'), extras.wasmCmake);
  writeOut(path.join(targetDir, 'wasm', 'build_wasm.bat'), extras.wasmBat);
  writeOut(path.join(targetDir, 'DspSources.cmake'), cpp.dspSources);
  writeOut(path.join(targetDir, 'CMakeLists.txt'), cpp.rootCmake);
  writeOut(path.join(targetDir, 'dry', 'CMakeLists.txt'), cpp.dryCmake);
  writeOut(path.join(targetDir, 'Source', 'Engine', `${ctx.className}VoiceBlueprint.h`), renderVoiceBlueprintH(ctx));
  writeOut(path.join(targetDir, 'Source', 'Plugin', `${ctx.className}PluginAdapter.h`), renderPluginAdapterH(ctx));
  writeOut(path.join(targetDir, 'Source', 'Plugin', `${ctx.className}PluginAdapter.cpp`), renderPluginAdapterCpp(ctx));
  writeOut(path.join(targetDir, 'Tests', `${ctx.className}PluginAdapterTests.cpp`), cpp.adapterTest);
  writeOut(path.join(targetDir, 'Tests', `${ctx.className}AudioThreadSafetyTests.cpp`), cpp.safetyTest);
  writeOut(path.join(targetDir, 'WebUI', 'index.html'), web.indexHtml);
  writeOut(path.join(targetDir, 'WebUI', 'contracts', 'bridge-protocol.json'), web.bridgeProtocol);
  writeOut(path.join(targetDir, 'WebUI', 'src', 'styles', `${ctx.productId}-standalone.css`), web.css);
  writeOut(path.join(targetDir, 'WebUI', 'src', 'i18n', 'index.js'), web.i18nJs);
  writeOut(path.join(targetDir, 'WebUI', 'src', 'bridge', `${ctx.productId}Bridge.js`), web.bridgeJs);
  writeOut(path.join(targetDir, 'WebUI', 'src', 'panel', 'createSynthPanel.js'), web.panelJs);
  writeOut(path.join(targetDir, 'WebUI', 'src', 'main.js'), web.mainJs);
  writeOut(path.join(targetDir, 'Tests', 'bridgeProtocol.test.js'), web.protoTest);
  writeOut(path.join(targetDir, 'Tests', 'suiteCompliance.test.js'), web.compTest);

  if (!opts.ephemeral) {
    catalog.products.push({
      productId: ctx.productId, repo: ctx.repoName, archetype: 'dedicated_synth',
      bundleId: ctx.bundleId, vst3Tuid: alloc.vst3Tuid, auSubtype: alloc.auSubtype,
      shortBadge: ctx.title.slice(0, 4).toUpperCase(), devPort: alloc.devPort,
      engineTypeId: ctx.engineTypeId, contractId: ctx.contractId, parameterSpecId: ctx.parameterSpecId,
    });
    fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  }

  const regRes = spawnSync(process.execPath, [
    path.join(SHARED_ROOT, 'Scripts', 'registry', 'cli.mjs'),
    '--input', specOut,
    '--cpp', path.join(targetDir, 'Source', 'Generated', 'ParameterRegistry.gen.h'),
    '--js', path.join(targetDir, 'WebUI', 'src', 'contracts', 'registry.gen.js'),
    '--namespace', ctx.regNs,
  ], { cwd: targetDir, encoding: 'utf8' });
  if (regRes.status !== 0) {
    io.error(`[synth:new] Error en registry/cli.mjs: ${regRes.stderr}`);
    return 1;
  }
  if (!opts.ephemeral) spawnSync('git', ['init'], { cwd: targetDir, stdio: 'ignore' });
  io.log(`[synth:new] OK -> ${targetDir} (TUID=${alloc.vst3Tuid}, AU=${alloc.auSubtype}, port=${alloc.devPort})`);
  return 0;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runSynthNew(process.argv.slice(2));
}
