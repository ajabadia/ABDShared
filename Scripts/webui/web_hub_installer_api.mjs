/**
 * @file web_hub_installer_api.mjs
 * @brief Endpoints JSON del instalador/empaquetador para /admin/ (< 160 lineas).
 */

import path from 'node:path';
import { getSuiteInstallStatus, installOrUpdateProducts } from '../installer/suite_installer.mjs';
import { packageProduct } from '../installer/synth_packager.mjs';
import { loadSuiteProducts } from '../installer/installer_paths.mjs';

const VALID_CHANNELS = new Set(['prod', 'beta', 'alpha']);

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data, null, 2));
}

export function handleInstallerRoutes(u, req, res, { sharedRoot, suiteRoot }) {
  const p = u.pathname;
  if (!p.startsWith('/api/installer/')) return false;

  const channelRaw = String(u.searchParams.get('channel') || 'prod').toLowerCase();
  const channel = VALID_CHANNELS.has(channelRaw) ? channelRaw : 'prod';
  const productId = String(u.searchParams.get('product') || '').toLowerCase();
  const installRoot = String(u.searchParams.get('installRoot') || '');
  const workingFolder = String(u.searchParams.get('workingFolder') || '');
  const withBanks = u.searchParams.get('withBanks') === '1';

  if (p === '/api/installer/status') {
    const status = getSuiteInstallStatus({ sharedRoot, suiteRoot, channel, installRoot });
    return sendJson(res, 200, status), true;
  }

  if ((p === '/api/installer/package' || p === '/api/installer/install') && req.method === 'POST') {
    if (productId && !/^[a-z0-9_-]+$/.test(productId)) {
      return sendJson(res, 400, { ok: false, error: 'productId invalido' }), true;
    }
    const products = loadSuiteProducts(sharedRoot);
    const targets = productId
      ? products.filter((item) => item.productId === productId)
      : products;
    if (targets.length === 0) {
      return sendJson(res, 404, { ok: false, error: 'Producto no encontrado' }), true;
    }

    if (p === '/api/installer/package') {
      const results = targets.map((item) => packageProduct(item, { sharedRoot, suiteRoot, channel }));
      return sendJson(res, 200, { ok: true, count: results.length, results }), true;
    }

    const out = installOrUpdateProducts(targets, {
      sharedRoot, suiteRoot, channel, installRoot, workingFolder, withBanks,
    });
    const ok = out.results.every((r) => r.ok);
    return sendJson(res, ok ? 200 : 500, { ok, ...out }), true;
  }

  return sendJson(res, 404, { ok: false, error: 'Ruta de instalador no encontrada' }), true;
}
