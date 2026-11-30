/**
 * ABDShared — Components/SynthEngines/AbyssMind/abyssMindSysexBankStore.js
 * External DeepMind 12 (.syx / .abdbank) bank store + UnitKit & ABDBankManager bridges.
 * Strictly < 195 lines. Zero emojis.
 */

import { getEngineMetadata } from '../enginePanelRegistry.js';
import { normalizeHartmannCategory } from '../Common/engineUserPresetsStore.js';
import { bytesToHex, encodeDeepMindSingleSyx, hexToBytes242, parseDeepMindSyxBuffer } from './abyssMindSysexCodec.js';

const STORAGE_KEY = 'abd.abyssmind.sysexBanks.v1';
const userBanks = new Map();
let hydrated = false;

function toBrowserItems(sourceId, sourceLabel, patches, coverUrl) {
  return patches.map((p, idx) => ({
    id: `${sourceId}:${idx}:${p.name}`, sourceId, sourceLabel, name: p.name, author: 'DeepMind SysEx',
    categoryId: normalizeHartmannCategory(p.name, false), playMode: 'chromatic', coverUrl,
    syxHex: p.syxHex || '', params: p.params, modSlots: p.modSlots || [],
  }));
}

function saveToStorage() {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...userBanks.values()].map((b) => ({
      id: b.id, label: b.label, filename: b.filename, author: b.author, patches: b.patches,
    }))));
  } catch { /* ignore storage quota/sandbox */ }
}

function hydrateOnce(coverUrl) {
  if (hydrated || typeof localStorage === 'undefined') { hydrated = true; return; }
  hydrated = true;
  try {
    const arr = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(arr)) return;
    for (const raw of arr) {
      if (!raw?.id || !Array.isArray(raw.patches)) continue;
      const items = toBrowserItems(raw.id, raw.label || raw.id, raw.patches, coverUrl);
      userBanks.set(raw.id, {
        id: raw.id, label: raw.label || raw.id, kind: 'abdbank', count: items.length,
        toneCount: items.length, drumKitCount: 0, coverUrl, author: raw.author || 'User .syx Import',
        description: `${items.length} patches DeepMind (.syx)`, filename: raw.filename || `${raw.label}.syx`,
        isLoaded: true, items, patches: raw.patches,
      });
    }
  } catch { /* ignore parse errors */ }
}

export function registerImportedAbyssMindBank(fileName, buffer, coverUrl) {
  hydrateOnce(coverUrl);
  const patches = parseDeepMindSyxBuffer(buffer);
  if (!patches.length) return null;
  const cleanName = String(fileName || 'DeepMind_Bank.syx').replace(/\.(syx|abdbank|json)$/i, '');
  const id = `syx_user:${Date.now().toString(36)}_${cleanName.replace(/[^a-z0-9_-]+/gi, '_')}`;
  const items = toBrowserItems(id, cleanName, patches, coverUrl);
  const entry = {
    id, label: cleanName, kind: 'abdbank', count: items.length, toneCount: items.length, drumKitCount: 0,
    coverUrl, author: 'User .syx Import', description: `${items.length} patches DeepMind (.syx)`,
    filename: fileName, isLoaded: true, items, patches,
  };
  userBanks.set(id, entry);
  saveToStorage();
  return entry;
}

export function listImportedAbyssMindBanks(coverUrl) { hydrateOnce(coverUrl); return [...userBanks.values()]; }
export function deleteImportedAbyssMindBank(id) { const ok = userBanks.delete(id); if (ok) saveToStorage(); return ok; }
export function clearImportedAbyssMindBanks() { userBanks.clear(); saveToStorage(); }

export function createAbyssMindBankManagerHostBridge(baseBridge = {}, fallbackHex = '') {
  const toB64 = (u8) => { let s = ''; u8.forEach((v) => { s += String.fromCharCode(v); }); return typeof btoa === 'function' ? btoa(s) : Buffer.from(u8).toString('base64'); };
  const fromB64 = (b64) => Uint8Array.from(typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary'), (c) => c.charCodeAt(0) & 0xff);
  return {
    hostModel: 'behringer-deepmind12',
    getRawProgramData() {
      const name = baseBridge.getPresetName?.() || 'AbyssMind Init';
      let raw = hexToBytes242(fallbackHex);
      if (!raw) {
        const syx = encodeDeepMindSingleSyx(name, baseBridge.getState?.() || {});
        raw = hexToBytes242(parseDeepMindSyxBuffer(syx)?.[0]?.syxHex) || new Uint8Array(242);
      }
      return { dataBase64: toB64(raw), name, size: 242 };
    },
    setRawProgramData(dataBase64, nameOverride) {
      const bytes = fromB64(dataBase64 || '');
      if (bytes.length < 242) return false;
      baseBridge.setEngineStateJson?.(JSON.stringify({
        typeId: 'abyssmind_synth',
        presetName: nameOverride || 'DeepMind Bank Patch',
        dm12SyxHex: bytesToHex(bytes.subarray(0, 242)),
      }));
      return true;
    },
  };
}

export function createAbyssMindBrowserBridge(baseBridge = {}) {
  const coverUrl = getEngineMetadata('abyssmind_synth')?.defaultImage || '/assets/models/abyssmind.webp';
  hydrateOnce(coverUrl);
  let activeImportedName = '', lastSyxHex = '';
  const getFactoryList = () => (baseBridge.listFactoryPresets?.() || baseBridge.getFactoryPresets?.() || [])
    .map((x) => (typeof x === 'string' ? x : x?.name)).filter(Boolean);

  const applyItemToBridge = async (item) => {
    if (!item) return false;
    if (item.syxHex && typeof baseBridge.setEngineStateJson === 'function') {
      lastSyxHex = item.syxHex; activeImportedName = item.name || 'SysEx Patch';
      baseBridge.setEngineStateJson(JSON.stringify({ typeId: 'abyssmind_synth', presetName: activeImportedName, dm12SyxHex: item.syxHex }));
      return true;
    }
    if (item.params && typeof item.params === 'object') {
      lastSyxHex = item.syxHex || ''; activeImportedName = item.name || 'SysEx Patch';
      if (typeof baseBridge.applyPresetSnapshot === 'function') baseBridge.applyPresetSnapshot(item.params, activeImportedName, item.categoryId, 'chromatic');
      else { Object.entries(item.params).forEach(([k, v]) => Number.isFinite(v) && baseBridge.setParam?.(k, v)); baseBridge.setPresetName?.(activeImportedName); }
      if (Array.isArray(item.modSlots)) item.modSlots.forEach((slot, idx) => baseBridge.setModMatrixSlot?.(idx, slot));
      return true;
    }
    if (typeof item.factoryIndex === 'number') { activeImportedName = ''; lastSyxHex = ''; return Boolean(baseBridge.loadFactoryPreset?.(item.factoryIndex)); }
    return Boolean(baseBridge.selectBrowserItem?.(item));
  };

  const wrapped = {
    getDescriptor: () => ({ ...(baseBridge.getDescriptor?.() || { typeId: 'abyssmind_synth', displayName: 'AbyssMind Analog Poly' }), libraryMode: 'sysex', supportsBankArchives: true, bankFormats: ['.syx', '.abdbank', '.json'] }),
    getPresetName: () => activeImportedName || baseBridge.getPresetName?.() || 'AbyssMind Init',
    getState: () => baseBridge.getState?.() || {},
    listFactoryPresets: getFactoryList,
    getFactoryPresets: () => getFactoryList().map((name, index) => ({ index, name })),
  };
  for (const fn of ['getParam', 'setParam', 'onStateChange', 'subscribe', 'setPresetName', 'savePreset',
    'loadFactoryPreset', 'setModMatrixSlot', 'allNotesOff', 'initPreset', 'initPatch', 'auditionNote',
    'beginGesture', 'endGesture', 'getPatchMeta', 'applyPresetSnapshot', 'setEngineStateJson', 'getStateJson', 'deleteUserPreset',
  ]) wrapped[fn] = (...args) => baseBridge[fn]?.(...args);

  return Object.assign(wrapped, {
    async listBrowserSources() {
      const fNames = getFactoryList();
      const sources = [{ id: 'factory', label: 'Factory Presets', kind: 'factory', count: fNames.length, toneCount: fNames.length, drumKitCount: 0, coverUrl, author: 'ABDSynths Factory ROM', description: 'Built-in AbyssMind patches', isLoaded: true }];
      userBanks.forEach((b) => sources.push(b));
      return sources;
    },
    async listBrowserItems(sourceId = 'all') {
      const fItems = getFactoryList().map((name, index) => ({ id: `factory:abyssmind_synth:${index}`, sourceId: 'factory', sourceLabel: 'Factory', name, coverUrl, author: 'ABDSynths Factory ROM', categoryId: normalizeHartmannCategory(name, false), playMode: 'chromatic', factoryIndex: index }));
      if (sourceId === 'factory') return fItems;
      if (sourceId === 'user') return [];
      if (sourceId.startsWith('syx_user:')) return userBanks.get(sourceId)?.items || [];
      const all = [...fItems]; userBanks.forEach((b) => all.push(...b.items)); return all;
    },
    selectBrowserItem: async (item) => applyItemToBridge(item),
    auditionBrowserItem: async (item, note = 60) => { if (await applyItemToBridge(item)) setTimeout(() => baseBridge.auditionNote?.(note, 0.85, 220), 65); },
    importBankArchive: async (fileName, buffer) => { const entry = registerImportedAbyssMindBank(fileName, buffer, coverUrl); if (entry) baseBridge.saveWorkingDirBankFile?.('abyssmind_synth', fileName, buffer); if (entry?.items?.[0]) await applyItemToBridge(entry.items[0]); return entry; },
    createBankManagerHostBridge: () => createAbyssMindBankManagerHostBridge(baseBridge, lastSyxHex),
  });
}
