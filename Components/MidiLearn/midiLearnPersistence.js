/**
 * @file midiLearnPersistence.js
 * @brief Persistencia dual de mapeos MIDI Learn (localStorage + estado DAW del host con merge prioritario).
 */

export function mergeMidiLearnMappings(localValue, hostValue) {
  if (hostValue == null) return localValue ?? null;
  if (localValue == null) return hostValue;

  // Format A: array or { mappings: [...] }
  if (Array.isArray(localValue) || Array.isArray(hostValue) || Array.isArray(localValue?.mappings) || Array.isArray(hostValue?.mappings)) {
    const localList = Array.isArray(localValue) ? localValue : (Array.isArray(localValue?.mappings) ? localValue.mappings : []);
    const hostList = Array.isArray(hostValue) ? hostValue : (Array.isArray(hostValue?.mappings) ? hostValue.mappings : []);
    const byId = new Map();
    for (const item of localList) {
      if (item && typeof item === 'object') byId.set(item.id || JSON.stringify(item), item);
    }
    for (const item of hostList) {
      if (item && typeof item === 'object') byId.set(item.id || JSON.stringify(item), item);
    }
    const merged = [...byId.values()];
    if (!Array.isArray(localValue) && !Array.isArray(hostValue) && (hostValue?.mappings || localValue?.mappings)) {
      return { ...localValue, ...hostValue, mappings: merged };
    }
    return merged;
  }

  // Format B: reverse lookup map { [sourceKey]: paramId }
  if (typeof localValue === 'object' && typeof hostValue === 'object') {
    return { ...localValue, ...hostValue };
  }
  return hostValue;
}

export function createMidiLearnPersistence(options = {}) {
  const storageKey = options.storageKey || 'abd.midiLearn.mappings.v1';
  const storage = options.storage !== undefined ? options.storage : (typeof localStorage !== 'undefined' ? localStorage : null);
  const hostGetState = typeof options.hostGetState === 'function' ? options.hostGetState : null;
  const hostSetState = typeof options.hostSetState === 'function' ? options.hostSetState : null;

  const save = (mappings) => {
    try {
      const jsonStr = typeof mappings === 'string' ? mappings : JSON.stringify(mappings);
      storage?.setItem?.(storageKey, jsonStr);
      if (hostSetState) {
        void Promise.resolve(hostSetState(jsonStr)).catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  };

  const loadLocal = () => {
    try {
      const raw = storage?.getItem?.(storageKey);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };

  const loadAndMerge = async () => {
    const localData = loadLocal();
    if (!hostGetState) return localData;
    try {
      const hostRaw = await Promise.resolve(hostGetState());
      if (!hostRaw || hostRaw === '{}') return localData;
      const hostData = typeof hostRaw === 'string' ? JSON.parse(hostRaw) : hostRaw;
      if (hostData == null) return localData;
      if (typeof hostData === 'object' && !Array.isArray(hostData) && Object.keys(hostData).length === 0) {
        return localData;
      }
      return mergeMidiLearnMappings(localData, hostData);
    } catch {
      return localData;
    }
  };

  const clear = () => {
    try {
      storage?.removeItem?.(storageKey);
    } catch { /* ignore */ }
    if (hostSetState) {
      void Promise.resolve(hostSetState('{}')).catch(() => {});
    }
  };

  return {
    save,
    loadLocal,
    loadAndMerge,
    clear,
  };
}
