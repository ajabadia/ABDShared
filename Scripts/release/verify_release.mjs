#!/usr/bin/env node
/**
 * @file verify_release.mjs
 * @brief Orquestador modular de gates de release para repositorios ABDSynths.
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(SCRIPT_DIR, '../..');

function parseArgs(argv) {
  const opts = {
    root: process.cwd(),
    buildDir: '',
    skipCleanClone: false,
    skipSecurity: false,
    skipLineLimits: false,
    skipTests: false,
    dryRun: false,
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--root' && argv[i + 1]) opts.root = path.resolve(argv[++i]);
    else if (a === '--build-dir' && argv[i + 1]) opts.buildDir = path.resolve(argv[++i]);
    else if (a === '--skip-clean-clone') opts.skipCleanClone = true;
    else if (a === '--skip-security') opts.skipSecurity = true;
    else if (a === '--skip-line-limits') opts.skipLineLimits = true;
    else if (a === '--skip-tests') opts.skipTests = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--json') opts.json = true;
  }
  return opts;
}

export function buildReleasePlan(opts) {
  const stages = [];
  const root = path.resolve(opts.root || process.cwd());

  if (!opts.skipCleanClone) {
    stages.push({
      id: 'clean-clone',
      cmd: 'python',
      args: [path.join(SHARED_ROOT, 'Scripts/release/check_clean_clone.py'), '--repo', root, '--check-dirty', '--json'],
      cwd: root,
    });
  }

  if (!opts.skipSecurity) {
    stages.push({
      id: 'security-scan',
      cmd: process.execPath,
      args: [path.join(SHARED_ROOT, 'Scripts/qa/security_scan.mjs'), '--root', root, '--json'],
      cwd: root,
    });
  }

  if (!opts.skipLineLimits) {
    stages.push({
      id: 'line-limits',
      cmd: 'python',
      args: [path.join(SHARED_ROOT, 'Scripts/hygiene/audit_line_limits.py'), '--root', root],
      cwd: root,
    });
  }

  if (!opts.skipTests) {
    const pkgPath = path.join(root, 'package.json');
    if (fs.existsSync(pkgPath)) {
      stages.push({
        id: 'js-tests',
        cmd: process.platform === 'win32' ? 'npm.cmd' : 'npm',
        args: ['test'],
        cwd: root,
      });
    }
    if (opts.buildDir && fs.existsSync(opts.buildDir)) {
      stages.push({
        id: 'cpp-ctest',
        cmd: 'ctest',
        args: ['--test-dir', opts.buildDir, '--output-on-failure'],
        cwd: root,
      });
    }
  }

  return stages;
}

export function runVerifyRelease(opts) {
  const stages = buildReleasePlan(opts);
  if (opts.dryRun) {
    return { ok: true, dryRun: true, stages: stages.map((s) => ({ id: s.id, cmd: s.cmd, args: s.args })) };
  }

  const results = [];
  let allOk = true;
  for (const s of stages) {
    const res = spawnSync(s.cmd, s.args, { cwd: s.cwd, encoding: 'utf8', stdio: 'pipe' });
    const ok = res.status === 0;
    results.push({ id: s.id, ok, status: res.status ?? -1, stderr: ok ? '' : (res.stderr || res.stdout || '').slice(0, 600) });
    if (!ok) {
      allOk = false;
      break;
    }
  }
  return { ok: allOk, dryRun: false, results };
}

if (isCliMain(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log('Usage: verify_release.mjs [--root <dir>] [--build-dir <dir>] [--skip-clean-clone] [--skip-security] [--skip-line-limits] [--skip-tests] [--dry-run] [--json]');
    process.exit(0);
  }
  const summary = runVerifyRelease(opts);
  if (opts.json) {
    console.log(JSON.stringify(summary));
  } else if (summary.dryRun) {
    for (const s of summary.stages) {
      console.log(`[dry-run] ${s.id}: ${s.cmd} ${s.args.join(' ')}`);
    }
  } else {
    for (const r of summary.results) {
      console.log(`[${r.ok ? 'PASS' : 'FAIL'}] ${r.id} (exit=${r.status})`);
      if (!r.ok && r.stderr) console.error(r.stderr);
    }
  }
  process.exit(summary.ok ? 0 : 1);
}
