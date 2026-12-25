#!/usr/bin/env node
/**
 * @file serve_web_hub.mjs
 * @brief Servidor web único de la suite ABDSynths (puerto 5300) con cabeceras COOP/COEP (< 155 líneas).
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';
import { handleHubApiRequest, resolveBankFallback, safeResolve } from './web_hub_api.mjs';
import { renderHubIndexHtml } from './web_hub_ui.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');
const SUITE_ROOT = path.resolve(SHARED_ROOT, '..');
const ADMIN_DIR = path.join(HERE, 'admin');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.wasm': 'application/wasm',
  '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.syx': 'application/octet-stream', '.abdbank': 'application/octet-stream',
  '.md': 'text/markdown; charset=utf-8', '.canvas': 'application/json; charset=utf-8',
};

export { renderHubIndexHtml };

export function resolveStandaloneIcon(repoDir, productId) {
  const slug = String(productId || '').toLowerCase();
  const tryFiles = (rels, status) => {
    for (const rel of rels) {
      const abs = path.join(repoDir, rel);
      if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return { iconStatus: status, iconRel: rel.replace(/\\/g, '/'), iconAbs: abs };
    }
    return null;
  };
  const canon = tryFiles([
    `Assets/icons/${slug}_512.png`, `Assets/icons/${slug}_256.png`, `Assets/icons/${slug}.png`,
    `Assets/icons/${slug}_192.png`, `Assets/icons/${slug}.webp`, `Assets/icons/${slug}_32.png`, `Assets/icons/${slug}.ico`,
    `assets/icons/${slug}_512.png`, `assets/icons/${slug}_256.png`, `assets/icons/${slug}.png`,
    `assets/icons/${slug}_192.png`, `assets/icons/${slug}_32.png`, `assets/icons/${slug}.ico`,
  ], 'canonical');
  if (canon) return canon;
  for (const sub of ['Assets', 'assets']) {
    const iconsDir = path.join(repoDir, sub, 'icons');
    if (fs.existsSync(iconsDir) && fs.statSync(iconsDir).isDirectory()) {
      const hit = fs.readdirSync(iconsDir).find((f) => /\.(png|webp|ico)$/i.test(f));
      if (hit) return { iconStatus: 'canonical', iconRel: `${sub}/icons/${hit}`, iconAbs: path.join(iconsDir, hit) };
    }
  }
  const legacy = tryFiles([
    'Resources/icons/icon_512.png', 'Resources/icons/icon_256.png', 'Resources/icons/icon_128.png',
    'Resources/icons/abyssmind.webp', 'Resources/icon_big.png', 'Resources/NEURONiK.ico', 'Resources/icon.ico',
  ], 'legacy');
  return legacy || { iconStatus: 'missing', iconRel: null, iconAbs: '' };
}

export function discoverHubProducts() {
  const catalogPath = path.join(SHARED_ROOT, 'Contracts', 'suite_products.json');
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  return (catalog.products || []).map((p) => {
    const repoName = p.repo || p.repoFolder || p.repoName || p.productId;
    if (!repoName) return null;
    const repoDir = path.join(SUITE_ROOT, repoName);
    const manPath = path.join(repoDir, 'synth.manifest.json');
    const hasManifest = fs.existsSync(manPath);
    const man = hasManifest ? JSON.parse(fs.readFileSync(manPath, 'utf8')) : null;
    const hasDist = fs.existsSync(path.join(repoDir, 'WebUI', 'dist', 'index.html'))
      || fs.existsSync(path.join(repoDir, 'Source', 'UI', 'WebUI', 'dist', 'index.html'))
      || fs.existsSync(path.join(repoDir, 'dist', 'webui', 'index.html'))
      || fs.existsSync(path.join(repoDir, 'dist', 'index.html'));
    const wasmDir = path.join(repoDir, 'WebUI', 'src', 'wasm');
    const hasWasm = fs.existsSync(wasmDir) && fs.readdirSync(wasmDir).some((f) => f.endsWith('.wasm'));
    const displayName = man?.brand?.title || p.displayName || repoName;
    const subtitle = man?.brand?.subtitle || '';
    const { iconStatus, iconRel, iconAbs } = resolveStandaloneIcon(repoDir, p.productId);
    const iconUrl = iconAbs ? `/icon/${encodeURIComponent(repoName)}?v=${Math.floor(fs.statSync(iconAbs).mtimeMs)}` : null;
    return { ...p, repoName, repoDir, displayName, subtitle, hasManifest, hasDist, hasWasm, iconStatus, iconRel, iconUrl };
  }).filter((p) => p && fs.existsSync(p.repoDir));
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

function redirect(res, location) {
  res.writeHead(302, { Location: location });
  res.end();
}

export function createWebHubServer() {
  return http.createServer((req, res) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const products = discoverHubProducts();
    const byRepo = new Map(products.map((p) => [p.repoName, p]));

    if (urlPath === '/' || urlPath === '/index.html') {
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(renderHubIndexHtml(products));
      return;
    }
    if (urlPath === '/admin') return redirect(res, '/admin/');
    if (urlPath.startsWith('/admin/')) {
      const sub = urlPath.slice('/admin/'.length) || 'index.html';
      const hit = safeResolve(ADMIN_DIR, sub);
      if (hit && fs.existsSync(hit) && fs.statSync(hit).isFile()) return sendFile(res, hit);
    }
    if (urlPath.startsWith('/api/') && handleHubApiRequest(req, res, { products, sharedRoot: SHARED_ROOT, suiteRoot: SUITE_ROOT })) {
      return;
    }
    if (urlPath === '/gallery' || urlPath === '/gallery/') {
      return redirect(res, '/shared/demo/gallery.html');
    }
    if (urlPath.startsWith('/gallery/')) {
      const hit = safeResolve(path.join(SHARED_ROOT, 'demo'), urlPath.slice('/gallery/'.length));
      if (hit && fs.existsSync(hit) && fs.statSync(hit).isFile()) return sendFile(res, hit);
    }
    if (urlPath.startsWith('/shared/')) {
      const fp = safeResolve(SHARED_ROOT, urlPath.slice('/shared/'.length));
      if (fp && fs.existsSync(fp) && fs.statSync(fp).isFile()) return sendFile(res, fp);
    }
    if (urlPath.startsWith('/banks/')) {
      const refMatch = String(req.headers.referer || '').match(/\/synth\/([^/]+)\//);
      const hit = resolveBankFallback(SUITE_ROOT, refMatch ? refMatch[1] : '', urlPath.slice('/banks/'.length), products);
      if (hit) return sendFile(res, hit);
    }
    if (urlPath.startsWith('/icon/')) {
      const repoKey = urlPath.slice('/icon/'.length).replace(/\/+$/, '');
      const prod = byRepo.get(repoKey);
      if (prod) {
        const { iconAbs } = resolveStandaloneIcon(prod.repoDir, prod.productId);
        if (iconAbs) return sendFile(res, iconAbs);
      }
    }
    const m = urlPath.match(/^\/synth\/([^/]+)(\/.*)?$/);
    if (m && byRepo.has(m[1])) {
      if (!m[2]) return redirect(res, `/synth/${encodeURIComponent(m[1])}/`);
      const prod = byRepo.get(m[1]);
      const sub = m[2].replace(/^\/+/, '') || 'index.html';
      const cands = [
        safeResolve(path.join(prod.repoDir, 'WebUI', 'dist'), sub),
        safeResolve(path.join(prod.repoDir, 'Source', 'UI', 'WebUI', 'dist'), sub),
        safeResolve(path.join(prod.repoDir, 'dist', 'webui'), sub),
        safeResolve(path.join(prod.repoDir, 'WebUI', 'public'), sub),
        safeResolve(path.join(prod.repoDir, 'Source', 'UI', 'WebUI'), sub),
        safeResolve(path.join(prod.repoDir, 'dist'), sub),
        safeResolve(path.join(prod.repoDir, 'public'), sub),
      ];
      let hit = cands.find((p) => p && fs.existsSync(p) && fs.statSync(p).isFile());
      if (!hit && sub.startsWith('banks/')) hit = resolveBankFallback(SUITE_ROOT, prod.repoName, sub.slice(6), products);
      if (hit) return sendFile(res, hit);
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  });
}

export function runWebHubCli(argv, io = { log: console.log, error: console.error }) {
  const args = argv || [];
  let port = 5300;
  let check = false;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--port' && args[i + 1]) port = Number(args[++i]) || 5300;
    else if (args[i] === '--check') check = true;
  }
  const products = discoverHubProducts();
  const html = renderHubIndexHtml(products);
  if (check) {
    const ready = products.filter((p) => p.hasManifest).length;
    io.log(`[web:hub] OK — ${products.length} productos descubiertos (${ready} con synth.manifest.json), HTML ${html.length} bytes.`);
    return products.length > 0 ? 0 : 1;
  }
  const srv = createWebHubServer();
  srv.listen(port, '127.0.0.1', () => {
    io.log(`[web:hub] Escuchando en http://127.0.0.1:${port}/ (${products.length} productos, COOP/COEP activo)`);
  });
  return 0;
}

if (isCliMain(import.meta.url)) {
  const code = runWebHubCli(process.argv.slice(2));
  if (process.argv.includes('--check')) process.exitCode = code;
}
