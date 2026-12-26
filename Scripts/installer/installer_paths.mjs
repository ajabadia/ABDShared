#!/usr/bin/env node
/**
 * @file installer_paths.mjs
 * @brief Resolucion de rutas de instalacion (CLAP, VST3, Standalone), staging y estado del instalador.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const SHARED_ROOT = path.resolve(THIS_DIR, '../..');
export const SUITE_ROOT = path.resolve(SHARED_ROOT, '..');

export function resolveSuiteRoots(opts = {}) {
  const sharedRoot = path.resolve(opts.sharedRoot || SHARED_ROOT);
  const suiteRoot = path.resolve(opts.suiteRoot || path.resolve(sharedRoot, '..'));
  const stagingRoot = path.resolve(opts.stagingDir || path.join(suiteRoot, '_releases_staging'));
  const releasesRepoDir = path.resolve(opts.releasesDir || path.join(suiteRoot, 'ABDSynths-releases'));
  return { sharedRoot, suiteRoot, stagingRoot, releasesRepoDir };
}

export function resolveInstallRoots(explicitInstallRoot = '') {
  if (explicitInstallRoot) {
    const root = path.resolve(explicitInstallRoot);
    return {
      mode: 'custom',
      root,
      clapDir: path.join(root, 'CLAP'),
      vst3Dir: path.join(root, 'VST3'),
      standaloneDir: path.join(root, 'Standalone'),
      statePath: path.join(root, 'abdsynths_installed.json'),
    };
  }
  if (process.platform === 'win32') {
    const common = process.env.COMMONPROGRAMFILES || 'C:\\Program Files\\Common Files';
    const localApp = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return {
      mode: 'system',
      root: path.join(localApp, 'ABDSynths'),
      clapDir: path.join(common, 'CLAP', 'ABDSynths'),
      vst3Dir: path.join(common, 'VST3', 'ABDSynths'),
      standaloneDir: path.join(localApp, 'Programs', 'ABDSynths', 'Standalone'),
      statePath: path.join(appData, 'ABDSynths', 'installed_state.json'),
    };
  }
  if (process.platform === 'darwin') {
    const home = os.homedir();
    return {
      mode: 'system',
      root: path.join(home, 'Applications', 'ABDSynths'),
      clapDir: path.join(home, 'Library', 'Audio', 'Plug-Ins', 'CLAP', 'ABDSynths'),
      vst3Dir: path.join(home, 'Library', 'Audio', 'Plug-Ins', 'VST3', 'ABDSynths'),
      standaloneDir: path.join(home, 'Applications', 'ABDSynths'),
      statePath: path.join(home, 'Library', 'Application Support', 'ABDSynths', 'installed_state.json'),
    };
  }
  const home = os.homedir();
  const xdg = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
  return {
    mode: 'system',
    root: path.join(home, '.local', 'share', 'ABDSynths'),
    clapDir: path.join(home, '.clap', 'ABDSynths'),
    vst3Dir: path.join(home, '.vst3', 'ABDSynths'),
    standaloneDir: path.join(home, '.local', 'bin', 'ABDSynths'),
    statePath: path.join(xdg, 'ABDSynths', 'installed_state.json'),
  };
}

export function loadSuiteProducts(sharedRoot = SHARED_ROOT) {
  const catalogPath = path.join(sharedRoot, 'Contracts', 'suite_products.json');
  const parsed = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  return parsed.products || [];
}

export function readInstalledState(statePath) {
  try {
    if (!fs.existsSync(statePath)) return { schemaVersion: 1, products: {} };
    const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    return { schemaVersion: 1, products: parsed?.products || {} };
  } catch {
    return { schemaVersion: 1, products: {} };
  }
}

export function writeInstalledState(statePath, state) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  const tmp = `${statePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  fs.renameSync(tmp, statePath);
}

export function currentOsKey() {
  if (process.platform === 'win32') return 'windows';
  if (process.platform === 'darwin') return 'macos';
  return 'linux';
}
