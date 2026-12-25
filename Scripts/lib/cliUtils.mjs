/**
 * @file cliUtils.mjs
 * @brief Utilidades CLI compartidas para los scripts ESM de ABDShared/Scripts.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const normalizeEol = (s) => String(s ?? '').replace(/\r\n/g, '\n');

export function writeIfChanged(filePath, content) {
  const norm = normalizeEol(content);
  if (fs.existsSync(filePath)) {
    const prev = normalizeEol(fs.readFileSync(filePath, 'utf8'));
    if (prev === norm) return false;
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, norm, 'utf8');
  return true;
}

export function spawnCrossPlatform(cmd, args = [], options = {}) {
  if (process.platform === 'win32' && /\.(bat|cmd)$/i.test(cmd)) {
    const comspec = process.env.ComSpec || 'cmd.exe';
    return spawnSync(comspec, ['/d', '/s', '/c', cmd, ...args], { ...options, shell: false });
  }
  return spawnSync(cmd, args, { ...options, shell: false });
}

export function isCliMain(importMetaUrl, argv = process.argv) {
  if (!argv || !argv[1]) return false;
  try {
    return path.resolve(argv[1]) === path.resolve(fileURLToPath(importMetaUrl));
  } catch {
    return false;
  }
}
