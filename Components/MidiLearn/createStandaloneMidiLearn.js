import { createMidiLearnStore } from './midiLearnStore.js';
import { attachMidiLearnUI } from './midiLearnContextMenu.js';
import { createMidiLearnPersistence } from './midiLearnPersistence.js';
import {
  DEFAULT_CONTROLLER_PROFILE,
  midiLearnStorageKey,
  midiMessageToLearnInput,
  paramValueFromNorm,
  onContextMenuCapture,
  createStandaloneMidiLearnDrawer,
} from './standaloneMidiLearnHelpers.js';

function normalizeProfile(name) {
  const clean = String(name ?? '').trim();
  return clean || DEFAULT_CONTROLLER_PROFILE;
}

/**
 * Shared standalone MIDI Learn controller for any ABDSynths standalone synth.
 * Keeps per-controller profile maps in localStorage, annotates DOM controls
 * with data-param-index, and binds right-click + drawer UI automatically.
 */
export function createStandaloneMidiLearn(bridge, options = {}) {
  const doc = options.document || (typeof document !== 'undefined' ? document : null);
  const getLocale = options.getLocale || (() => 'es');
  const synthName = options.synthName || 'ABDSynth';
  const storagePrefix = options.storagePrefix || `${synthName.toLowerCase()}.midiLearn.`;
  const rawParams = Array.isArray(options.parameters) ? options.parameters : [];
  const bridgeKeyFor = options.bridgeKeyFor || ((spec) => String(spec?.id ?? spec ?? ''));

  const keyToIndex = new Map();
  const specByKey = new Map();
  rawParams.forEach((spec, index) => {
    const bk = bridgeKeyFor(spec);
    keyToIndex.set(spec.id, index);
    if (bk) keyToIndex.set(bk, index);
    specByKey.set(spec.id, spec);
  });

  const parameters = rawParams.map((spec, index) => ({
    index, key: spec.id, name: spec.name || spec.id, group: spec.group || '',
  }));

  const getParamMeta = (index) => {
    const spec = rawParams[index];
    return spec
      ? { name: spec.name || spec.id, group: spec.group || '', key: spec.id, min: spec.min, max: spec.max }
      : { name: `Param ${index}`, group: '', key: `param_${index}` };
  };

  function annotateParamIndexes(root = doc) {
    if (!root?.querySelectorAll) return 0;
    let count = 0;
    for (const el of root.querySelectorAll('[data-param-id]')) {
      const attr = el.getAttribute('data-param-id');
      const index = keyToIndex.get(attr) ?? keyToIndex.get(attr?.replace(/\./g, '_'));
      if (index === undefined) continue;
      if (el.getAttribute('data-param-index') !== String(index)) {
        el.setAttribute('data-param-index', String(index));
        count += 1;
      }
    }
    return count;
  }

  const explicitProfile = options.profile ? normalizeProfile(options.profile) : '';
  let profile = explicitProfile || DEFAULT_CONTROLLER_PROFILE;
  let autoProfile = Boolean(options.autoProfile !== false && !explicitProfile);
  let persistence = createMidiLearnPersistence({ storageKey: midiLearnStorageKey(storagePrefix, profile) });

  const store = createMidiLearnStore({
    persist: false,
    learnTimeoutMs: options.learnTimeoutMs ?? 10000,
    onApplyParam: (index, key, norm) => {
      const spec = specByKey.get(key) || rawParams[index];
      if (!spec) return;
      bridge?.setParam?.(bridgeKeyFor(spec), paramValueFromNorm(spec, norm, { round: options.roundValues === true }));
    },
  });

  let savedJson = JSON.stringify(store.getState().mappings);

  function loadMapForProfile(name) {
    profile = normalizeProfile(name);
    persistence = createMidiLearnPersistence({ storageKey: midiLearnStorageKey(storagePrefix, profile) });
    const saved = persistence.loadLocal();
    const list = Array.isArray(saved) ? saved : (Array.isArray(saved?.mappings) ? saved.mappings : []);
    if (list.length > 0) store.importJson({ mappings: list });
    else store.clearAll();
    savedJson = JSON.stringify(store.getState().mappings);
  }

  const unsubscribeStore = store.subscribe((state) => {
    const json = JSON.stringify(state.mappings);
    if (json === savedJson) return;
    savedJson = json;
    persistence.save(state.mappings);
  });

  function setProfile(name, opts = {}) {
    if (opts.manual !== false) autoProfile = false;
    const next = normalizeProfile(name);
    if (next === profile && opts.force !== true) return profile;
    loadMapForProfile(next);
    return profile;
  }

  function handleMidiBytes(data, portName = '') {
    if (autoProfile && String(portName || '').trim()) {
      autoProfile = false;
      const first = normalizeProfile(portName);
      if (first !== profile) {
        const prev = store.getState();
        loadMapForProfile(first);
        if (prev.isLearning) store.startLearning(prev.learningTargetIndex, prev.learningTargetKey, prev.learnMode);
      }
    }
    const input = midiMessageToLearnInput(data);
    if (!input) return false;
    return store.handleIncomingMidi(input).consumed === true;
  }

  const drawer = createStandaloneMidiLearnDrawer(doc, {
    store, parameters, synthName, getLocale, getProfile: () => profile, onProfileChange: (name) => { setProfile(name); },
  });

  let ui = null;
  let observer = null;
  let unsubNativeMidi = null;

  function start() {
    if (!doc?.body || ui) return;
    annotateParamIndexes(doc);
    unsubNativeMidi = bridge?.onNativeMidiIn?.((data) => { handleMidiBytes(data); });
    doc.body.addEventListener('contextmenu', onContextMenuCapture, true);
    ui = attachMidiLearnUI({
      store, root: doc.body, getParamMeta,
      onOpenDrawer: (focusIndex) => openDrawer(Number.isFinite(focusIndex) ? focusIndex : -1),
    });
    if (typeof MutationObserver === 'function') {
      observer = new MutationObserver(() => annotateParamIndexes(doc));
      observer.observe(doc.body, { childList: true, subtree: true });
    }
  }

  function openDrawer(focusParamIndex = -1) {
    if (!doc) return;
    annotateParamIndexes(doc);
    drawer.openDrawer(focusParamIndex);
  }

  function destroy() {
    observer?.disconnect?.(); observer = null;
    unsubNativeMidi?.(); unsubNativeMidi = null;
    if (doc?.body) doc.body.removeEventListener('contextmenu', onContextMenuCapture, true);
    ui?.destroy?.(); ui = null;
    drawer.destroy();
    unsubscribeStore?.();
  }

  loadMapForProfile(profile);

  return {
    store, start, destroy, openDrawer, closeDrawer: drawer.closeDrawer,
    toggleDrawer: drawer.toggleDrawer, isOpen: drawer.isOpen, handleMidiBytes,
    setProfile, getProfile: () => profile, getStorageKey: () => midiLearnStorageKey(storagePrefix, profile), annotateParamIndexes,
  };
}
