import { BaseWasmAudioBridge } from '../../Utils/Wasm/BaseWasmAudioBridge.js';
import { createWebViewBridgeClient, detectHostKind } from '../../Utils/WebViewBridgeClient.js';
import { createGestureTracker } from '../paramGesture.js';

export function parseBridgePresetList(res) {
  try {
    const obj = typeof res === 'string' ? JSON.parse(res) : res;
    if (Array.isArray(obj?.presets)) {
      return obj.presets.map((p, idx) => ({
        index: Number(p?.index ?? idx),
        name: String(p?.name || `Preset ${idx + 1}`),
        category: Number(p?.categoryId ?? p?.category ?? 0),
        isDrumMode: Boolean(p?.isDrumMode),
      }));
    }
  } catch { /* ignore malformed preset list */ }
  return [];
}

export function createUniversalSynthBridge({
  descriptor,
  defaultState = {},
  paramIndexMap = {},
  factoryPresets = ['Init Patch'],
  processorName = 'abd-universal-wasm-processor',
  workletUrls = ['/wasm/universalSynthWorklet.js', './wasm/universalSynthWorklet.js'],
  wasmUrls = [],
  bankFetchUrls = [],
  parseStateJson,
  onAfterWasmReady,
  customMethods,
} = {}) {
  const win = typeof window !== 'undefined' ? window : null;
  const isNative = detectHostKind(win) !== 'wasm';
  const state = { ...defaultState };
  const listeners = new Set();
  const telListeners = new Set();
  const audioListeners = new Set();
  const midiListeners = new Set();
  let presetIndex = 0;
  let presetName = factoryPresets[0] || 'Init Patch';
  let lastStateJson = '';
  let patchMeta = { presetName, isDrumKit: false, partials: [], populatedDrumNotes: [] };
  let routeMode = 'INT';
  let factoryMeta = factoryPresets.map((name, index) => ({ index, name, category: 0 }));

  const wasm = !isNative ? new BaseWasmAudioBridge({ processorName, workletUrls, wasmUrls }) : null;
  const client = createWebViewBridgeClient({ wasmBridge: wasm });
  const gestures = createGestureTracker({
    beginGesture: (k) => { if (isNative) client.beginGesture?.(k); },
    endGesture: (k) => { if (isNative) client.endGesture?.(k); },
  }, { win });
  const rpc = (method, args = {}) => (isNative && win?.__ABD_BRIDGE__?.call ? win.__ABD_BRIDGE__.call(method, args) : client?.call?.(method, args));
  const emit = (meta) => { const snap = { ...state, presetIndex, presetName }; listeners.forEach((fn) => fn(snap, meta)); };

  const applyJson = (raw) => {
    try {
      const str = typeof raw === 'string' ? raw : JSON.stringify(raw);
      if (!str || str === '{}') return;
      const parsed = JSON.parse(str);
      if (!parsed || typeof parsed !== 'object') return;
      lastStateJson = str;
      const result = parseStateJson ? parseStateJson(str, parsed, state) : parsed.params || parsed;
      if (result && typeof result === 'object') {
        Object.entries(result.flat || result).forEach(([k, v]) => {
          if (typeof v === 'number' && Number.isFinite(v)) state[k] = v;
        });
        if (result.patchMeta) patchMeta = result.patchMeta;
      }
      if (parsed.presetName) presetName = String(parsed.presetName);
      emit();
    } catch { /* ignore malformed state json */ }
  };

  if (wasm) {
    wasm.onMessage?.((msg) => {
      if (msg?.type === 'WASM_READY') {
        audioListeners.forEach((fn) => fn('ready', 'WASM 48kHz'));
        wasm.post({ type: 'GET_STATE_JSON' });
        if (typeof fetch === 'function' && bankFetchUrls.length) {
          const tryNext = (i) => (i >= bankFetchUrls.length ? Promise.resolve(null) : fetch(bankFetchUrls[i]).then((r) => (r?.ok ? r.arrayBuffer() : tryNext(i + 1))).catch(() => tryNext(i + 1)));
          void tryNext(0).then((buf) => {
            if (buf?.byteLength) {
              wasm.post({ type: 'MOUNT_BANK', binary: buf });
              wasm.post({ type: 'RAW_MIDI', bytes: [0xc0, presetIndex & 0x7f] });
              wasm.post({ type: 'GET_STATE_JSON' });
            }
          });
        }
        onAfterWasmReady?.(wasm);
      } else if (msg?.type === 'STATE_JSON' && msg.stateJson) applyJson(msg.stateJson);
      else if (msg?.type === 'TELEMETRY') telListeners.forEach((fn) => fn(msg));
    });
  } else if (isNative) {
    void Promise.resolve(rpc('getStateJson', {})).then(applyJson).catch(() => {});
    void Promise.resolve(rpc('getFactoryPresets', {})).then((r) => {
      const arr = parseBridgePresetList(r);
      if (arr.length) factoryMeta = arr;
    }).catch(() => {});
  }

  const sendRawMidi = (bytes) => {
    if (isNative) void rpc('handleRawMidi', { bytes });
    else wasm?.post({ type: 'RAW_MIDI', bytes });
  };

  const baseBridge = {
    isNative,
    getDescriptor: () => descriptor,
    initAudio: async () => {
      if (isNative) { audioListeners.forEach((fn) => fn('ready', 'Native')); return true; }
      if (wasm && !wasm.isReady) { await wasm.initAudio(); audioListeners.forEach((fn) => fn('ready', 'WASM 48kHz')); }
      return true;
    },
    getState: () => ({ ...state, presetIndex, presetName }),
    getStateJson: () => lastStateJson || JSON.stringify({ params: state, presetName }),
    setStateJson: async (jsonText) => {
      const str = typeof jsonText === 'string' ? jsonText : JSON.stringify(jsonText);
      applyJson(str);
      if (isNative) await rpc('setStateJson', { stateJson: str });
      else if (wasm) wasm.post({ type: 'SET_STATE_JSON', stateJson: str });
    },
    setEngineStateJson: (jsonText) => void baseBridge.setStateJson(jsonText),
    getPatchMeta: () => patchMeta,
    getParam: (k) => state[k] ?? 0,
    setParam: (k, v) => {
      const num = Number(v);
      if (!Number.isFinite(num)) return;
      state[k] = num;
      if (isNative) void rpc('setParamByKey', { key: k, value: num });
      else if (wasm) {
        const idx = paramIndexMap[k];
        if (Number.isInteger(idx)) wasm.post({ type: 'SET_PARAM_INDEX', index: idx, value: num });
        else wasm.post({ type: 'SET_PARAM_KEY', key: k, value: num });
      }
      emit({ key: k, value: num });
    },
    getPresetIndex: () => presetIndex,
    getPresetName: () => presetName,
    setPresetName: (name) => { presetName = String(name || 'Patch'); emit(); },
    listFactoryPresets: () => factoryMeta.map((m) => m.name),
    getFactoryPresetMeta: () => factoryMeta.slice(),
    refreshNativePresets: async () => {
      if (!isNative) return factoryMeta;
      const arr = parseBridgePresetList(await rpc('getFactoryPresets', {}).catch(() => null));
      if (arr.length) factoryMeta = arr;
      return factoryMeta;
    },
    loadFactoryPreset: (idx) => {
      const i = Math.max(0, Math.min(Math.max(0, factoryMeta.length - 1), Number(idx) | 0));
      presetIndex = i;
      presetName = factoryMeta[i]?.name || factoryPresets[i] || `Preset ${i + 1}`;
      if (isNative) void Promise.resolve(rpc('loadFactoryPreset', { index: i })).then(applyJson).catch(() => {});
      else if (wasm) { wasm.post({ type: 'RAW_MIDI', bytes: [0xc0, i & 0x7f] }); wasm.post({ type: 'GET_STATE_JSON' }); }
      emit();
      return true;
    },
    noteOn: (note, vel = 0.85) => {
      const n = Math.max(0, Math.min(127, Number(note) | 0));
      const v = Math.max(0.01, Math.min(1, Number(vel) || 0.85));
      midiListeners.forEach((fn) => fn({ dir: 'INT', bytes: [0x90, n, Math.round(v * 127)] }));
      if (isNative) void rpc('noteOn', { note: n, velocity: v });
      else if (wasm) {
        if (!wasm.isReady) void wasm.initAudio().then(() => wasm.post({ type: 'NOTE_ON', note: n, velocity: v }));
        else wasm.post({ type: 'NOTE_ON', note: n, velocity: v });
      }
    },
    noteOff: (note) => {
      const n = Math.max(0, Math.min(127, Number(note) | 0));
      midiListeners.forEach((fn) => fn({ dir: 'INT', bytes: [0x80, n, 0] }));
      if (isNative) void rpc('noteOff', { note: n });
      else wasm?.post({ type: 'NOTE_OFF', note: n });
    },
    allNotesOff: () => { if (isNative) void rpc('allNotesOff', {}); else wasm?.post({ type: 'ALL_NOTES_OFF' }); },
    auditionNote: (note = 60, vel = 0.85, durationMs = 220) => {
      baseBridge.noteOn(note, vel);
      setTimeout(() => baseBridge.noteOff(note), Math.max(60, Number(durationMs) || 220));
    },
    setPitchBend: (v) => {
      const raw14 = Math.max(0, Math.min(16383, Math.round(8192 + Math.max(-1, Math.min(1, Number(v) || 0)) * 8191)));
      sendRawMidi([0xe0, raw14 & 0x7f, (raw14 >> 7) & 0x7f]);
    },
    setModWheel: (v) => sendRawMidi([0xb0, 1, Math.max(0, Math.min(127, Math.round((Number(v) || 0) * 127)))]),
    setSustainPedal: (down) => sendRawMidi([0xb0, 64, down ? 127 : 0]),
    setRouteMode: (m) => { routeMode = String(m || 'INT'); },
    getRouteMode: () => routeMode,
    beginGesture: (k) => gestures.beginGesture(k),
    endGesture: (k) => gestures.endGesture(k),
    endAllGestures: () => gestures.endAllGestures(),
    rpc,
    onStateChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    onTelemetry: (fn) => { telListeners.add(fn); return () => telListeners.delete(fn); },
    onAudioStatus: (fn) => { audioListeners.add(fn); return () => audioListeners.delete(fn); },
    onMidiActivity: (fn) => { midiListeners.add(fn); return () => midiListeners.delete(fn); },
    destroy: () => { gestures.destroy?.(); listeners.clear(); telListeners.clear(); audioListeners.clear(); midiListeners.clear(); wasm?.destroy?.(); },
  };
  return customMethods ? { ...baseBridge, ...customMethods({ baseBridge, rpc, wasm, isNative, applyJson, emit, state }) } : baseBridge;
}
