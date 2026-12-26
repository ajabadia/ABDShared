import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createUniversalSynthWorkletProcessorClass, decodeUtf8, encodeUtf8 } from '../Utils/Wasm/universalSynthWorklet.js';
import {
  createCanonicalCompareController,
  createCanonicalPatchHistory,
  createUniversalSynthBridge,
} from '../Components/StandaloneHost/index.js';
import { runWebHubCli } from '../Scripts/webui/serve_web_hub.mjs';
import { runSynthBuild } from '../Scripts/release/synth_build.mjs';
import { runSynthSnapshot } from '../Scripts/release/snapshot_synth.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..');

describe('Fase F4 Standalone Host Runtime & CLI Orchestrators', () => {
  it('encodeUtf8 and decodeUtf8 handle multi-byte and surrogate inputs safely', () => {
    const sample = 'Roland D-50 — ñ';
    expect(decodeUtf8(encodeUtf8(sample))).toBe(sample);
    expect(Array.from(encodeUtf8('\ud800'))).toEqual([0xef, 0xbf, 0xbd]);
  });

  it('UniversalSynthWorklet renders >512 sample blocks and handles STATE_JSON', () => {
    class MockProc { constructor() { this.port = { messages: [], postMessage: (m) => this.port.messages.push(m) }; } }
    const Cls = createUniversalSynthWorkletProcessorClass(MockProc);
    const proc = new Cls();
    const buf = new ArrayBuffer(4096 * 4);
    proc.isReady = true;
    proc.handle = 1;
    proc.outLPtr = 0;
    proc.outRPtr = 512 * 4;
    proc.jsonPtr = 2048 * 4;
    proc.HEAPF32 = new Float32Array(buf);
    proc.HEAPU8 = new Uint8Array(buf);
    const calls = [];
    proc.wasm = {
      memory: { buffer: buf },
      abd_wasm_process: (_h, lPtr, rPtr, n) => {
        calls.push(n);
        const f = new Float32Array(buf);
        for (let i = 0; i < n; i += 1) { f[(lPtr >> 2) + i] = 0.25; f[(rPtr >> 2) + i] = -0.25; }
      },
      abd_wasm_get_state_json: () => {
        const bytes = encodeUtf8('{"ok":true}');
        new Uint8Array(buf).set(bytes, 3072 * 4);
        new Uint8Array(buf)[3072 * 4 + bytes.length] = 0;
        return 3072 * 4;
      },
    };
    const outL = new Float32Array(700);
    const outR = new Float32Array(700);
    expect(proc.process([], [[outL, outR]])).toBe(true);
    expect(calls).toEqual([512, 188]);
    expect(outL[0]).toBeCloseTo(0.25);
    expect(outR[699]).toBeCloseTo(-0.25);
    proc.handleMessage({ type: 'GET_STATE_JSON' });
    expect(proc.port.messages.at(-1)).toEqual({ type: 'STATE_JSON', stateJson: '{"ok":true}' });
  });

  it('createUniversalSynthBridge integrates PatchHistory and Compare A/B', () => {
    const bridge = createUniversalSynthBridge({
      descriptor: { typeId: 'test_synth', displayName: 'TestSynth' },
      defaultState: { cutoff: 0.5 },
      factoryPresets: ['Init', 'Lead'],
    });
    const hist = createCanonicalPatchHistory(bridge);
    const cmp = createCanonicalCompareController(bridge);
    bridge.setParam('cutoff', 0.8);
    expect(hist.getCounts().undo).toBe(1);
    expect(cmp.toggle()).toBe(true);
    expect(cmp.toggle()).toBe(false);
    hist.destroy();
    bridge.destroy();
  });

  it('web:hub --check, synth:build --dry-run, and synth:snapshot --check pass cleanly', () => {
    const logs = [];
    const io = { log: (m) => logs.push(m), error: (m) => logs.push(m) };
    expect(runWebHubCli(['--check'], io)).toBe(0);
    expect(runSynthBuild(['--repo', path.resolve(SHARED_ROOT, '..', 'ABDRJV880'), '--dry-run'], io)).toBe(0);
    expect(runSynthSnapshot(['--repo', path.resolve(SHARED_ROOT, '..', 'ABDRJV880'), '--check'], io)).toBe(0);
  });
});
