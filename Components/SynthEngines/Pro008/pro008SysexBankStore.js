/**
 * ABDShared — Components/SynthEngines/Pro008/pro008SysexBankStore.js
 * Behringer Pro-800 (.syx) bank store + UnitKit & ABDBankManager bridges.
 * Strictly < 190 lines. Zero emojis.
 */

import { getEngineMetadata } from '../enginePanelRegistry.js';
import { normalizeHartmannCategory } from '../Common/engineUserPresetsStore.js';
import { PRO008_FACTORY_PRESETS } from './pro008ParamSpecs.js';
import { buildPro008Syx, parsePro008Syx } from './pro008SysexCodec.js';
import { ensureCuratedPro008BankLoaded, ensureCuratedPro008Catalog, getCachedCuratedPro008Items, listCachedCuratedPro008Items } from './pro008CuratedCatalog.js';

const STORAGE_KEY = 'abd.pro008.sysexBanks.v1';
const STORAGE_SCHEMA_VERSION = 1;
const MAX_SYX_BYTES = 2 * 1024 * 1024;
const MAX_PATCHES_PER_BANK = 512;
const MAX_USER_BANKS = 32;
const userBanks = new Map();
let hydrated = false;

const sanitizeText = (v, maxLen = 64) =>
  String(v ?? '').replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, maxLen);

function toBrowserItems(sourceId, sourceLabel, entries, coverUrl, author = 'Behringer Pro-800 (.syx)') {
  return (Array.isArray(entries) ? entries : []).slice(0, MAX_PATCHES_PER_BANK).map((e, idx) => {
    const slotNum = Number.isFinite(e?.slot) ? e.slot : idx;
    const bankIdx = Math.floor(slotNum / 100);
    const cleanName = sanitizeText(e?.name, 32) || `Patch ${slotNum + 1}`;
    return {
      id: `${sourceId}:${idx}:${cleanName}`, sourceId, sourceLabel,
      subBank: `Bank ${String.fromCharCode(65 + Math.max(0, Math.min(3, bankIdx)))}`, name: cleanName,
      author: sanitizeText(author, 48) || 'Behringer Pro-800 (.syx)', categoryId: normalizeHartmannCategory(cleanName, false),
      playMode: 'chromatic', coverUrl, params: e?.patch || e?.params || {}, slot: slotNum,
    };
  });
}

function buildBankEntry(id, label, filename, author, patches, coverUrl) {
  const cleanLabel = sanitizeText(label, 64) || id;
  const items = toBrowserItems(id, cleanLabel, patches, coverUrl, author);
  return {
    id, label: cleanLabel, kind: 'abdbank', count: items.length, toneCount: items.length, drumKitCount: 0,
    coverUrl, author: sanitizeText(author, 48) || 'User .syx Import',
    description: `${items.length} patches Pro-800 (.syx)`, filename: sanitizeText(filename, 96) || `${cleanLabel}.syx`,
    isLoaded: true, items, patches: items.map((it) => ({ name: it.name, slot: it.slot, params: it.params })),
  };
}

function saveToStorage() {
  if (typeof localStorage === 'undefined') return;
  try {
    const banks = [...userBanks.values()].map((b) => ({ id: b.id, label: b.label, filename: b.filename, author: b.author, patches: b.patches }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: STORAGE_SCHEMA_VERSION, banks }));
  } catch { /* ignore quota/sandbox */ }
}

function hydrateOnce(coverUrl) {
  if (hydrated || typeof localStorage === 'undefined') { hydrated = true; return; }
  hydrated = true;
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    const list = Array.isArray(parsed?.banks) ? parsed.banks : (Array.isArray(parsed) ? parsed : []);
    for (const r of list.slice(0, MAX_USER_BANKS)) {
      const id = sanitizeText(r?.id, 96);
      if (id && Array.isArray(r.patches)) userBanks.set(id, buildBankEntry(id, r.label || id, r.filename, r.author, r.patches, coverUrl));
    }
  } catch { /* ignore parse errors */ }
}

export function registerImportedPro008Bank(fileName, buffer, coverUrl) {
  hydrateOnce(coverUrl);
  const byteLength = buffer?.byteLength ?? buffer?.length ?? 0;
  if (!Number.isFinite(byteLength) || byteLength <= 0 || byteLength > MAX_SYX_BYTES) return null;
  const patches = parsePro008Syx(new Uint8Array(buffer));
  if (!patches.length) return null;
  const cleanBase = sanitizeText(String(fileName || 'Pro800_Bank.syx').replace(/\.(syx|abdbank|json)$/i, ''), 48) || 'Pro800_Bank';
  const id = `syx_user:${Date.now().toString(36)}_${cleanBase.replace(/[^a-z0-9_-]+/gi, '_')}`;
  while (userBanks.size >= MAX_USER_BANKS) { const oldestKey = userBanks.keys().next().value; if (!oldestKey) break; userBanks.delete(oldestKey); }
  const entry = buildBankEntry(id, cleanBase, fileName, 'User .syx Import', patches, coverUrl);
  userBanks.set(id, entry);
  saveToStorage();
  return entry;
}

export function listImportedPro008Banks(coverUrl) { hydrateOnce(coverUrl); return [...userBanks.values()]; }
export function deleteImportedPro008Bank(id) { const ok = userBanks.delete(id); if (ok) saveToStorage(); return ok; }
export function clearImportedPro008Banks() { userBanks.clear(); saveToStorage(); }

export function createPro008BankManagerHostBridge(baseBridge = {}) {
  const toB64 = (u8) => {
    let s = ''; u8.forEach((v) => { s += String.fromCharCode(v); });
    return typeof btoa === 'function' ? btoa(s) : Buffer.from(u8).toString('base64');
  };
  const fromB64 = (b64) => Uint8Array.from(
    typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary'),
    (c) => c.charCodeAt(0) & 0xff,
  );
  return {
    hostModel: 'behringer-pro800',
    getRawProgramData() {
      const name = sanitizeText(baseBridge.getPresetName?.() || 'Init Saw', 32) || 'Init Saw';
      const raw = buildPro008Syx(baseBridge.getState?.() || {}, name, 0);
      return { dataBase64: toB64(raw), name };
    },
    setRawProgramData(dataBase64, nameOverride) {
      const parsed = parsePro008Syx(fromB64(dataBase64 || ''));
      if (!parsed.length) return false;
      const p = parsed[0];
      const merged = { ...(baseBridge.getState?.() || {}), ...p.params };
      baseBridge.setEngineStateJson?.(JSON.stringify({
        schemaVersion: 1, typeId: 'pro800_synth',
        presetName: sanitizeText(nameOverride || p.name || 'SysEx Patch', 32), params: merged,
      }));
      return true;
    },
  };
}

export function createPro008BrowserBridge(baseBridge = {}) {
  const coverUrl = getEngineMetadata('pro800_synth')?.defaultImage || '/assets/models/abd-pro008.webp';
  hydrateOnce(coverUrl);
  let activeImportedName = '';
  const getFactoryList = () => {
    const list = (baseBridge.listFactoryPresets?.() || baseBridge.getFactoryPresets?.() || PRO008_FACTORY_PRESETS)
      .map((x) => (typeof x === 'string' ? x : x?.name)).filter(Boolean);
    return list.length ? list : PRO008_FACTORY_PRESETS;
  };
  const applyItemToBridge = async (item) => {
    if (!item) return false;
    const cleanName = sanitizeText(item.name || 'SysEx Patch', 32) || 'SysEx Patch';
    if (item.params && typeof item.params === 'object') {
      activeImportedName = cleanName;
      if (typeof baseBridge.setEngineStateJson === 'function') {
        const merged = { ...(baseBridge.getState?.() || {}), ...item.params };
        baseBridge.setEngineStateJson(JSON.stringify({ schemaVersion: 1, typeId: 'pro800_synth', presetName: activeImportedName, params: merged }));
      } else if (typeof baseBridge.applyPresetSnapshot === 'function') {
        baseBridge.applyPresetSnapshot(item.params, activeImportedName, item.categoryId, 'chromatic');
      } else {
        Object.entries(item.params).forEach(([k, v]) => Number.isFinite(v) && baseBridge.setParam?.(k, v));
        baseBridge.setPresetName?.(activeImportedName);
      }
      return true;
    }
    if (typeof item.factoryIndex === 'number') { activeImportedName = ''; return Boolean(baseBridge.loadFactoryPreset?.(item.factoryIndex)); }
    return Boolean(baseBridge.selectBrowserItem?.(item));
  };
  const wrapped = {
    getDescriptor: () => ({ ...(baseBridge.getDescriptor?.() || { typeId: 'pro800_synth', displayName: 'Behringer Pro-800' }), libraryMode: 'sysex', supportsBankArchives: true, bankFormats: ['.syx', '.abdbank', '.json'] }),
    getPresetName: () => activeImportedName || baseBridge.getPresetName?.() || 'Init Saw',
    getState: () => baseBridge.getState?.() || {},
    listFactoryPresets: getFactoryList,
    getFactoryPresets: () => getFactoryList().map((name, index) => ({ index, name })),
  };
  for (const fn of ['getParam', 'setParam', 'onStateChange', 'subscribe', 'setPresetName', 'savePreset', 'loadFactoryPreset', 'allNotesOff', 'initPreset', 'initPatch', 'auditionNote', 'beginGesture', 'endGesture', 'getPatchMeta', 'applyPresetSnapshot', 'setEngineStateJson', 'getStateJson', 'deleteUserPreset']) {
    wrapped[fn] = (...args) => baseBridge[fn]?.(...args);
  }
  return Object.assign(wrapped, {
    async listBrowserSources() {
      const fNames = getFactoryList();
      const sources = [{ id: 'factory', label: 'Factory Presets', kind: 'factory', count: fNames.length, toneCount: fNames.length, drumKitCount: 0, coverUrl, author: 'ABDSynths Factory ROM', description: '8 built-in clean-room factory presets for ABDPro008.', isLoaded: true }, ...userBanks.values()];
      for (const c of await ensureCuratedPro008Catalog()) sources.push({ id: `syx:${c.id}`, label: c.name || c.label || c.filename, kind: 'abdbank', count: c.count || 100, toneCount: c.count || 100, drumKitCount: 0, coverUrl: c.coverUrl || coverUrl, author: c.author || 'Behringer Pro-800', description: c.description || '', filename: c.filename, isLoaded: Boolean(getCachedCuratedPro008Items(c.id)) });
      return sources;
    },
    async listBrowserItems(sourceId = 'all') {
      const factoryItems = getFactoryList().map((name, index) => ({ id: `factory:pro800_synth:${index}`, sourceId: 'factory', sourceLabel: 'Factory', name, author: 'ABDSynths Factory ROM', categoryId: normalizeHartmannCategory(name, false), playMode: 'chromatic', coverUrl, factoryIndex: index }));
      if (sourceId === 'factory') return factoryItems;
      if (userBanks.has(sourceId)) return userBanks.get(sourceId).items;
      if (sourceId.startsWith('syx:')) return ensureCuratedPro008BankLoaded(sourceId.slice(4), coverUrl, toBrowserItems);
      let curated = listCachedCuratedPro008Items();
      if (!curated.length) curated = await ensureCuratedPro008BankLoaded('pro800_factory', coverUrl, toBrowserItems);
      const all = [...factoryItems, ...curated]; userBanks.forEach((b) => all.push(...b.items));
      return all;
    },
    selectBrowserItem: applyItemToBridge,
    async auditionBrowserItem(item, note = 60) { await applyItemToBridge(item); baseBridge.auditionNote?.(note, 0.85, 360); },
    async importBankArchive(fileName, arrayBuffer) {
      const entry = registerImportedPro008Bank(fileName, arrayBuffer, coverUrl);
      if (!entry) return null;
      baseBridge.saveWorkingDirBankFile?.('pro800_synth', entry.filename, arrayBuffer);
      if (entry.items[0]) await applyItemToBridge(entry.items[0]);
      return entry;
    },
    deleteUserBank: deleteImportedPro008Bank,
  });
}
