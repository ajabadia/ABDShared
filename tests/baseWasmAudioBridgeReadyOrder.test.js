/**
 * ABDShared — tests/baseWasmAudioBridgeReadyOrder.test.js
 * Regression: pending state messages must flush before ready callbacks run,
 * so GET_STATE_JSON registered in onReady does not overwrite queued SET_STATE_JSON.
 */

import { describe, expect, it, vi } from 'vitest';
import { createWasmAudioBridge } from '../Utils/index.js';

describe('BaseWasmAudioBridge ready ordering', () => {
  it('sends pending state before ready callbacks (GET_STATE_JSON race)', async () => {
    const sentToWorklet = [];
    const fakePort = { postMessage: (m) => sentToWorklet.push(m), onmessage: null };
    const fakeNode = { port: fakePort, connect: vi.fn(), disconnect: vi.fn() };
    const fakeGain = { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() };
    let pendingAtReady = -1;
    const bridge = createWasmAudioBridge({
      autoUnlock: false,
      isNativeHost: () => false,
      workletUrls: ['w.js'],
      wasmUrls: ['dsp.wasm'],
      processorName: 'test-proc',
      audioContextFactory: () => ({
        sampleRate: 48000, state: 'running', destination: {},
        audioWorklet: { addModule: async () => {} },
        createGain: () => fakeGain, close: async () => {},
      }),
      fetchImpl: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }),
      workletNodeFactory: () => fakeNode,
    });

    bridge.post({ type: 'SET_STATE_JSON', stateJson: '{"params":{"lfoDest":8}}' });
    bridge.onReady(() => {
      pendingAtReady = bridge.pendingCount;
      bridge.post({ type: 'GET_STATE_JSON' });
    });
    expect(bridge.pendingCount).toBe(1);

    const initPromise = bridge.initAudio();
    await vi.waitFor(() => expect(sentToWorklet.some((m) => m.type === 'INIT_WASM')).toBe(true));
    fakePort.onmessage({ data: { type: 'WASM_READY', sampleRate: 48000 } });
    expect(await initPromise).toBe(true);

    expect(pendingAtReady).toBe(0);
    expect(sentToWorklet.map((m) => m.type)).toEqual(['INIT_WASM', 'SET_STATE_JSON', 'GET_STATE_JSON']);
    expect(sentToWorklet[1].stateJson).toBe('{"params":{"lfoDest":8}}');
    await bridge.dispose();
  });
});
