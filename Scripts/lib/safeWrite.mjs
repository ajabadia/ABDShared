/**
 * @file safeWrite.mjs
 * @brief Escritura protegida de informes JSON/texto: impide sobrescribir archivos ajenos sin --force.
 */

import fs from 'node:fs';
import path from 'node:path';

function recognizeOwner(text, { tool, recognize }) {
  if (typeof recognize === 'function') return Boolean(recognize(text));
  if (!text || !tool) return false;
  try {
    const parsed = JSON.parse(text);
    return Boolean(parsed && parsed.tool === tool);
  } catch {
    return false;
  }
}

export function writeReportSafely(destPath, text, { tool = '', force = false, recognize = null } = {}) {
  const abs = path.resolve(destPath);
  if (!fs.existsSync(abs)) {
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, text, 'utf8');
    return { written: true, reason: null, destination: abs };
  }

  let prev = '';
  try {
    prev = fs.readFileSync(abs, 'utf8');
  } catch (err) {
    return { written: false, reason: `Cannot read existing file: ${err.message}`, destination: abs };
  }

  if (recognizeOwner(prev, { tool, recognize })) {
    fs.writeFileSync(abs, text, 'utf8');
    return { written: true, reason: null, destination: abs };
  }

  if (force) {
    fs.writeFileSync(abs, text, 'utf8');
    return { written: true, reason: 'overwritten with force=true', destination: abs };
  }

  return {
    written: false,
    reason: `Refusing to overwrite foreign file (${abs}); pass force=true/--force to override`,
    destination: abs,
  };
}
