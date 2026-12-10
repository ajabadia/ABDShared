/**
 * ABDShared — Components/SynthEngines/MikroVius/mikroViusSysexBankStore.js
 * Access Virus (.syx / .abdbank) bank store + UnitKit & ABDBankManager bridges.
 * Strictly < 180 lines. Zero emojis.
 */

import { getEngineMetadata } from '../enginePanelRegistry.js';
import { normalizeHartmannCategory } from '../Common/engineUserPresetsStore.js';
import { bytesToHex, encodeMikroViusSingleSyx, hexToBytes256, parseMikroViusSyxBuffer } from './mikroViusSysexCodec.js';
import { ensureCuratedMikroViusBankLoaded, ensureCuratedMikroViusCatalog, getCachedCuratedMikroViusItems, listCachedCuratedMikroViusItems } from './mikroViusCuratedCatalog.js';

const STORAGE_KEY = 'abd.mikrovius.sysexBanks.v1';
const STORAGE_SCHEMA_VERSION = 2;
const MAX_SYX_BYTES = 2 * 1024 * 1024;
const MAX_PATCHES_PER_BANK = 512;
const MAX_USER_BANKS = 32;
const userBanks = new Map();
let hydrated = false;

const sanitizeText = (v, maxLen = 64) =>
  String(v ?? '').replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, maxLen);

function sanitizePatches(list) {
  return (Array.isArray(list) ? list : []).slice(0, MAX_PATCHES_PER_BANK).map((p) => ({
    ...p,
    name: sanitizeText(p?.name, 32) || 'Init Saw',
  }));
}

function toBrowserItems(sourceId, sourceLabel, patches, coverUrl) {
  return patches.map((p, idx) => ({
    id: `${sourceId}:${idx}:${p.name}`, sourceId, sourceLabel, name: sanitizeText(p.name, 32) || 'Init Saw',
    author: 'Virus SysEx', categoryId: normalizeHartmannCategory(p.name, false), playMode: 'chromatic',
    coverUrl, syxHex: p.syxHex || '', shim: p.shim, params: p.params,
  }));
}

function buildBankEntry(id, label, filename, author, patches, coverUrl) {
  const cleanLabel = sanitizeText(label, 64) || id;
  const cleanPatches = sanitizePatches(patches);
  const items = toBrowserItems(id, cleanLabel, cleanPatches, coverUrl);
  return {
    id, label: cleanLabel, kind: 'abdbank', count: items.length, toneCount: items.length, drumKitCount: 0,
    coverUrl, author: sanitizeText(author, 48) || 'User .syx Import',
    description: `${items.length} patches Virus (.syx)`, filename: sanitizeText(filename, 96) || `${cleanLabel}.syx`,
    isLoaded: true, items, patches: cleanPatches,
  };
}

function migrateStoredBanksPayload(parsed) {
  let list = null;
  if (Array.isArray(parsed)) list = parsed;
  else if (parsed && typeof parsed === 'object') {
    const ver = Number(parsed.schemaVersion ?? 1);
    if (!Number.isFinite(ver) || ver < 1 || ver > STORAGE_SCHEMA_VERSION || !Array.isArray(parsed.banks)) return [];
    list = parsed.banks;
  }
  if (!list) return [];
  return list.slice(0, MAX_USER_BANKS).filter((r) => r?.id && Array.isArray(r.patches));
}

function saveToStorage() {
  if (typeof localStorage === 'undefined') return;
  try {
    const banks = [...userBanks.values()].map((b) => ({
      id: b.id, label: b.label, filename: b.filename, author: b.author, patches: b.patches,
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: STORAGE_SCHEMA_VERSION, banks }));
  } catch { /* ignore storage quota/sandbox */ }
}

function hydrateOnce(coverUrl) {
  if (hydrated || typeof localStorage === 'undefined') { hydrated = true; return; }
  hydrated = true;
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    for (const r of migrateStoredBanksPayload(raw)) {
      const id = sanitizeText(r.id, 96);
      if (id) userBanks.set(id, buildBankEntry(id, r.label || id, r.filename, r.author, r.patches, coverUrl));
    }
  } catch { /* ignore parse errors */ }
}

export function registerImportedMikroViusBank(fileName, buffer, coverUrl) {
  hydrateOnce(coverUrl);
  const byteLength = buffer?.byteLength ?? buffer?.length ?? 0;
  if (!Number.isFinite(byteLength) || byteLength <= 0 || byteLength > MAX_SYX_BYTES) return null;
  const patches = sanitizePatches(parseMikroViusSyxBuffer(buffer));
  if (!patches.length) return null;
  const cleanBase = sanitizeText(String(fileName || 'Virus_Bank.syx').replace(/\.(syx|abdbank|json)$/i, ''), 48) || 'Virus_Bank';
  const id = `syx_user:${Date.now().toString(36)}_${cleanBase.replace(/[^a-z0-9_-]+/gi, '_')}`;
  while (userBanks.size >= MAX_USER_BANKS) {
    const oldestKey = userBanks.keys().next().value;
    if (!oldestKey) break;
    userBanks.delete(oldestKey);
  }
  const entry = buildBankEntry(id, cleanBase, fileName, 'User .syx Import', patches, coverUrl);
  userBanks.set(id, entry);
  saveToStorage();
  return entry;
}

export function listImportedMikroViusBanks(coverUrl) { hydrateOnce(coverUrl); return [...userBanks.values()]; }
export function deleteImportedMikroViusBank(id) { const ok = userBanks.delete(id); if (ok) saveToStorage(); return ok; }
export function clearImportedMikroViusBanks() { userBanks.clear(); saveToStorage(); }

export function createMikroViusBankManagerHostBridge(baseBridge = {}, fallbackHex = '') {
  const toB64 = (u8) => {
    let s = ''; u8.forEach((v) => { s += String.fromCharCode(v); });
    return typeof btoa === 'function' ? btoa(s) : Buffer.from(u8).toString('base64');
  };
  const fromB64 = (b64) => Uint8Array.from(
    typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary'),
    (c) => c.charCodeAt(0) & 0xff,
  );
  return {
    hostModel: 'access-virus-mikrovius',
    getRawProgramData() {
      const name = sanitizeText(baseBridge.getPresetName?.() || 'Init Saw', 32) || 'Init Saw';
      let raw = hexToBytes256(fallbackHex);
      if (!raw) raw = encodeMikroViusSingleSyx(name, baseBridge.getState?.() || {}).subarray(9, 265);
      return { dataBase64: toB64(raw), name, size: 256 };
    },
    setRawProgramData(dataBase64, nameOverride) {
      const bytes = fromB64(dataBase64 || '');
      if (bytes.length < 256) return false;
      baseBridge.setEngineStateJson?.(JSON.stringify({
        schemaVersion: STORAGE_SCHEMA_VERSION, typeId: 'mikrovius_synth',
        presetName: sanitizeText(nameOverride || 'Virus Bank Patch', 32) || 'Virus Bank Patch',
        virusSyxHex: bytesToHex(bytes.subarray(0, 256)),
      }));
      return true;
    },
  };
}

export function createMikroViusBrowserBridge(baseBridge = {}) {
  const coverUrl = getEngineMetadata('mikrovius_synth')?.defaultImage || '/assets/models/mikrovius.webp';
  hydrateOnce(coverUrl);
  let activeImportedName = '';
  const getFactoryList = () => (baseBridge.listFactoryPresets?.() || baseBridge.getFactoryPresets?.() || []).map((x) => (typeof x === 'string' ? x : x?.name)).filter(Boolean);
  const applyItemToBridge = async (item) => {
    if (!item) return false;
    const cleanName = sanitizeText(item.name || 'Virus Patch', 32) || 'Virus Patch';
    if (item.syxHex && typeof baseBridge.setEngineStateJson === 'function') {
      activeImportedName = cleanName;
      baseBridge.setEngineStateJson(JSON.stringify({ schemaVersion: STORAGE_SCHEMA_VERSION, typeId: 'mikrovius_synth', presetName: activeImportedName, virusSyxHex: item.syxHex, ...(Array.isArray(item.shim) ? { shim: item.shim } : {}) }));
      return true;
    }
    if (item.params && typeof item.params === 'object') {
      activeImportedName = cleanName;
      if (typeof baseBridge.applyPresetSnapshot === 'function') baseBridge.applyPresetSnapshot(item.params, activeImportedName, item.categoryId, 'chromatic');
      else { Object.entries(item.params).forEach(([k, v]) => Number.isFinite(v) && baseBridge.setParam?.(k, v)); baseBridge.setPresetName?.(activeImportedName); }
      return true;
    }
    if (typeof item.factoryIndex === 'number') { activeImportedName = ''; return Boolean(baseBridge.loadFactoryPreset?.(item.factoryIndex)); }
    return Boolean(baseBridge.selectBrowserItem?.(item));
  };
  const wrapped = {
    getDescriptor: () => ({ ...(baseBridge.getDescriptor?.() || { typeId: 'mikrovius_synth', displayName: 'ABDMikroVius VA' }), libraryMode: 'sysex', supportsBankArchives: true, bankFormats: ['.syx', '.abdbank', '.json'] }),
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
      const sources = [{ id: 'factory', label: 'Factory Presets', kind: 'factory', count: fNames.length, toneCount: fNames.length, drumKitCount: 0, coverUrl, author: 'ABDSynths VA Core', description: 'Built-in ABDMikroVius patches', isLoaded: true }, ...userBanks.values()];
      for (const c of await ensureCuratedMikroViusCatalog()) sources.push({ id: `syx:${c.id}`, label: c.name, kind: 'abdbank', count: c.count || 128, toneCount: c.count || 128, drumKitCount: 0, coverUrl: c.coverUrl || coverUrl, author: c.author || 'Access Virus', description: c.description || '', filename: c.filename, isLoaded: Boolean(getCachedCuratedMikroViusItems(c.id)) });
      return sources;
    },
    async listBrowserItems(sourceId = 'all') {
      const factoryItems = getFactoryList().map((name, index) => ({ id: `factory:${index}:${name}`, sourceId: 'factory', sourceLabel: 'Factory', name, author: 'ABDSynths', categoryId: normalizeHartmannCategory(name, false), playMode: 'chromatic', coverUrl, factoryIndex: index }));
      if (sourceId === 'factory') return factoryItems;
      if (userBanks.has(sourceId)) return userBanks.get(sourceId).items;
      if (sourceId.startsWith('syx:')) return ensureCuratedMikroViusBankLoaded(sourceId.slice(4), coverUrl, toBrowserItems);
      let curated = listCachedCuratedMikroViusItems();
      if (!curated.length) curated = await ensureCuratedMikroViusBankLoaded('virus_c_bank_c', coverUrl, toBrowserItems);
      const all = [...factoryItems, ...curated]; userBanks.forEach((b) => all.push(...b.items));
      return all;
    },
    selectBrowserItem: applyItemToBridge,
    async auditionBrowserItem(item, note = 60) { await applyItemToBridge(item); baseBridge.auditionNote?.(note, 0.85, 360); },
    async importBankFile(fileName, arrayBuffer) {
      const entry = registerImportedMikroViusBank(fileName, arrayBuffer, coverUrl);
      if (!entry) return null;
      baseBridge.saveWorkingDirBankFile?.('mikrovius_synth', entry.filename, arrayBuffer);
      if (entry.items[0]) await applyItemToBridge(entry.items[0]);
      return entry;
    },
    deleteUserBank: deleteImportedMikroViusBank,
  });
}
