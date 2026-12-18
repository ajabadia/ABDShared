/**
 * ABDShared — Components/SynthEngines/Pro008/pro008CuratedCatalog.js
 * Lazy catalog fetcher and bank loader for Behringer Pro-800 factory .syx ROM banks.
 * Strictly < 60 lines. Zero emojis.
 */

import { parsePro008Syx } from './pro008SysexCodec.js';

const INDEX_URL = '/banks/pro008/index.json';
const BASE_PATH = '/banks/pro008/';
const bankCache = new Map();
let catalogPromise = null;
let catalogList = [];

export async function ensureCuratedPro008Catalog() {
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

export function getCachedCuratedPro008Items(bankId) {
  return bankCache.get(bankId) || null;
}

export function listCachedCuratedPro008Items() {
  const out = [];
  for (const items of bankCache.values()) out.push(...items);
  return out;
}

export async function ensureCuratedPro008BankLoaded(bankId, coverUrl, toBrowserItems) {
  if (bankCache.has(bankId)) return bankCache.get(bankId);
  const catalog = await ensureCuratedPro008Catalog();
  const meta = catalog.find((b) => b.id === bankId);
  if (!meta || typeof fetch !== 'function') return [];
  try {
    const res = await fetch(`${BASE_PATH}${encodeURIComponent(meta.filename)}`);
    if (!res.ok) return [];
    const entries = parsePro008Syx(new Uint8Array(await res.arrayBuffer()));
    const label = meta.name || meta.label || meta.filename;
    const items = toBrowserItems(`syx:${bankId}`, label, entries, meta.coverUrl || coverUrl, meta.author);
    bankCache.set(bankId, items);
    return items;
  } catch {
    return [];
  }
}
