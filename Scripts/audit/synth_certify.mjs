#!/usr/bin/env node
/**
 * @file synth_certify.mjs
 * @brief Gate único de certificación de un sinte (Zero-JUCE, manifiesto, seguridad, C++20 CTest).
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';
import { SEVERITY_RANK, evaluateRepoRules } from './audit_rules.mjs';
import { listFilesFast, resolveAuditTargets } from './suite_audit.mjs';
import { runSynthSnapshot } from '../release/snapshot_synth.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');

function parseArgs(argv) {
  const out = { repo: '', snapshot: false, withCpp: false, keepBuild: false, failOn: 'high' };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--repo' && argv[i + 1]) out.repo = argv[++i];
    else if (a === '--snapshot') out.snapshot = true;
    else if (a === '--with-cpp') out.withCpp = true;
    else if (a === '--keep-build') out.keepBuild = true;
    else if (a === '--fail-on' && argv[i + 1]) out.failOn = argv[++i];
  }
  return out;
}

function runCmd(label, cmd, args, cwd, io) {
  io.log(`[synth:certify] >> ${label}`);
  const res = spawnSync(cmd, args, { cwd, stdio: 'inherit' });
  if (res.status !== 0) {
    io.error(`[synth:certify] FALLO en "${label}" (exit=${res.status ?? 1})`);
    return false;
  }
  return true;
}

export function runSynthCertify(argv, io = { log: console.log, error: console.error }) {
  const opts = parseArgs(argv);
  if (!opts.repo) {
    io.error('[synth:certify] Se requiere --repo <productId|repoName>');
    return 1;
  }
  const matches = resolveAuditTargets(`repo:${opts.repo}`);
  if (matches.length === 0) {
    io.error(`[synth:certify] Producto no encontrado en suite_products.json: ${opts.repo}`);
    return 1;
  }
  const target = matches[0];
  if (target.requiresManifest && !target.hasManifest) {
    io.error(`[synth:certify] Falta synth.manifest.json en ${target.repo}`);
    return 1;
  }

  if (opts.snapshot && runSynthSnapshot(['--repo', target.repo], io) !== 0) return 1;

  const files = listFilesFast(target.dir);
  const findings = evaluateRepoRules(target, files, { minSeverity: 'cosmetic' });
  const juceHits = findings.filter((f) => f.ruleId === 'ARCH-001');
  if (juceHits.length > 0) {
    io.error(`[synth:certify] FALLO Zero-JUCE (${target.repo}): ${juceHits.length} archivos con ARCH-001`);
    for (const h of juceHits.slice(0, 15)) io.error(`  - ${h.file}:${h.line}`);
    return 1;
  }
  const threshold = SEVERITY_RANK[opts.failOn] ?? SEVERITY_RANK.high;
  const blocking = findings.filter((f) => (SEVERITY_RANK[f.severity] ?? 0) >= threshold);
  if (blocking.length > 0) {
    io.error(`[synth:certify] FALLO auditoría (${target.repo}): ${blocking.length} hallazgos >= ${opts.failOn}`);
    for (const b of blocking.slice(0, 15)) io.error(`  - [${b.severity}] ${b.ruleId} ${b.file}:${b.line}`);
    return 1;
  }

  if (fs.existsSync(path.join(target.dir, 'WebUI', 'src'))) {
    if (!runCmd('Security scan WebUI', process.execPath, [
      path.join(SHARED_ROOT, 'Scripts', 'qa', 'security_scan.mjs'), '--root', 'WebUI',
    ], target.dir, io)) return 1;
  }

  if (opts.withCpp) {
    const bDir = path.join(target.dir, 'build-certify');
    try {
      if (!runCmd('CMake configure (C++20)', 'cmake', ['-S', '.', '-B', bDir], target.dir, io)) return 1;
      if (!runCmd('CMake build Release', 'cmake', ['--build', bDir, '--config', 'Release', '--parallel'], target.dir, io)) return 1;
      if (!runCmd('CTest C++20', 'ctest', ['--test-dir', bDir, '-C', 'Release', '--output-on-failure'], target.dir, io)) return 1;
    } finally {
      if (!opts.keepBuild) fs.rmSync(bDir, { recursive: true, force: true });
    }
  }

  io.log(`[synth:certify] OK — ${target.repo} certificado (Zero-JUCE=OK, bloqueantes=0${opts.withCpp ? ', CTest=PASS' : ''}).`);
  return 0;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runSynthCertify(process.argv.slice(2));
}
