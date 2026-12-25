/**
 * @file universalSynthWorklet.js
 * @brief AudioWorkletProcessor universal autocontenido (0 imports externos, sin TextEncoder/TextDecoder)
 *        compatible con el ABI exacto de WasmPluginBridge.cpp (abd_wasm_*).
 */

const MIDI_BUF_BYTES = 2048;
const JSON_BUF_BYTES = 16384;

export function encodeUtf8(txt) {
  const str = String(txt ?? '');
  const out = [];
  for (let i = 0; i < str.length; ++i) {
    let cp = str.charCodeAt(i);
    if (cp >= 0xd800 && cp <= 0xdbff) {
      const lo = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
      if (lo >= 0xdc00 && lo <= 0xdfff) { cp = 0x10000 + ((cp - 0xd800) << 10) + (lo - 0xdc00); ++i; }
      else cp = 0xfffd;
    } else if (cp >= 0xdc00 && cp <= 0xdfff) cp = 0xfffd;
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
  }
  return new Uint8Array(out);
}

export function decodeUtf8(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i];
    if (b < 0x80) { out += String.fromCharCode(b); ++i; continue; }
    let need = 0; let cp = 0; let min = 0;
    if ((b & 0xe0) === 0xc0) { need = 1; cp = b & 0x1f; min = 0x80; }
    else if ((b & 0xf0) === 0xe0) { need = 2; cp = b & 0x0f; min = 0x800; }
    else if ((b & 0xf8) === 0xf0) { need = 3; cp = b & 0x07; min = 0x10000; }
    else { out += '\ufffd'; ++i; continue; }
    let j = 1;
    for (; j <= need; ++j) { const c = bytes[i + j]; if (c === undefined || (c & 0xc0) !== 0x80) break; cp = (cp << 6) | (c & 0x3f); }
    if (j <= need || cp < min || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) { out += '\ufffd'; i += j; continue; }
    i += j;
    if (cp > 0xffff) { cp -= 0x10000; out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)); }
    else out += String.fromCharCode(cp);
  }
  return out;
}

export function createUniversalSynthWorkletProcessorClass(BaseClass = globalThis.AudioWorkletProcessor) {
  return class UniversalSynthWorkletProcessor extends BaseClass {
    constructor() {
      super();
      this.isReady = false; this.wasm = null; this.handle = 0; this.HEAPU8 = null; this.HEAPF32 = null;
      this.outLPtr = 0; this.outRPtr = 0; this.midiPtr = 0; this.jsonPtr = 0; this.telCounter = 0;
      this.probeEnabled = false; this.probeFreqHz = 440; this.probeLevel = 0.25; this.probeWaveform = 0;
      this.probePhase = 0; this.probeSampleCounter = 0; this.sr = 48000; this.heldNotes = new Set();
      this.port.onmessage = (ev) => this.handleMessage(ev.data);
    }

    _syncViews() { const b = this.wasm.memory.buffer; this.HEAPU8 = new Uint8Array(b); this.HEAPF32 = new Float32Array(b); }

    _readCStr(ptr) {
      if (!ptr) return '';
      if (this.HEAPU8.buffer !== this.wasm.memory.buffer) this._syncViews();
      let end = ptr;
      while (end < this.HEAPU8.length && this.HEAPU8[end] !== 0) ++end;
      return decodeUtf8(this.HEAPU8.subarray(ptr, end));
    }

    _writeText(ptr, maxBytes, txt) {
      if (!ptr) return 0;
      if (this.HEAPU8.buffer !== this.wasm.memory.buffer) this._syncViews();
      const bytes = encodeUtf8(txt);
      let len = Math.min(Math.max(0, maxBytes - 1), bytes.length);
      while (len > 0 && (bytes[len] & 0xc0) === 0x80) --len;
      this.HEAPU8.set(bytes.subarray(0, len), ptr);
      this.HEAPU8[ptr + len] = 0;
      return ptr;
    }

    async initWasm(wasmBinary, sr) {
      try {
        this.sr = sr || 48000;
        const base = {
          __cxa_throw: (p) => console.error('[SynthWorklet] C++ exception ptr=' + p),
          _abort_js: () => console.error('[SynthWorklet] WASM abort'),
          abort: () => console.error('[SynthWorklet] WASM abort()'),
          emscripten_notify_memory_growth: () => this._syncViews(),
          emscripten_resize_heap: (r) => {
            const o = this.HEAPU8 ? this.HEAPU8.length : 0;
            try { this.wasm.memory.grow(Math.max(1, ((r - o + 65535) / 65536) | 0)); this._syncViews(); return 1; } catch { return 0; }
          },
          clock_time_get: (_c, _p, pt) => {
            if (this.wasm?.memory && pt) new DataView(this.wasm.memory.buffer).setBigUint64(pt, BigInt(Math.floor((globalThis.currentTime || 0) * 1e9)), true);
            return 0;
          },
        };
        const proxy = new Proxy(base, { get: (t, p) => (p in t ? t[p] : () => 0) });
        const compiled = await WebAssembly.compile(wasmBinary);
        const importObj = { env: proxy, wasi_snapshot_preview1: proxy, a: proxy };
        for (const imp of WebAssembly.Module.imports(compiled)) if (!(imp.module in importObj)) importObj[imp.module] = proxy;
        const instance = await WebAssembly.instantiate(compiled, importObj);
        this.wasm = instance.exports;
        if (!this.wasm?.memory || typeof this.wasm.abd_wasm_create !== 'function') throw new Error('WASM missing abd_wasm_create');
        if (this.wasm.__wasm_call_ctors) this.wasm.__wasm_call_ctors();
        else this.wasm._initialize?.();
        this._syncViews();
        this.handle = this.wasm.abd_wasm_create(this.sr, 128);
        this.outLPtr = this.wasm.malloc(2048); this.outRPtr = this.wasm.malloc(2048);
        this.midiPtr = this.wasm.malloc(MIDI_BUF_BYTES); this.jsonPtr = this.wasm.malloc(JSON_BUF_BYTES);
        this._syncViews();
        this.isReady = true;
        this.port.postMessage({ type: 'WASM_READY', sampleRate: this.sr });
      } catch (err) { this.port.postMessage({ type: 'WASM_ERROR', error: String(err?.message || err) }); }
    }

    handleMessage(d) {
      if (!d) return;
      if (d.type === 'INIT_WASM') { void this.initWasm(d.binary || d.wasmBinary, d.sampleRate); return; }
      const w = this.wasm;
      if (!this.isReady || !w || !this.handle) return;
      if (d.type === 'NOTE_ON') { this.heldNotes.add(d.note | 0); w.abd_wasm_note_on(this.handle, d.note | 0, Number(d.velocity) || 0.85); }
      else if (d.type === 'NOTE_OFF') { this.heldNotes.delete(d.note | 0); w.abd_wasm_note_off(this.handle, d.note | 0); }
      else if (d.type === 'ALL_NOTES_OFF') { this.heldNotes.clear(); w.abd_wasm_all_notes_off(this.handle); }
      else if (d.type === 'SET_PARAM_INDEX') w.abd_wasm_set_param(this.handle, d.index >>> 0, Number(d.value) || 0);
      else if (d.type === 'SET_PARAM_KEY' && typeof w.abd_wasm_set_param_by_key === 'function')
        w.abd_wasm_set_param_by_key(this.handle, this._writeText(this.jsonPtr, JSON_BUF_BYTES, String(d.key || '')), Number(d.value) || 0);
      else if (d.type === 'RAW_MIDI' && d.bytes?.length > 0) {
        const len = d.bytes.length;
        const ptr = len > MIDI_BUF_BYTES ? w.malloc(len) : this.midiPtr;
        if (ptr) {
          if (this.HEAPU8.buffer !== w.memory.buffer) this._syncViews();
          for (let i = 0; i < len; ++i) this.HEAPU8[ptr + i] = d.bytes[i] & 0xff;
          w.abd_wasm_handle_raw_midi(this.handle, ptr, len >>> 0);
          if (ptr !== this.midiPtr) w.free(ptr);
        }
      } else if (d.type === 'SET_PROBE') {
        this.probeEnabled = Boolean(d.enabled);
        this.probeFreqHz = Math.max(20, Math.min(20000, Number(d.freqHz) || 440));
        this.probeLevel = Math.max(0, Math.min(1, Number(d.level) || 0.25));
        this.probeWaveform = Math.max(0, Math.min(3, Number(d.waveform) | 0));
      } else if (d.type === 'GET_STATE_JSON') this.port.postMessage({ type: 'STATE_JSON', stateJson: this._readCStr(w.abd_wasm_get_state_json(this.handle)) });
      else if (d.type === 'SET_STATE_JSON') {
        const txt = String(d.stateJson || ''); const byteLen = encodeUtf8(txt).length;
        const ptr = byteLen + 1 > JSON_BUF_BYTES ? w.malloc(byteLen + 1) : this.jsonPtr;
        if (ptr) { w.abd_wasm_set_state_json(this.handle, this._writeText(ptr, ptr === this.jsonPtr ? JSON_BUF_BYTES : byteLen + 1, txt)); if (ptr !== this.jsonPtr) w.free(ptr); }
      } else if (d.type === 'MOUNT_BANK' && d.binary && typeof w.abd_wasm_mount_bank === 'function') {
        const bytes = new Uint8Array(d.binary); const ptr = bytes.byteLength > 0 ? w.malloc(bytes.byteLength) : 0;
        if (ptr) {
          if (this.HEAPU8.buffer !== w.memory.buffer) this._syncViews();
          this.HEAPU8.set(bytes, ptr);
          const ok = w.abd_wasm_mount_bank(this.handle, ptr, bytes.byteLength >>> 0);
          w.free(ptr);
          this.port.postMessage({ type: 'BANK_MOUNTED', ok: Boolean(ok), bytes: bytes.byteLength });
        }
      }
    }

    process(_inputs, outputs) {
      const out = outputs?.[0];
      if (!this.isReady || !this.wasm || !this.handle || !out || out.length === 0) return true;
      const outL = out[0]; const outR = out.length > 1 ? out[1] : null; const n = outL.length;
      if (n <= 0) return true;
      if (this.HEAPF32.buffer !== this.wasm.memory.buffer) this._syncViews();
      let pkL = 0; let pkR = 0;
      for (let off = 0; off < n; off += 512) {
        const m = Math.min(512, n - off);
        this.wasm.abd_wasm_process(this.handle, this.outLPtr, this.outRPtr, m);
        if (this.HEAPF32.buffer !== this.wasm.memory.buffer) this._syncViews();
        const oL = this.outLPtr >> 2; const oR = this.outRPtr >> 2; const f32 = this.HEAPF32;
        for (let i = 0; i < m; ++i) {
          let p = 0;
          if (this.probeEnabled) {
            if (this.probeWaveform === 0) p = Math.sin(this.probePhase * 6.283185307);
            else if (this.probeWaveform === 1) p = 2 * this.probePhase - 1;
            else if (this.probeWaveform === 2) p = Math.random() * 2 - 1;
            else p = (this.probeSampleCounter++ % Math.max(1, this.sr | 0)) === 0 ? 1 : 0;
            p *= this.probeLevel;
            this.probePhase = (this.probePhase + this.probeFreqHz / this.sr) % 1;
          }
          const l = f32[oL + i] + p; const r = f32[oR + i] + p;
          outL[off + i] = l; if (outR) outR[off + i] = r;
          if (Math.abs(l) > pkL) pkL = Math.abs(l); if (Math.abs(r) > pkR) pkR = Math.abs(r);
        }
      }
      if (++this.telCounter >= 10) {
        this.telCounter = 0;
        let activeVoices = this.heldNotes.size;
        if (typeof this.wasm.abd_wasm_get_telemetry_json === 'function') {
          const m = /"activeVoices":(\d+)/.exec(this._readCStr(this.wasm.abd_wasm_get_telemetry_json(this.handle)));
          if (m) activeVoices = Number(m[1]) || 0;
        }
        const scope = []; const step = Math.max(1, (n / 64) | 0);
        for (let i = 0; i < n && scope.length < 64; i += step) scope.push(outL[i]);
        this.port.postMessage({ type: 'TELEMETRY', peakL: pkL, peakR: pkR, activeVoices, scope });
      }
      return true;
    }
  };
}

export function registerUniversalSynthWorklet(names = ['abd-universal-wasm-processor', 'd50-wasm-processor', 'jv880-wasm-processor']) {
  if (typeof globalThis.registerProcessor !== 'function' || typeof globalThis.AudioWorkletProcessor !== 'function') return false;
  const Cls = createUniversalSynthWorkletProcessorClass(globalThis.AudioWorkletProcessor);
  for (const name of (Array.isArray(names) ? names : [names])) {
    try { globalThis.registerProcessor(name, Cls); } catch { /* ignore duplicate registration */ }
  }
  return true;
}

registerUniversalSynthWorklet();
