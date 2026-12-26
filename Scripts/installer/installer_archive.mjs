/**
 * @file installer_archive.mjs
 * @brief Utilidades de manifiestos, descompresion ZIP y copia de binarios del instalador (< 100 lineas).
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

export function readReleaseManifest(manifestDir, productId) {
  const p = path.join(manifestDir, `${productId}.json`);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

export function pickChannelEntry(manifest, channel) {
  if (!manifest) return { version: '0.1.0', channel, assets: {}, sha256: {} };
  const ch = manifest.channels?.[channel];
  if (ch?.version) return { ...ch, channel };
  return {
    version: manifest.version || '0.1.0',
    channel: manifest.channel || 'prod',
    assets: manifest.assets || {},
    sha256: manifest.sha256 || {},
  };
}

export function copyTree(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const e of fs.readdirSync(src)) copyTree(path.join(src, e), path.join(dst, e));
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

export function extractZip(zipPath, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  if (process.platform === 'win32') {
    execFileSync('powershell.exe', ['-NoProfile', '-Command', `Expand-Archive -Path '${zipPath}' -DestinationPath '${destDir}' -Force`], { stdio: 'pipe' });
  } else {
    execFileSync('unzip', ['-o', '-q', zipPath, '-d', destDir], { stdio: 'pipe' });
  }
}

export function installFromPayload(payloadDir, roots, formats) {
  const installedFormats = [];
  const map = { clap: ['CLAP', roots.clapDir], vst3: ['VST3', roots.vst3Dir], standalone: ['Standalone', roots.standaloneDir] };
  for (const fmt of formats) {
    const entry = map[fmt];
    if (!entry) continue;
    const srcDir = path.join(payloadDir, entry[0]);
    if (!fs.existsSync(srcDir)) continue;
    copyTree(srcDir, entry[1]);
    installedFormats.push(fmt);
  }
  return installedFormats;
}
