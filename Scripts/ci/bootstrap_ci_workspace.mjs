#!/usr/bin/env node
/**
 * @file bootstrap_ci_workspace.mjs
 * @brief Prepara SDKs de ABDShared/SDKs y el workspace pnpm raiz para runners CI limpios.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_SHARED_ROOT = path.resolve(HERE, '..', '..');
const DEFAULT_SUITE_ROOT = path.resolve(DEFAULT_SHARED_ROOT, '..');
const PINS_FILE = path.join(HERE, 'sdk-pins.json');

function parseArgs(argv) {
  const out = { repo: '', suiteRoot: '', skipSdks: false, skipWorkspace: false, dryRun: false, check: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--repo' && argv[i + 1]) out.repo = argv[++i];
    else if (a === '--suite-root' && argv[i + 1]) out.suiteRoot = argv[++i];
    else if (a === '--skip-sdks') out.skipSdks = true;
    else if (a === '--skip-workspace') out.skipWorkspace = true;
    else if (a === '--dry-run') out.dryRun = true;
    else if (a === '--check') out.check = true;
  }
  return out;
}

export function loadSdkPins(pinsPath = PINS_FILE) {
  return JSON.parse(fs.readFileSync(pinsPath, 'utf8'));
}

export function patchLibremidiMsvc(sdksDir, io = console) {
  const hdr = path.join(sdksDir, 'libremidi', 'include', 'libremidi', 'system_error2.hpp');
  if (!fs.existsSync(hdr)) return false;
  let src = fs.readFileSync(hdr, 'utf8');
  const orig = src;
  const legacyPat = '#if !defined(_MSC_VER) || _MSC_VER < 1950';
  if (src.includes(legacyPat)) {
    src = src.replaceAll(legacyPat, '#if !defined(_MSC_VER)');
  }
  src = src.replace(
    /static error_value<> copy_constructor\(const error& e\) noexcept\(\r?\n(\s+std::is_nothrow_copy_constructible<T>::value\r?\n\s+&& std::is_nothrow_move_constructible<T>::value\r?\n\s+\))/,
    'static error_value<> copy_constructor(const error& e)\n#if !defined(_MSC_VER)\n      noexcept(\n$1\n#endif',
  );
  src = src.replace(
    /static error_value<> move_constructor\(error&& e\) noexcept\(\r?\n(\s+std::is_nothrow_move_constructible<T>::value\r?\n\s+\))/,
    'static error_value<> move_constructor(error&& e)\n#if !defined(_MSC_VER)\n      noexcept(\n$1\n#endif',
  );
  if (src === orig) return false;
  fs.writeFileSync(hdr, src, 'utf8');
  io.log('[ci:bootstrap] Parche MSVC aplicado en libremidi/system_error2.hpp');
  return true;
}

export function ensureSdks({ sharedRoot, pins, dryRun = false, check = false, io = console, execFn = execFileSync }) {
  const sdksDir = path.join(sharedRoot, 'SDKs');
  const missing = [];
  for (const [name, cfg] of Object.entries(pins)) {
    const dest = path.join(sdksDir, name);
    const probePath = path.join(dest, cfg.probe);
    if (fs.existsSync(probePath)) continue;
    missing.push(name);
    if (check || dryRun) {
      io.log(`[ci:bootstrap] SDK faltante (${check ? 'check' : 'dry-run'}): ${name} -> ${cfg.commit}`);
      continue;
    }
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(sdksDir, { recursive: true });
    const cloneArgs = ['clone', '--quiet', ...(cfg.submodules ? ['--recurse-submodules'] : []), cfg.repo, dest];
    execFn('git', cloneArgs, { stdio: 'inherit' });
    execFn('git', ['-C', dest, 'checkout', '--quiet', cfg.commit], { stdio: 'inherit' });
    if (cfg.submodules) {
      execFn('git', ['-C', dest, 'submodule', 'update', '--init', '--recursive', '--quiet'], { stdio: 'inherit' });
    }
    io.log(`[ci:bootstrap] SDK instalado: ${name} @ ${cfg.commit.slice(0, 10)}`);
  }
  if (!check && !dryRun) patchLibremidiMsvc(sdksDir, io);
  return missing;
}

export function ensurePnpmWorkspace({ suiteRoot, synthRepo = '', dryRun = false, check = false, io = console }) {
  const pkgPath = path.join(suiteRoot, 'package.json');
  const wsPath = path.join(suiteRoot, 'pnpm-workspace.yaml');
  const actions = [];

  if (!fs.existsSync(pkgPath)) {
    actions.push('package.json');
    if (!check && !dryRun) {
      const pkg = { name: 'abdsynths-ci-workspace', version: '0.1.0', private: true, type: 'module', packageManager: 'pnpm@12.8.1' };
      fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
    }
  }

  if (!fs.existsSync(wsPath)) {
    actions.push('pnpm-workspace.yaml');
    if (!check && !dryRun) {
      const pkgs = [
        'ABDShared', 'ABDShared/Code/MidiKeyboard', 'ABDShared/Code/Scope/WebUI',
        'ABDShared/Components/I18n', 'ABDShared/Contracts', 'ABDBankManager/packages/*',
      ];
      if (synthRepo) {
        const wsTarget = synthRepo === 'ABDNeural' ? 'ABDNeural/WebUI' : synthRepo;
        if (!pkgs.includes(wsTarget)) pkgs.push(wsTarget);
      }
      const yaml = [
        'packages:', ...pkgs.map((p) => `  - ${p}`), '',
        'allowBuilds:', '  core-js: false', '  esbuild: true', '  midi: false', '  puppeteer: false', '',
      ].join('\n');
      fs.writeFileSync(wsPath, yaml, 'utf8');
    }
  }

  if (actions.length > 0) io.log(`[ci:bootstrap] Workspace generado: ${actions.join(', ')}`);
  return actions;
}

export function runBootstrapCiWorkspace(argv = [], io = console) {
  const opts = parseArgs(argv);
  const suiteRoot = opts.suiteRoot ? path.resolve(opts.suiteRoot) : DEFAULT_SUITE_ROOT;
  const sharedRoot = opts.suiteRoot ? path.join(suiteRoot, 'ABDShared') : DEFAULT_SHARED_ROOT;
  const pins = loadSdkPins();

  const missingSdks = opts.skipSdks
    ? []
    : ensureSdks({ sharedRoot, pins, dryRun: opts.dryRun, check: opts.check, io });
  const missingWs = opts.skipWorkspace
    ? []
    : ensurePnpmWorkspace({ suiteRoot, synthRepo: opts.repo, dryRun: opts.dryRun, check: opts.check, io });

  if (opts.check && (missingSdks.length > 0 || missingWs.length > 0)) {
    io.error(`[ci:bootstrap] Faltan recursos: sdks=[${missingSdks.join(',')}] workspace=[${missingWs.join(',')}]`);
    return 1;
  }
  io.log(`[ci:bootstrap] OK (suiteRoot=${suiteRoot}, sdks=${Object.keys(pins).length})`);
  return 0;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runBootstrapCiWorkspace(process.argv.slice(2));
}
