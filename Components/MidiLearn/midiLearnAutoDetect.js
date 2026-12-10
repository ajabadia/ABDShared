/**
 * @file midiLearnAutoDetect.js
 * @brief Catálogo de perfiles MIDI Learn y auto-detección por nombre de puerto o Identity Reply SysEx.
 */

import { matchHardwareIdentityReply } from '../../Contracts/hardwareIdentityCatalog.js';

const normId = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');

export function parseMidiLearnCatalogJson(catalogJson) {
  if (!catalogJson) return [];
  try {
    const parsed = typeof catalogJson === 'string' ? JSON.parse(catalogJson) : catalogJson;
    const arr = Array.isArray(parsed?.profiles) ? parsed.profiles : (Array.isArray(parsed) ? parsed : []);
    const out = [];
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const profileObj = item.profile && typeof item.profile === 'object' ? item.profile : (item.mappings ? item : null);
      const rawJson = typeof item.rawJson === 'string'
        ? item.rawJson
        : (profileObj ? JSON.stringify(profileObj) : '');
      const dev = String(item.device || profileObj?.device || '').trim();
      if (!dev || !rawJson) continue;
      const hints = Array.isArray(item.portMatchHints)
        ? item.portMatchHints
        : (Array.isArray(profileObj?.portMatchHints) ? profileObj.portMatchHints : []);
      out.push({
        device: dev,
        displayName: String(item.displayName || profileObj?.displayName || dev),
        portMatchHints: hints.map(String).filter(Boolean),
        mappingCount: Number(item.mappingCount ?? profileObj?.mappings?.length ?? 0),
        source: item.source === 'workingDir' ? 'workingDir' : 'factory',
        rawJson,
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function matchProfileByDeviceId(profiles, deviceId) {
  const target = normId(deviceId);
  if (!target || !Array.isArray(profiles)) return null;
  for (const p of profiles) {
    if (normId(p.device) === target) return p;
  }
  return null;
}

export function matchProfileByPortName(profiles, portName) {
  const lower = String(portName ?? '').trim().toLowerCase();
  if (!lower || !Array.isArray(profiles)) return null;
  let best = null;
  let bestLen = 0;
  let bestGeneric = true;
  for (const p of profiles) {
    const isGen = p.device === 'generic_cc';
    for (const hint of p.portMatchHints ?? []) {
      const h = String(hint ?? '').trim().toLowerCase();
      if (!h || !lower.includes(h)) continue;
      if (!best || (bestGeneric && !isGen) || (bestGeneric === isGen && h.length > bestLen)) {
        best = p;
        bestLen = h.length;
        bestGeneric = isGen;
      }
    }
  }
  return best;
}

export function matchProfileByIdentityReply(profiles, bytes) {
  if (!Array.isArray(profiles) || !bytes) return null;
  const preferred = profiles.filter((p) => p.device !== 'generic_cc').map((p) => p.device);
  const match = matchHardwareIdentityReply(bytes, preferred);
  return match ? matchProfileByDeviceId(profiles, match.hardwareId) : null;
}

export function createMidiLearnAutoDetector(opts = {}) {
  const storageKey = opts.storageKey || 'abd.midiLearn.autoDetect.v1';
  const catalogUrl = opts.catalogUrl || './midilearn/index.json';
  const storage = opts.storage !== undefined ? opts.storage : (typeof localStorage !== 'undefined' ? localStorage : null);
  const fetchImpl = opts.fetchImpl ?? (typeof fetch === 'function' ? (...args) => fetch(...args) : null);

  let profiles = [];
  let lastAppliedDevice = '';
  let autoEnabled = true;

  try {
    const saved = storage?.getItem?.(storageKey);
    if (saved === '0' || saved === 'false') autoEnabled = false;
  } catch { /* ignore */ }

  const applyProfile = (prof, reason = 'manual', portName = '') => {
    if (!prof || !opts.store?.importJson) return false;
    const res = opts.store.importJson(prof.rawJson);
    const ok = res === true || Boolean(res?.ok);
    if (!ok) return false;
    lastAppliedDevice = prof.device;
    opts.onApplied?.(prof, reason, portName);
    return true;
  };

  const setCatalogJson = (json) => {
    profiles = parseMidiLearnCatalogJson(json);
    opts.onCatalogChanged?.(profiles);
    return profiles;
  };

  const refreshProfiles = async () => {
    if (opts.bridge?.isNative && typeof opts.bridge.sendCommand === 'function') {
      opts.bridge.sendCommand({ type: 'getMidiLearnProfiles' }, { type: 'GET_MIDILEARN_PROFILES' });
      return profiles;
    }
    if (fetchImpl) {
      try {
        const resp = await fetchImpl(catalogUrl);
        if (resp?.ok) setCatalogJson(await resp.text());
      } catch { /* ignore in offline mode */ }
    }
    return profiles;
  };

  const handleMidiDevices = (dto) => {
    if (!autoEnabled || profiles.length === 0 || !dto) return null;
    for (const dev of dto.inputs ?? []) {
      if (!dev.enabled || !dev.name) continue;
      const match = matchProfileByPortName(profiles, dev.name);
      if (match && match.device !== lastAppliedDevice && applyProfile(match, 'port_name', dev.name)) {
        return match;
      }
    }
    return null;
  };

  const handleSysEx = (bytes) => {
    if (!autoEnabled || profiles.length === 0) return null;
    const match = matchProfileByIdentityReply(profiles, bytes);
    if (match && match.device !== lastAppliedDevice && applyProfile(match, 'identity_reply')) {
      return match;
    }
    return null;
  };

  const setAutoDetectEnabled = (enabled) => {
    autoEnabled = Boolean(enabled);
    try {
      storage?.setItem?.(storageKey, autoEnabled ? '1' : '0');
    } catch { /* ignore */ }
  };

  return {
    setCatalogJson,
    refreshProfiles,
    handleMidiDevices,
    handleSysEx,
    applyProfile,
    setAutoDetectEnabled,
    isAutoDetectEnabled: () => autoEnabled,
    getProfiles: () => profiles.slice(),
    getLastAppliedDevice: () => lastAppliedDevice,
  };
}
