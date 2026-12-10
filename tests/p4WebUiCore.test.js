import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';

import {
  createGestureTracker,
  createParamGestures,
  createNoticeLog,
  createNoticeService,
  parseMidiLearnCatalogJson,
  matchProfileByPortName,
  matchProfileByIdentityReply,
  createMidiLearnAutoDetector,
  createMidiLearnPersistence,
} from '../Components/index.js';

import {
  createHistoryManager,
  createParamStore,
  createCompareManager,
  createWriteManager,
  detectNativeHost,
  createWasmAudioBridge,
  createBaseWasmWorkletClass,
  BaseWasmWorkletProcessor,
  detectHostKind,
  createWebViewBridgeClient,
} from '../Utils/index.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('P4 WebUI Core Promotions (P4-04, P4-08, P4-10, P4-11)', () => {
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

  it('P4-08: ParamStore (clamping, discreto, anti-eco, HistoryManager) y PatchFlow', () => {
    const hm = createHistoryManager();
    const sent = [];
    const store = createParamStore({
      history: hm,
      bridge: {
        setParameter: (id, norm) => sent.push([id, norm]),
        beginGesture: vi.fn(),
        endGesture: vi.fn(),
      },
      parameters: [
        { id: 'cutoff', min: 20, max: 20020, default: 1020 },
        { id: 'mode', min: 0, max: 3, default: 1, isDiscrete: true },
      ],
    });
    hm.init(store.getSnapshot());

    const ctrlA = { setValue: vi.fn() };
    const ctrlB = { setValue: vi.fn() };
    store.register('cutoff', ctrlA);
    store.register('cutoff', ctrlB);
    ctrlA.setValue.mockClear();
    ctrlB.setValue.mockClear();

    store.setParam('cutoff', 99999, { sourceControl: ctrlA, coalesceKey: 'c', nowMs: 1000 });
    expect(store.get('cutoff')).toBe(20020);
    expect(ctrlA.setValue).not.toHaveBeenCalled();
    expect(ctrlB.setValue).toHaveBeenCalledWith(1, false);
    expect(sent.at(-1)).toEqual(['cutoff', 1]);

    store.setParam('mode', 2.6, { coalesceKey: 'm', nowMs: 1200 });
    expect(store.get('mode')).toBe(3);

    // PatchFlow Compare + Write
    let currentSlot = 4;
    let editVal = 99;
    let savedToSlot = null;
    const compare = createCompareManager({
      readSnapshot: () => ({ slot: currentSlot, val: editVal }),
      loadSaved: () => { editVal = 10; },
      restore: (snap) => { editVal = snap.val; },
    });
    expect(compare.enter()).toBe(true);
    expect(editVal).toBe(10);
    expect(compare.exit()).toBe(true);
    expect(editVal).toBe(99);

    const writer = createWriteManager({
      slotCount: 64,
      nameMaxLen: 8,
      getCurrentSlot: () => currentSlot,
      seedName: (s) => `INIT_${s}`,
      cycleChar: (name) => name,
      savePreset: (slot, name) => { savedToSlot = { slot, name }; return true; },
    });
    writer.enter();
    writer.cycleSlot(true);
    writer.advanceToName();
    writer.setName('LEAD_TEST');
    expect(writer.commit()).toBe(true);
    expect(savedToSlot).toEqual({ slot: 5, name: 'LEAD_TES' });
  });

  it('P4-10: midiLearnAutoDetect con los 5 perfiles de Contracts/profiles y midiLearnPersistence', async () => {
    const profDir = path.join(ROOT_DIR, 'Contracts', 'profiles');
    const jsonFiles = ['boss_dr5.json', 'emu_emax2.json', 'generic_cc.json', 'roland_mc303.json', 'roland_tb303.json'];
    const rawProfiles = jsonFiles.map((f) => JSON.parse(fs.readFileSync(path.join(profDir, f), 'utf8')));

    const parsed = parseMidiLearnCatalogJson({ profiles: rawProfiles });
    expect(parsed).toHaveLength(5);

    const portMatch = matchProfileByPortName(parsed, 'USB MIDI Roland MC-303 In');
    expect(portMatch?.device).toBe('roland_mc303');

    // Standard Universal Identity Reply for Roland MC-303 (41, 46 00, 00 03)
    const mc303Reply = [0xF0, 0x7E, 0x10, 0x06, 0x02, 0x41, 0x46, 0x00, 0x00, 0x03, 0x01, 0x00, 0x00, 0x00, 0xF7];
    const sysexMatch = matchProfileByIdentityReply(parsed, mc303Reply);
    expect(sysexMatch?.device).toBe('roland_mc303');

    const imported = [];
    const detector = createMidiLearnAutoDetector({
      store: { importJson: (raw) => { imported.push(raw); return { ok: true }; } },
      storage: null,
    });
    detector.setCatalogJson({ profiles: rawProfiles });
    const detected = detector.handleMidiDevices({ inputs: [{ name: 'Roland TB-303 Port', enabled: true }] });
    expect(detected?.device).toBe('roland_tb303');
    expect(imported).toHaveLength(1);

    // Persistence + corrupt tolerant + DAW priority merge
    const memStore = new Map();
    const storage = {
      getItem: (k) => memStore.get(k) ?? null,
      setItem: (k, v) => memStore.set(k, v),
      removeItem: (k) => memStore.delete(k),
    };
    const hostSaved = [];
    const persistence = createMidiLearnPersistence({
      storageKey: 'test.ml.v1',
      storage,
      hostSetState: (s) => hostSaved.push(s),
      hostGetState: async () => JSON.stringify({ cc74: 'vcf_cutoff_daw' }),
    });
    persistence.save({ cc74: 'old_cutoff', cc1: 'lfo_rate' });
    expect(hostSaved).toHaveLength(1);
    const merged = await persistence.loadAndMerge();
    expect(merged).toEqual({ cc74: 'vcf_cutoff_daw', cc1: 'lfo_rate' });

    storage.setItem('test.ml.v1', '{broken-json');
    expect(persistence.loadLocal()).toBeNull();
  });

  it('P4-11: createNoticeService (aria-live, dedup xN, sticky error, log-only y reportLoadFailure)', () => {
    const log = createNoticeLog(2);
    log.add({ id: 1, message: 'a' });
    log.add({ id: 2, message: 'b' });
    log.add({ id: 3, message: 'c' });
    expect(log.list().map((e) => e.message)).toEqual(['b', 'c']);

    const svc = createNoticeService({ autoHideMs: 0, maxVisible: 2 });
    const root = svc.getRoot();
    expect(root?.getAttribute('aria-live')).toBe('polite');
    expect(root?.getAttribute('role')).toBe('status');

    const n1 = svc.push({ severity: 'info', message: 'Preset saved' });
    const n2 = svc.push({ severity: 'info', message: 'Preset saved' });
    expect(n1).toBe(n2);
    expect(svc.list()).toHaveLength(1);
    expect(root?.querySelector('.abd-notice__text')?.textContent).toBe('Preset saved (x2)');

    const onView = vi.fn();
    const errNotice = svc.reportLoadFailure('bank.syx', ['bad header', 'checksum mismatch'], { onView });
    expect(errNotice?.sticky).toBe(true);
    expect(errNotice?.severity).toBe('error');
    root?.querySelector('.abd-notice__action--view')?.click();
    expect(onView).toHaveBeenCalledTimes(1);

    svc.record('Background export ok', 'success');
    expect(svc.list()).toHaveLength(1); // record() no añade toast visible
    expect(svc.getLog().some((e) => e.message === 'Background export ok')).toBe(true);

    svc.destroy();
  });
});
