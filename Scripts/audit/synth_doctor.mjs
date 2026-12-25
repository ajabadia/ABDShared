#!/usr/bin/env node
/**
 * @file synth_doctor.mjs
 * @brief Diagnóstico de madurez Synth Factory v3 y despliegue automático (--fix) de synth.manifest.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';
import { listFilesFast, resolveAuditTargets } from './suite_audit.mjs';
import { evaluateRepoRules } from './audit_rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');

const THEME_BY_PRODUCT = Object.freeze({
  abdaxionikvs: 'neuron', abdcz101: 'cz101', abdeep: 'deepmind', abdemltri: 'emulator1',
  abdjunio601: 'juno106', abdmcs48se: 'ms2000', abdmikrovius: 'virus-snow', abdms2000: 'ms2000',
  abdneural: 'neuron', abdpro008: 'pro800', abdrd110: 'd110', abdrd50: 'd50', abdrd70: 'd70',
  abdrjv880: 'jv880', abdrmc303: 'mc303', abdrmt32: 'mt32', abdrs760: 's760', abdru220: 'u220',
  abdmcx0x: 'mcx0x', abdmodular: 'modular',
});

function buildManifestForProduct(p, catalogEntry) {
  let subtitle = `${p.repo} Synthesizer`;
  if (catalogEntry.contractId) {
    const cPath = path.join(SHARED_ROOT, 'Contracts', `${catalogEntry.contractId}.json`);
    if (fs.existsSync(cPath)) {
      const c = JSON.parse(fs.readFileSync(cPath, 'utf8'));
      if (c.displayName) subtitle = String(c.displayName).slice(0, 80);
    }
  }
  return {
    $schema: '../ABDShared/Contracts/synth_manifest.schema.json',
    schemaVersion: '1.0.0',
    productId: p.productId,
    archetype: p.archetype,
    brand: { title: p.repo, subtitle },
    theme: { defaultFamily: THEME_BY_PRODUCT[p.productId] || 'd50', defaultPolarity: 'dark', chassisMaterial: 'anodized-dark', cheekStyle: 'none' },
    engine: {
      typeId: catalogEntry.engineTypeId ?? null,
      contractId: catalogEntry.contractId ?? null,
      parameterSpecId: catalogEntry.parameterSpecId ?? null,
      modulationMatrixId: null,
      surfaceMode: p.archetype === 'workstation_host' ? 'console_multipage' : 'unitkit_blocks',
    },
    banks: { mode: p.productId === 'abdrs760' || p.productId === 'abdemltri' ? 'sampler' : 'abdbank', abdModelFolder: p.repo, scopeModels: [p.productId], graduatesFromBaseRompler: p.archetype === 'dedicated_synth' },
    fxRack: [],
    tools: { arpeggiator: true, chordModal: false, mpcPads: true, pianoRoll: true, controlSequencer: false, midiLearn: true, performanceDeck: false, liveSysExInspector: false },
    custom: { cppHooks: null, webEntry: null },
  };
}

export function runSynthDoctor(argv, io = { log: console.log, error: console.error }) {
  const args = argv || [];
  const fix = args.includes('--fix');
  const all = args.includes('--all');
  const repoIdx = args.indexOf('--repo');
  const scope = (!all && repoIdx >= 0 && args[repoIdx + 1]) ? `repo:${args[repoIdx + 1]}` : 'suite';

  const catalog = JSON.parse(fs.readFileSync(path.join(SHARED_ROOT, 'Contracts', 'suite_products.json'), 'utf8'));
  const byId = new Map((catalog.products || []).map((x) => [x.productId, x]));
  const targets = resolveAuditTargets(scope).filter((t) => t.requiresManifest);

  let fixedCount = 0;
  for (const t of targets) {
    const manPath = path.join(t.dir, 'synth.manifest.json');
    if (fix && !fs.existsSync(manPath)) {
      const cat = byId.get(t.productId) || {};
      fs.writeFileSync(manPath, JSON.stringify(buildManifestForProduct(t, cat), null, 2) + '\n', 'utf8');
      t.hasManifest = true;
      fixedCount += 1;
    }
    const localFiles = listFilesFast(t.dir);
    const issues = evaluateRepoRules(t, localFiles, { minSeverity: 'medium' });
    const juceCount = issues.filter((f) => f.ruleId === 'ARCH-001').length;
    const score = Math.max(0, 100 - issues.length * 10);
    io.log(`  ${t.repo.padEnd(16)} | score=${String(score).padStart(3)}% | manifest=${t.hasManifest ? 'OK' : 'MISSING'} | juce=${juceCount} | issues=${issues.length}`);
  }
  io.log(`[synth:doctor] Evaluados ${targets.length} productos (manifiestos creados con --fix: ${fixedCount}).`);
  return 0;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runSynthDoctor(process.argv.slice(2));
}
