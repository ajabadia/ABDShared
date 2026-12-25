#!/usr/bin/env node
/**
 * @file serve_ui_gallery.mjs
 * @brief Local HTTP server & --check validator for abd-tools ui:gallery.
 * Strictly < 170 lines.
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';
import { THEME_FAMILIES } from '../../Components/Theme/themeCatalog.js';

const SHARED_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export function checkGalleryAssets(root = SHARED_ROOT) {
  const required = [
    'demo/gallery.html',
    'demo/gallery.css',
    'demo/galleryApp.js',
    'Assets/styles/index.css',
    'Assets/styles/components/unit-kit-v3.css',
    'Contracts/roland_d50_parameter_spec.json',
  ];
  const missing = required.filter((rel) => !fs.existsSync(path.join(root, rel)));
  const indexCss = fs.existsSync(path.join(root, 'Assets/styles/index.css'))
    ? fs.readFileSync(path.join(root, 'Assets/styles/index.css'), 'utf8')
    : '';
  for (const fam of THEME_FAMILIES) {
    if (!indexCss.includes(fam.darkId.replace('-dark', ''))) missing.push(`theme:${fam.family}`);
  }
  return { ok: missing.length === 0, missing, themeFamilies: THEME_FAMILIES.length };
}

export function runUiGalleryCli(argv = [], io = { log: console.log, error: console.error }) {
  const args = Array.isArray(argv) ? argv : [];
  if (args.includes('--check')) {
    const res = checkGalleryAssets(SHARED_ROOT);
    if (!res.ok) {
      io.error(`ui:gallery --check FAILED: missing ${res.missing.join(', ')}`);
      return 1;
    }
    io.log(`ui:gallery --check OK (${res.themeFamilies} theme families, gallery ready)`);
    return 0;
  }

  const portIdx = args.indexOf('--port');
  const port = portIdx >= 0 ? Number(args[portIdx + 1]) || 5399 : 5399;
  const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    const rel = cleanUrl === '/' ? 'demo/gallery.html' : cleanUrl.replace(/^\/+/, '');
    const target = path.resolve(SHARED_ROOT, rel);
    if (!target.startsWith(SHARED_ROOT) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(target).pipe(res);
  });

  server.listen(port, '127.0.0.1', () => {
    io.log(`ABDShared UI Gallery listening at http://127.0.0.1:${port}/demo/gallery.html`);
  });
  return 0;
}

if (isCliMain(import.meta.url)) {
  const rc = runUiGalleryCli(process.argv.slice(2));
  if (process.argv.includes('--check')) process.exitCode = rc;
}
