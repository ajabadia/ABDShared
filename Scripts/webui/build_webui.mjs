#!/usr/bin/env node
/**
 * @file build_webui.mjs
 * @brief Helpers compartidos para escritura determinista, deteccion de bare imports
 *        y verificacion del bundle dist/ en sintes ABDSynths.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const normalizeEol = (s) => String(s ?? '').replace(/\r\n/g, '\n');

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

const BARE_IMPORT_RE = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

export function findBareImports(jsText) {
  const found = [];
  const text = String(jsText ?? '');
  BARE_IMPORT_RE.lastIndex = 0;
  let match;
  while ((match = BARE_IMPORT_RE.exec(text)) !== null) {
    const spec = match[1] || match[2] || '';
    if (!spec) continue;
    if (
      spec.startsWith('./')
      || spec.startsWith('../')
      || spec.startsWith('/')
      || spec.startsWith('http://')
      || spec.startsWith('https://')
      || spec.startsWith('data:')
    ) {
      continue;
    }
    found.push(spec);
  }
  return found;
}

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

export function verifyDistBundle(distDir, { requiredFiles = ['index.html'] } = {}) {
  const errors = [];
  if (!distDir || !fs.existsSync(distDir)) {
    return { ok: false, errors: [`Missing dist directory: ${distDir}`], checkedJsFiles: 0 };
  }

  for (const rel of requiredFiles) {
    const full = path.join(distDir, rel);
    if (!fs.existsSync(full)) {
      errors.push(`Missing required dist file: ${rel}`);
    }
  }

  const allFiles = walkFiles(distDir);
  const jsFiles = allFiles.filter((f) => f.endsWith('.js') || f.endsWith('.mjs'));
  for (const file of jsFiles) {
    const bare = findBareImports(fs.readFileSync(file, 'utf8'));
    if (bare.length > 0) {
      errors.push(`Unresolved bare imports in ${path.relative(distDir, file)}: ${bare.join(', ')}`);
    }
  }

  return { ok: errors.length === 0, errors, checkedJsFiles: jsFiles.length };
}

function parseArgs(argv) {
  const out = { dist: '', required: [] };
  for (let i = 0; i < argv.length; ++i) {
    if (argv[i] === '--dist' && argv[i + 1]) out.dist = argv[++i];
    else if (argv[i] === '--require' && argv[i + 1]) out.required.push(argv[++i]);
  }
  return out;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.dist) {
    console.error('Usage: build_webui.mjs --dist <dir> [--require <relpath>...]');
    process.exit(1);
  }
  const res = verifyDistBundle(args.dist, args.required.length ? { requiredFiles: args.required } : {});
  if (!res.ok) {
    for (const err of res.errors) console.error(`ERROR: ${err}`);
    process.exit(1);
  }
  console.log(`OK: verified dist bundle (${res.checkedJsFiles} JS files, 0 bare imports)`);
}
