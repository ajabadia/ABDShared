/**
 * ABDShared — Components/SynthEngines/MikroVius/mikroViusCuratedCatalog.js
 * Lazy catalog fetcher and bank loader for Access Virus B/C factory .syx ROM banks.
 * Strictly < 100 lines. Zero emojis.
 */

import { parseMikroViusSyxBuffer } from './mikroViusSysexCodec.js';

const INDEX_URL = '/banks/mikrovius/index.json';
const BASE_PATH = '/banks/mikrovius/';
const bankCache = new Map();
let catalogPromise = null;
let catalogList = [];

export async function ensureCuratedMikroViusCatalog() {
  if (catalogList.length) return catalogList;
  if (typeof fetch !== 'function') return [];
  if (!catalogPromise) {
    catalogPromise = fetch(INDEX_URL)
      .then((r) => (r && r.ok ? r.json() : []))
      .then((arr) => { catalogList = Array.isArray(arr) ? arr : []; return catalogList; })
      .catch(() => { catalogPromise = null; return []; });
  }
  return catalogPromise;
}

export function getCachedCuratedMikroViusItems(bankId) {
  return bankCache.get(bankId) || null;
}

export function listCachedCuratedMikroViusItems() {
  const out = [];
  for (const items of bankCache.values()) out.push(...items);
  return out;
}

export async function ensureCuratedMikroViusBankLoaded(bankId, coverUrl, toBrowserItems) {
  if (bankCache.has(bankId)) return bankCache.get(bankId);
  const catalog = await ensureCuratedMikroViusCatalog();
  const meta = catalog.find((b) => b.id === bankId);
  if (!meta || typeof fetch !== 'function') return [];
  try {
    const res = await fetch(`${BASE_PATH}${encodeURIComponent(meta.filename)}`);
    if (!res.ok) return [];
    const patches = parseMikroViusSyxBuffer(new Uint8Array(await res.arrayBuffer()));
    const items = toBrowserItems(`syx:${bankId}`, meta.name, patches, meta.coverUrl || coverUrl);
    bankCache.set(bankId, items);
    return items;
  } catch { return []; }
}
