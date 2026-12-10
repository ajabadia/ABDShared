/**
 * @file BaseWasmAudioBridge.js
 * @brief Transporte AudioWorklet + WASM compartido para modo navegador (fuera de WebView nativo).
 */

export function detectNativeHost(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return false;
  if (win.__ABD_BRIDGE__?.isNative) return true;
  if (typeof win.chrome?.webview?.postMessage === 'function') return true;
  return false;
}

export class BaseWasmAudioBridge {
  #workletUrls;
  #wasmUrls;
  #processorName;
  #initTimeoutMs;
  #outputChannelCount;
  #debug;
  #maxPendingMessages;
  #win;
  #fetchImpl;
  #isNativeHost;
  #audioContextFactory;
  #workletNodeFactory;

  #audioCtx = null;
  #workletNode = null;
  #masterGain = null;
  #isInitialized = false;
  #initPromise = null;
  #pendingMessages = [];
  #telemetryCallbacks = new Set();
  #readyCallbacks = new Set();
  #messageCallbacks = new Set();
  #gestureAttached = false;
  #cleanupUnlock = null;

  constructor(config = {}) {
    this.#workletUrls = Array.isArray(config.workletUrls) ? config.workletUrls.slice() : [];
    this.#wasmUrls = Array.isArray(config.wasmUrls) ? config.wasmUrls.slice() : [];
    this.#processorName = config.processorName || 'abd-wasm-worklet-processor';
    this.#initTimeoutMs = Math.max(500, Number(config.initTimeoutMs ?? 10000));
    this.#outputChannelCount = Array.isArray(config.outputChannelCount) ? config.outputChannelCount : [2];
    this.#debug = Boolean(config.debug);
    this.#maxPendingMessages = Math.max(16, Number(config.maxPendingMessages ?? 1024));
    this.#win = config.win !== undefined ? config.win : (typeof window !== 'undefined' ? window : null);
    this.#fetchImpl = config.fetchImpl ?? (typeof fetch === 'function' ? (...args) => fetch(...args) : null);
    this.#isNativeHost = typeof config.isNativeHost === 'function'
      ? config.isNativeHost
      : () => detectNativeHost(this.#win);
    this.#audioContextFactory = config.audioContextFactory ?? ((opts) => {
      const Ctor = this.#win?.AudioContext || this.#win?.webkitAudioContext;
      return typeof Ctor === 'function' ? new Ctor(opts) : null;
    });
    this.#workletNodeFactory = config.workletNodeFactory ?? ((ctx, name, opts) => {
      const Ctor = this.#win?.AudioWorkletNode || globalThis.AudioWorkletNode;
      return new Ctor(ctx, name, opts);
    });

    if (config.autoUnlock !== false) {
      this.#attachFirstGestureUnlock();
    }
  }

  get audioContext() { return this.#audioCtx; }
  get ready() { return this.#isInitialized; }
  get pendingCount() { return this.#pendingMessages.length; }

  onTelemetry(cb) {
    if (typeof cb !== 'function') return () => {};
    this.#telemetryCallbacks.add(cb);
    return () => this.#telemetryCallbacks.delete(cb);
  }

  onReady(cb) {
    if (typeof cb !== 'function') return () => {};
    this.#readyCallbacks.add(cb);
    if (this.#isInitialized) cb();
    return () => this.#readyCallbacks.delete(cb);
  }

  onMessage(cb) {
    if (typeof cb !== 'function') return () => {};
    this.#messageCallbacks.add(cb);
    return () => this.#messageCallbacks.delete(cb);
  }

  #attachFirstGestureUnlock() {
    const win = this.#win;
    if (this.#gestureAttached || !win || typeof win.addEventListener !== 'function') return;
    if (!win.AudioContext && !win.webkitAudioContext && !this.#audioContextFactory) return;
    this.#gestureAttached = true;

    const cleanup = () => {
      win.removeEventListener('pointerdown', unlock, true);
      win.removeEventListener('keydown', unlock, true);
      this.#cleanupUnlock = null;
    };
    const unlock = () => {
      if (this.#isNativeHost()) {
        cleanup();
        return;
      }
      void this.initAudio();
      cleanup();
    };

    win.addEventListener('pointerdown', unlock, true);
    win.addEventListener('keydown', unlock, true);
    this.#cleanupUnlock = cleanup;
  }

  async #fetchFirstAvailable(urls) {
    if (!this.#fetchImpl || !urls.length) {
      throw new Error('No fetch implementation or WASM URLs configured');
    }
    let lastErr = null;
    for (const url of urls) {
      try {
        const res = await this.#fetchImpl(url);
        if (res && res.ok) return res;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr ?? new Error(`Failed to fetch any of: ${urls.join(', ')}`);
  }

  async #addWorkletModuleFirstAvailable(ctx, urls) {
    if (!ctx?.audioWorklet?.addModule || !urls.length) {
      throw new Error('AudioWorklet addModule or worklet URLs unavailable');
    }
    let lastErr = null;
    for (const url of urls) {
      try {
        await ctx.audioWorklet.addModule(url);
        return;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr ?? new Error(`Failed to load worklet module from: ${urls.join(', ')}`);
  }

  async initAudio() {
    if (this.#isInitialized) {
      if (this.#audioCtx && this.#audioCtx.state === 'suspended') {
        await this.#audioCtx.resume?.().catch(() => {});
      }
      return true;
    }
    if (this.#initPromise) return this.#initPromise;

    this.#initPromise = this.#initAudioPipeline();
    try {
      return await this.#initPromise;
    } finally {
      this.#initPromise = null;
    }
  }

  async #initAudioPipeline() {
    try {
      const ctx = this.#audioContextFactory({ latencyHint: 'interactive' });
      if (!ctx) return false;
      this.#audioCtx = ctx;

      if (ctx.state === 'suspended') {
        await ctx.resume?.().catch(() => {});
      }

      await this.#addWorkletModuleFirstAvailable(ctx, this.#workletUrls);
      const response = await this.#fetchFirstAvailable(this.#wasmUrls);
      const wasmBinary = await response.arrayBuffer();

      const node = this.#workletNodeFactory(ctx, this.#processorName, {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: this.#outputChannelCount,
      });
      this.#workletNode = node;

      let resolveReady;
      let rejectReady;
      const readyPromise = new Promise((resolve, reject) => {
        const tm = setTimeout(() => reject(new Error('Timed out waiting for WASM_READY')), this.#initTimeoutMs);
        resolveReady = () => { clearTimeout(tm); resolve(); };
        rejectReady = (err) => { clearTimeout(tm); reject(err); };
      });

      node.port.onmessage = (event) => {
        const data = event?.data;
        if (!data) return;
        if (data.type === 'WASM_READY') {
          resolveReady();
        } else if (data.type === 'WASM_ERROR') {
          rejectReady(new Error(data.error || 'WASM initialization failed'));
        } else if (data.type === 'TELEMETRY') {
          for (const cb of this.#telemetryCallbacks) cb(data);
        }
        for (const cb of this.#messageCallbacks) cb(data);
      };

      node.port.postMessage({
        type: 'INIT_WASM',
        binary: wasmBinary,
        sampleRate: ctx.sampleRate,
        debug: this.#debug,
      });

      if (typeof ctx.createGain === 'function') {
        this.#masterGain = ctx.createGain();
        this.#masterGain.gain.value = 1.0;
        node.connect(this.#masterGain);
        this.#masterGain.connect(ctx.destination);
      } else if (ctx.destination) {
        node.connect(ctx.destination);
      }

      await readyPromise;
      this.#isInitialized = true;
      for (const cb of this.#readyCallbacks) cb();
      this.#flushPendingMessages();
      return true;
    } catch (err) {
      if (this.#debug) {
        console.warn('[BaseWasmAudioBridge] WASM init failed:', err);
      }
      await this.dispose();
      return false;
    }
  }

  post(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'NOTE_ON' && !this.#isInitialized && !this.#initPromise && !this.#isNativeHost()) {
      void this.initAudio();
    } else if (msg.type === 'NOTE_ON' && this.#audioCtx && this.#audioCtx.state === 'suspended') {
      void this.#audioCtx.resume?.().catch(() => {});
    }

    if (this.#isInitialized && this.#workletNode) {
      this.#workletNode.port.postMessage(msg);
      return;
    }
    if (this.#pendingMessages.length < this.#maxPendingMessages) {
      this.#pendingMessages.push(msg);
    }
  }

  setMasterGain(value) {
    const clamped = Math.max(0, Math.min(2, Number(value ?? 1)));
    if (this.#masterGain?.gain) {
      this.#masterGain.gain.value = clamped;
    }
  }

  #flushPendingMessages() {
    if (!this.#isInitialized || !this.#workletNode || this.#pendingMessages.length === 0) return;
    const queue = this.#pendingMessages;
    this.#pendingMessages = [];
    for (const msg of queue) {
      this.#workletNode.port.postMessage(msg);
    }
  }

  async dispose() {
    this.#cleanupUnlock?.();
    this.#isInitialized = false;
    this.#pendingMessages = [];
    try {
      this.#workletNode?.disconnect?.();
      this.#masterGain?.disconnect?.();
      await this.#audioCtx?.close?.();
    } catch {
      // Ignore cleanup errors
    }
    this.#workletNode = null;
    this.#masterGain = null;
    this.#audioCtx = null;
  }
}

export function createWasmAudioBridge(config = {}) {
  return new BaseWasmAudioBridge(config);
}
