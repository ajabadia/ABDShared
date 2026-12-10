/**
 * @file BaseWasmWorkletProcessor.js
 * @brief Base reutilizable para AudioWorkletProcessor sobre WebAssembly en la suite ABDSynths.
 *
 * Funciona tanto dentro de AudioWorkletGlobalScope como en Node/Vitest (fallback seguro
 * cuando globalThis.AudioWorkletProcessor no existe).
 */

class FallbackWorkletBase {
  constructor() {
    this.port = { postMessage() {}, onmessage: null };
  }
}

export function createBaseWasmWorkletClass(BaseClass = globalThis.AudioWorkletProcessor || FallbackWorkletBase) {
  return class BaseWasmWorklet extends BaseClass {
    constructor(opts = {}) {
      super();
      this.isReady = false;
      this.wasm = null;
      this.engineHandle = 0;
      this.debug = false;
      this.scratchStrPtr = 0;
      this.scratchStrCap = Math.max(256, Number(opts.scratchStrCap ?? 65536));

      this.HEAP8 = null;
      this.HEAPU8 = null;
      this.HEAP16 = null;
      this.HEAP32 = null;
      this.HEAPF32 = null;
      this.HEAPF64 = null;

      if (this.port) {
        this.port.onmessage = (event) => this.handleMessage(event?.data);
      }
    }

    _allocate(size) {
      if (this.wasm && typeof this.wasm.malloc === 'function') {
        return this.wasm.malloc(size);
      }
      return 0;
    }

    refreshMemoryViews() {
      const mem = this.wasm?.memory;
      if (!mem?.buffer) return;
      const buf = mem.buffer;
      this.HEAP8 = new Int8Array(buf);
      this.HEAPU8 = new Uint8Array(buf);
      this.HEAP16 = new Int16Array(buf);
      this.HEAP32 = new Int32Array(buf);
      this.HEAPF32 = new Float32Array(buf);
      this.HEAPF64 = new Float64Array(buf);
    }

    ensureMemoryViews() {
      const buf = this.wasm?.memory?.buffer;
      if (buf && (!this.HEAPU8 || this.HEAPU8.buffer !== buf)) {
        this.refreshMemoryViews();
      }
    }

    _writeUtf8ToScratch(str) {
      if (!this.scratchStrPtr || !this.wasm?.memory?.buffer) return 0;
      this.ensureMemoryViews();
      const text = String(str ?? '');
      const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
      if (encoder) {
        const bytes = encoder.encode(text);
        const len = Math.min(bytes.length, this.scratchStrCap - 1);
        this.HEAPU8.set(bytes.subarray(0, len), this.scratchStrPtr);
        this.HEAPU8[this.scratchStrPtr + len] = 0;
        return this.scratchStrPtr;
      }
      const len = Math.min(text.length, this.scratchStrCap - 1);
      for (let i = 0; i < len; ++i) {
        this.HEAPU8[this.scratchStrPtr + i] = text.charCodeAt(i) & 0xff;
      }
      this.HEAPU8[this.scratchStrPtr + len] = 0;
      return this.scratchStrPtr;
    }

    handleMessage(data) {
      if (!data) return;
      if (data.type === 'INIT_WASM') {
        this.debug = data.debug === true;
        void this.initWasmFromBinary(
          data.binary,
          data.sampleRate || (typeof globalThis.sampleRate === 'number' ? globalThis.sampleRate : 44100),
        );
        return;
      }
      if (this.isReady && this.wasm && this.engineHandle) {
        this.onAudioMessage(data);
      }
    }

    async initWasmFromBinary(_binary, _sampleRate) {
      // Subclasses instantiate WASM exports, allocate scratch/buffers, set isReady=true,
      // and post { type: 'WASM_READY', sampleRate } on this.port.
    }

    onAudioMessage(_data) {
      // Subclasses dispatch synth-specific messages.
    }

    onRender(_outL, _outR, _numFrames) {
      // Subclasses render DSP output into outL/outR.
    }

    process(_inputs, outputs) {
      if (!this.isReady || !this.wasm || !this.engineHandle) return true;
      this.ensureMemoryViews();
      const output = outputs?.[0];
      if (!output || output.length === 0) return true;
      const outL = output[0];
      const outR = output[1] || outL;
      this.onRender(outL, outR, outL.length);
      return true;
    }
  };
}

export class BaseWasmWorkletProcessor extends createBaseWasmWorkletClass() {}
