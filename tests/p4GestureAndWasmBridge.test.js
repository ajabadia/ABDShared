import { describe, expect, it, vi } from 'vitest';

import {
  createGestureTracker,
  createParamGestures,
} from '../Components/index.js';

import {
  detectNativeHost,
  createWasmAudioBridge,
  createBaseWasmWorkletClass,
  BaseWasmWorkletProcessor,
  detectHostKind,
  createWebViewBridgeClient,
} from '../Utils/index.js';

describe('P4 WebUI Core Promotions (P4-04)', () => {
  it('P4-04: createGestureTracker evita begin/end desbalanceados y cierra huérfanos en pointerup/blur/visibilitychange', () => {
    const events = [];
    const bridge = {
      beginGesture: (id) => events.push(['begin', id]),
      endGesture: (id) => events.push(['end', id]),
    };

    const docTarget = new EventTarget();
    const winTarget = new EventTarget();
    const tracker = createGestureTracker(bridge, { doc: docTarget, win: winTarget });

    expect(tracker.beginGesture(10)).toBe(true);
    expect(tracker.beginGesture(10)).toBe(false);
    expect(tracker.endGesture(999)).toBe(false);
    expect(tracker.getOpenCount()).toBe(1);

    docTarget.dispatchEvent(new Event('pointerup'));
    expect(tracker.getOpenCount()).toBe(0);
    expect(events).toEqual([['begin', 10], ['end', 10]]);

    const wrapped = createParamGestures(bridge, { guardOrphans: true, doc: docTarget, win: winTarget });
    const g = wrapped.gestureFor('cutoff');
    g.onDragStart();
    expect(wrapped.getOpenCount()).toBe(1);
    winTarget.dispatchEvent(new Event('blur'));
    expect(wrapped.getOpenCount()).toBe(0);

    g.onDragStart();
    docTarget.dispatchEvent(new Event('visibilitychange'));
    expect(wrapped.getOpenCount()).toBe(0);

    wrapped.destroy();
    tracker.destroy();
  });

  it('P4-04: BaseWasmAudioBridge cola pre-ready, fallback de URLs, BaseWasmWorkletProcessor y WebViewBridgeClient', async () => {
    const sentToWorklet = [];
    const fakePort = {
      postMessage: (m) => sentToWorklet.push(m),
      onmessage: null,
    };
    const fakeNode = { port: fakePort, connect: vi.fn(), disconnect: vi.fn() };
    const fakeGain = { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() };
    const loadedWorklets = [];
    const fetchedUrls = [];

    const bridge = createWasmAudioBridge({
      autoUnlock: false,
      isNativeHost: () => false,
      workletUrls: ['bad/w.js', 'good/w.js'],
      wasmUrls: ['bad/dsp.wasm', 'good/dsp.wasm'],
      processorName: 'test-proc',
      audioContextFactory: () => ({
        sampleRate: 48000,
        state: 'running',
        destination: {},
        audioWorklet: {
          addModule: async (url) => {
            loadedWorklets.push(url);
            if (url.startsWith('bad')) throw new Error('404');
          },
        },
        createGain: () => fakeGain,
        close: async () => {},
      }),
      fetchImpl: async (url) => {
        fetchedUrls.push(url);
        if (url.startsWith('bad')) return { ok: false };
        return { ok: true, arrayBuffer: async () => new Uint8Array([0, 97, 115, 109]).buffer };
      },
      workletNodeFactory: () => fakeNode,
    });

    bridge.post({ type: 'PARAM_SET', index: 0, value: 0.5 });
    expect(bridge.pendingCount).toBe(1);

    const initPromise = bridge.initAudio();
    await vi.waitFor(() => expect(sentToWorklet.some((m) => m.type === 'INIT_WASM')).toBe(true));
    fakePort.onmessage({ data: { type: 'WASM_READY', sampleRate: 48000 } });
    expect(await initPromise).toBe(true);
    expect(loadedWorklets).toEqual(['bad/w.js', 'good/w.js']);
    expect(fetchedUrls).toEqual(['bad/dsp.wasm', 'good/dsp.wasm']);
    expect(sentToWorklet.some((m) => m.type === 'PARAM_SET' && m.value === 0.5)).toBe(true);
    await bridge.dispose();

    // BaseWasmWorkletProcessor memory buffer grow refresh + UTF-8 scratch
    expect(createBaseWasmWorkletClass()).toBeTypeOf('function');
    const proc = new BaseWasmWorkletProcessor();
    let buf1 = new ArrayBuffer(256);
    proc.wasm = { memory: { buffer: buf1 } };
    proc.scratchStrPtr = 16;
    proc._writeUtf8ToScratch('AB');
    expect(proc.HEAPU8[16]).toBe(65);
    expect(proc.HEAPU8[17]).toBe(66);
    expect(proc.HEAPU8[18]).toBe(0);
    proc.wasm.memory.buffer = new ArrayBuffer(512);
    proc.ensureMemoryViews();
    expect(proc.HEAPU8.buffer.byteLength).toBe(512);

    // Host detection & CHOC WebViewBridgeClient
    expect(detectNativeHost(null)).toBe(false);
    expect(detectHostKind(null)).toBe('wasm');
    const chocCalls = [];
    const chocWin = {
      __ABD_BRIDGE__: {
        isNative: true,
        setParameter: (k, v) => chocCalls.push(['set', k, v]),
        beginGesture: (k) => chocCalls.push(['begin', k]),
        endGesture: (k) => chocCalls.push(['end', k]),
        on: () => () => {},
      },
    };
    expect(detectHostKind(chocWin)).toBe('choc');
    const client = createWebViewBridgeClient({ win: chocWin, doc: null });
    expect(client.isNative).toBe(true);
    client.beginGesture('cutoff');
    client.setParameter('cutoff', 0.75);
    client.endGesture('cutoff');
    client.dispose();
    expect(chocCalls).toEqual([
      ['begin', 'cutoff'],
      ['set', 'cutoff', 0.75],
      ['end', 'cutoff'],
    ]);
  });
});
