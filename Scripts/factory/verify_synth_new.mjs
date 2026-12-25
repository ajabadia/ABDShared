#!/usr/bin/env node
/**
 * @file verify_synth_new.mjs
 * @brief Gate efímero F5.2: genera un sinte temporal, ejecuta Vitest + CTest + higiene y lo borra.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';
import { evaluateRepoRules } from '../audit/audit_rules.mjs';
import { listFilesFast } from '../audit/suite_audit.mjs';
import { runSynthNew } from './synth_new.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');
const SUITE_ROOT = path.resolve(SHARED_ROOT, '..');

function runStep(label, cmd, args, cwd, io) {
  io.log(`[synth:verify-new] >> ${label}`);
  const res = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' && /\.cmd$/i.test(cmd) });
  if (res.status !== 0) {
    io.error(`[synth:verify-new] FALLO en "${label}" (exit=${res.status ?? 1})`);
    return false;
  }
  return true;
}

export function runVerifySynthNew(argv, io = { log: console.log, error: console.error }) {
  const withCpp = (argv || []).includes('--with-cpp');
  const withTier1 = (argv || []).includes('--with-tier1');
  const tmpName = `_tmp_ephemeral_synth_${process.pid}`;
  const tmpDir = path.join(SUITE_ROOT, tmpName);
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const py = process.platform === 'win32' ? 'python' : 'python3';

  try {
    const genCode = runSynthNew([
      '--id', 'abdephem', '--repo', tmpName, '--title', 'ABDEphem',
      '--subtitle', 'Ephemeral Factory Gate Synth', '--out-dir', tmpDir, '--ephemeral',
    ], io);
    if (genCode !== 0) return genCode;

    // Reutiliza node_modules del workspace hermano para que Vitest resuelva @abdsynths/midi-keyb offline.
    const donorNm = path.join(SUITE_ROOT, 'ABDRJV880', 'node_modules');
    const localNm = path.join(tmpDir, 'node_modules');
    if (fs.existsSync(donorNm) && !fs.existsSync(localNm)) {
      fs.symlinkSync(donorNm, localNm, 'junction');
    }

    if (!runStep('Registry check', process.execPath, [
      path.join(SHARED_ROOT, 'Scripts', 'registry', 'cli.mjs'),
      '--input', path.join(tmpDir, 'Contracts', 'abdephem_parameter_spec.json'),
      '--cpp', path.join(tmpDir, 'Source', 'Generated', 'ParameterRegistry.gen.h'),
      '--js', path.join(tmpDir, 'WebUI', 'src', 'contracts', 'registry.gen.js'),
      '--namespace', `${tmpName.replace(/[^A-Za-z0-9]/g, '')}::Registry`,
      '--check',
    ], tmpDir, io)) return 1;

    for (const reqFile of ['README.md', 'CHANGELOG.md', 'HANDOFF.md', 'ROADMAP.md', 'wasm/CMakeLists.txt', 'wasm/build_wasm.bat', '.github/workflows/ci.yml', '.github/workflows/release.yml']) {
      if (!fs.existsSync(path.join(tmpDir, reqFile))) {
        io.error(`[synth:verify-new] Falta archivo generado obligatorio: ${reqFile}`);
        return 1;
      }
    }
    if (!runStep('Line limits', py, [path.join(SHARED_ROOT, 'Scripts', 'hygiene', 'audit_line_limits.py'), '--root', '.', '--strict'], tmpDir, io)) return 1;
    const auditHits = evaluateRepoRules({ repo: tmpName, requiresManifest: true, hasManifest: true }, listFilesFast(tmpDir), { minSeverity: 'cosmetic' });
    if (auditHits.length > 0) {
      io.error(`[synth:verify-new] FALLO en "Zero-JUCE & Factory Rule Audit": ${JSON.stringify(auditHits)}`);
      return 1;
    }
    io.log('[synth:verify-new] >> Zero-JUCE & Factory Rule Audit (0 hallazgos)');
    if (!runStep('Security scan', process.execPath, [path.join(SHARED_ROOT, 'Scripts', 'qa', 'security_scan.mjs'), '--root', 'WebUI'], tmpDir, io)) return 1;
    if (!runStep('Vitest certification', npx, ['vitest', 'run'], tmpDir, io)) return 1;

    if (withCpp) {
      const bDir = path.join(tmpDir, 'build-headless');
      if (!runStep('CMake configure', 'cmake', ['-S', '.', '-B', bDir], tmpDir, io)) return 1;
      if (!runStep('CMake build', 'cmake', ['--build', bDir, '--config', 'Release', '--target', `${tmpName}_PluginAdapterTests`, `${tmpName}_AudioThreadSafetyTests`, '--parallel'], tmpDir, io)) return 1;
      if (!runStep('CTest', 'ctest', ['--test-dir', bDir, '-C', 'Release', '--output-on-failure'], tmpDir, io)) return 1;
    }

    if (withTier1) {
      if (!runStep('Vite build', npx, ['vite', 'build'], tmpDir, io)) return 1;
      const dDir = path.join(tmpDir, 'build-dry');
      if (!runStep('Dry CMake configure', 'cmake', ['-S', 'dry', '-B', dDir], tmpDir, io)) return 1;
      if (!runStep('Dry Tier1Gate build', 'cmake', ['--build', dDir, '--config', 'Release', '--target', `${tmpName}_Tier1Gate`, '--parallel'], tmpDir, io)) return 1;
      const gateExe = path.join(dDir, 'Release', `${tmpName}_Tier1Gate${process.platform === 'win32' ? '.exe' : ''}`);
      const goldenPath = path.join(tmpDir, 'Tests', 'fixtures', 'golden_audio.json');
      fs.mkdirSync(path.dirname(goldenPath), { recursive: true });
      if (!runStep('Generate golden_audio.json', gateExe, ['--write-golden', goldenPath], tmpDir, io)) return 1;
      if (!runStep('Dry Tier1Gate CTest', 'ctest', ['--test-dir', dDir, '-C', 'Release', '--output-on-failure'], tmpDir, io)) return 1;
    }

    io.log('[synth:verify-new] OK — Sinte efímero generado, validado y certificado al 100 %.');
    return 0;
  } finally {
    const localNm = path.join(tmpDir, 'node_modules');
    try { if (fs.existsSync(localNm) && fs.lstatSync(localNm).isSymbolicLink()) fs.unlinkSync(localNm); } catch { /* ignore */ }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runVerifySynthNew(process.argv.slice(2));
}
