#!/usr/bin/env node
/**
 * @file synth_build.mjs
 * @brief Orquestador unificado multiplataforma (win-x64, win-x86, linux-x64, macos-universal, rpi-arm64, embedded-float32).
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');
const SUITE_ROOT = path.resolve(SHARED_ROOT, '..');
const DEFAULT_EMSDK_BAT = 'D:\\desarrollos\\emsdk\\emsdk_env.bat';

const TARGET_PRESETS = Object.freeze({
  host: { cmakeArgs: [], buildSubdir: 'build-dry', canRunTests: true },
  'win-x64': { cmakeArgs: ['-A', 'x64'], buildSubdir: 'build-win-x64', canRunTests: true },
  'win-x86': { cmakeArgs: ['-A', 'Win32'], buildSubdir: 'build-win-x86', canRunTests: false },
  'linux-x64': { cmakeArgs: [], buildSubdir: 'build-linux-x64', canRunTests: true },
  'macos-universal': { cmakeArgs: ['-DCMAKE_OSX_ARCHITECTURES=x86_64;arm64'], buildSubdir: 'build-macos-univ', canRunTests: true },
  'rpi-arm64': { cmakeArgs: ['-DCMAKE_SYSTEM_NAME=Linux', '-DCMAKE_SYSTEM_PROCESSOR=aarch64'], buildSubdir: 'build-rpi-arm64', canRunTests: false },
  'embedded-float32': { cmakeArgs: ['-DABD_EMBEDDED_FLOAT32=1', '-DABD_EMBEDDED_STATIC=1'], buildSubdir: 'build-embedded', canRunTests: false },
});

function parseArgs(argv) {
  const out = {
    repo: '.', target: 'host', config: 'Release', formats: 'all',
    dryRun: false, check: false, skipTests: false, skipWasm: false, skipNative: false, skipWebui: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--repo' && argv[i + 1]) out.repo = argv[++i];
    else if (a === '--target' && argv[i + 1]) out.target = argv[++i];
    else if (a === '--config' && argv[i + 1]) out.config = argv[++i];
    else if (a === '--formats' && argv[i + 1]) out.formats = argv[++i];
    else if (a === '--dry-run') out.dryRun = true;
    else if (a === '--check') out.check = true;
    else if (a === '--skip-tests') out.skipTests = true;
    else if (a === '--skip-wasm') out.skipWasm = true;
    else if (a === '--skip-native') out.skipNative = true;
    else if (a === '--skip-webui') out.skipWebui = true;
  }
  return out;
}

function runStep(label, cmd, args, cwd, dryRun, io) {
  io.log(`[synth:build] >> ${label}: ${cmd} ${args.join(' ')}`);
  if (dryRun) return true;
  const res = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' && /\.(bat|cmd)$/i.test(cmd) });
  if (res.status !== 0) {
    io.error(`[synth:build] ERROR en "${label}" (exit=${res.status ?? 1})`);
    return false;
  }
  return true;
}

function resolveRepo(repoArg) {
  const direct = path.resolve(process.cwd(), repoArg);
  if (fs.existsSync(path.join(direct, 'synth.manifest.json'))) return direct;
  const sib = path.join(SUITE_ROOT, repoArg);
  return fs.existsSync(sib) ? sib : direct;
}

export function runSynthBuild(argv, io = { log: console.log, error: console.error }) {
  const opts = parseArgs(argv);
  const preset = TARGET_PRESETS[opts.target];
  if (!preset) {
    io.error(`[synth:build] Target no soportado: ${opts.target}. Validos: ${Object.keys(TARGET_PRESETS).join(', ')}`);
    return 1;
  }
  const synthRoot = resolveRepo(opts.repo);
  const manifestPath = path.join(synthRoot, 'synth.manifest.json');
  if (!fs.existsSync(manifestPath)) {
    io.error(`[synth:build] Falta synth.manifest.json en ${synthRoot}`);
    return 1;
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const dryMode = opts.dryRun || opts.check;
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const py = process.platform === 'win32' ? 'python' : 'python3';

  const specPath = path.join(SHARED_ROOT, 'Contracts', `${manifest.engine.parameterSpecId}.json`);
  const nsPrefix = (manifest.brand?.title || path.basename(synthRoot)).replace(/[^A-Za-z0-9_]/g, '');
  if (fs.existsSync(specPath)) {
    if (!runStep('Registry check', process.execPath, [
      path.join(SHARED_ROOT, 'Scripts', 'registry', 'cli.mjs'),
      '--input', specPath,
      '--cpp', path.join(synthRoot, 'Source', 'Generated', 'ParameterRegistry.gen.h'),
      '--js', path.join(synthRoot, 'WebUI', 'src', 'contracts', 'registry.gen.js'),
      '--namespace', `${nsPrefix}::Registry`,
      '--check',
    ], synthRoot, dryMode, io)) return 1;
  }

  if (!runStep('Security scan', process.execPath, [path.join(SHARED_ROOT, 'Scripts', 'qa', 'security_scan.mjs'), '--root', 'WebUI'], synthRoot, dryMode, io)) return 1;
  if (!runStep('Line limits', py, [path.join(SHARED_ROOT, 'Scripts', 'hygiene', 'audit_line_limits.py'), '--root', '.'], synthRoot, dryMode, io)) return 1;

  if (!opts.skipTests && preset.canRunTests && fs.existsSync(path.join(synthRoot, 'CMakeLists.txt'))) {
    const hDir = path.join(synthRoot, 'build-headless');
    const sharedCodeCmake = path.join(SHARED_ROOT, 'Code').replace(/\\/g, '/');
    if (!runStep('Headless configure', 'cmake', ['-S', '.', '-B', hDir, `-DCMAKE_BUILD_TYPE=${opts.config}`, `-DABDSHARED_CODE_DIR=${sharedCodeCmake}`], synthRoot, dryMode, io)) return 1;
    if (!runStep('Headless build', 'cmake', ['--build', hDir, '--config', opts.config, '--parallel'], synthRoot, dryMode, io)) return 1;
    if (!runStep('Headless CTest', 'ctest', ['--test-dir', hDir, '-C', opts.config, '--output-on-failure'], synthRoot, dryMode, io)) return 1;
  }

  if (!opts.skipTests && fs.existsSync(path.join(synthRoot, 'package.json'))) {
    if (!runStep('Vitest', npx, ['vitest', 'run'], synthRoot, dryMode, io)) return 1;
  }

  const wasmBat = path.join(synthRoot, 'wasm', 'build_wasm.bat');
  if (!opts.skipWasm && process.platform === 'win32' && fs.existsSync(wasmBat) && (fs.existsSync(DEFAULT_EMSDK_BAT) || process.env.EMSDK)) {
    if (!runStep('WASM build', wasmBat, [], path.join(synthRoot, 'wasm'), dryMode, io)) return 1;
  }

  if (!opts.skipWebui && fs.existsSync(path.join(synthRoot, 'WebUI'))) {
    if (!runStep('Vite WebUI build', npx, ['vite', 'build'], synthRoot, dryMode, io)) return 1;
    if (!runStep('Verify WebUI dist', process.execPath, [path.join(SHARED_ROOT, 'Scripts', 'webui', 'build_webui.mjs'), '--dist', path.join(synthRoot, 'WebUI', 'dist')], synthRoot, dryMode, io)) return 1;
  }

  const dryCmake = path.join(synthRoot, 'dry', 'CMakeLists.txt');
  if (!opts.skipNative && fs.existsSync(dryCmake)) {
    const nDir = path.join(synthRoot, preset.buildSubdir);
    const title = manifest.brand?.title || path.basename(synthRoot);
    const sharedCodeCmake = path.join(SHARED_ROOT, 'Code').replace(/\\/g, '/');
    const cfgArgs = ['-S', path.join(synthRoot, 'dry'), '-B', nDir, `-DCMAKE_BUILD_TYPE=${opts.config}`, `-DABDSHARED_CODE_DIR=${sharedCodeCmake}`, '-DABD_AUTO_BUILD_WEBUI=OFF', ...preset.cmakeArgs];
    if (!runStep(`Native configure (${opts.target})`, 'cmake', cfgArgs, synthRoot, dryMode, io)) return 1;
    const defaultFmts = process.platform === 'darwin'
      ? [`${title}_CLAP`, `${title}_VST3`, `${title}_VST2`, `${title}_AUv2`, `${title}_Standalone`]
      : [`${title}_CLAP`, `${title}_VST3`, `${title}_VST2`, `${title}_Standalone`];
    const tgts = opts.formats === 'all' ? defaultFmts : opts.formats.split(',').map((f) => `${title}_${f.trim()}`);
    if (!runStep(`Native build (${opts.target})`, 'cmake', ['--build', nDir, '--config', opts.config, '--target', ...tgts, '--parallel'], synthRoot, dryMode, io)) return 1;
    const binDir = fs.existsSync(path.join(nDir, opts.config)) ? path.join(nDir, opts.config) : nDir;
    if (!dryMode && fs.existsSync(binDir)) {
      const candPaths = [
        path.join(binDir, `${title}.exe`),
        path.join(binDir, title),
        path.join(binDir, `${title}.clap`),
        path.join(binDir, `${title}.app`, 'Contents', 'MacOS', title),
        path.join(binDir, `${title}.clap`, 'Contents', 'MacOS', title),
      ];
      const probeBin = candPaths.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
      if (probeBin) {
        if (!runStep(`Verify embedded bundle (${path.basename(probeBin)})`, process.execPath, [path.join(SHARED_ROOT, 'Scripts', 'webui', 'verify_embedded_bundle.mjs'), '--binary', probeBin, '--require', 'index.html', '--require', 'assets/'], synthRoot, false, io)) return 1;
      }
    }
  }
  io.log(`[synth:build] OK (${manifest.productId}, target=${opts.target}${dryMode ? ', dry-run' : ''})`);
  return 0;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runSynthBuild(process.argv.slice(2));
}
