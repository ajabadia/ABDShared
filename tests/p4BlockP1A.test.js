import { describe, expect, it, vi } from 'vitest';

import {
  ThemeManager,
  createThemeManager,
  createGlobalSettingsModal,
  createSavePresetModal,
  filterWavetableCatalog,
  createWavetableBrowserModal,
} from '../Components/index.js';

import {
  createWebMidiService,
  IDENTITY_INQUIRY_HEX,
  createWebMidiDiscovery,
  createShortcutRegistry,
  encodeWav,
  decodeWavHeaderAndSamples,
  createLiveRecorder,
  encodeMidiFileType1,
} from '../Utils/index.js';

import {
  DIAGNOSTICS_PROTOCOL_VERSION,
  analyzeAudioBufferMetrics,
  formatDiagnosticReport,
} from '../Code/DiagnosticProbe/WebUI/index.js';

describe('P4 Block P1-A Promotions (P4-13 .. P4-16)', () => {
  it('P4-13: WebMidiService y WebMidiDiscovery (SysEx Identity Inquiry + fallback por puerto)', async () => {
    const sentOut = [];
    const inputPort = { id: 'in-1', name: 'Roland MC-303 Port', manufacturer: 'Roland', state: 'connected', onmidimessage: null };
    const outputPort = { id: 'out-1', name: 'Roland MC-303 Port', manufacturer: 'Roland', state: 'connected', send: (d) => sentOut.push(Array.from(d)) };
    const fakeAccess = {
      inputs: new Map([['in-1', inputPort]]),
      outputs: new Map([['out-1', outputPort]]),
      onstatechange: null,
    };

    const svc = createWebMidiService({ sysex: false, requestAccess: async () => fakeAccess });
    expect(await svc.init()).toBe(true);
    expect(svc.getInputs()).toHaveLength(1);
    expect(svc.getOutputs()).toHaveLength(1);

    const incoming = [];
    svc.onMidiInput((portIdx, bytes) => incoming.push([portIdx, Array.from(bytes)]));
    inputPort.onmidimessage({ data: new Uint8Array([0x90, 60, 100]) });
    expect(incoming).toEqual([[1, [0x90, 60, 100]]]);

    svc.sendNoteOn(1, 2, 60, 1.0);
    svc.sendCC(1, 2, 74, 99);
    svc.sendNoteOff(1, 2, 60);
    expect(sentOut).toEqual([
      [0x91, 60, 127],
      [0xb1, 74, 99],
      [0x81, 60, 0],
    ]);
    svc.dispose();

    // Discovery SysEx + port fallback
    const sysexOut = [];
    const discIn = { id: 'i1', name: 'Generic USB MIDI', onmidimessage: null };
    const discOut = {
      id: 'o1',
      name: 'Generic USB MIDI',
      send: (bytes) => {
        sysexOut.push(Array.from(bytes));
        // Simula Identity Reply de Roland MC-303 al recibir F0 7E 7F 06 01 F7
        discIn.onmidimessage?.({
          data: new Uint8Array([0xf0, 0x7e, 0x10, 0x06, 0x02, 0x41, 0x46, 0x00, 0x00, 0x03, 0x01, 0x00, 0x00, 0x00, 0xf7]),
        });
      },
    };
    const disc = createWebMidiDiscovery({
      requestAccess: async () => ({ inputs: new Map([['i1', discIn]]), outputs: new Map([['o1', discOut]]) }),
    });
    expect(IDENTITY_INQUIRY_HEX).toBe('F0 7E 7F 06 01 F7');
    const found = await disc.scan(20);
    expect(sysexOut[0]).toEqual([0xf0, 0x7e, 0x7f, 0x06, 0x01, 0xf7]);
    expect(found[0]).toMatchObject({ hardwareId: 'roland_mc303', isSysExVerified: true });
    disc.dispose();
  });

  it('P4-14: ThemeManager y GlobalSettingsModal (WebFrame v2)', () => {
    const store = new Map();
    const storage = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    };
    const tm = createThemeManager({ defaultFamily: 'virus-snow', storage });
    expect(tm).toBeInstanceOf(ThemeManager);
    const seen = [];
    const unsub = tm.onChange((fam, scheme, id) => seen.push({ fam, scheme, id }));
    tm.setScheme('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('virus-snow-dark');
    tm.setFamily('mc303');
    expect(document.documentElement.getAttribute('data-theme')).toBe('mc303-dark');
    tm.toggleScheme();
    expect(document.documentElement.getAttribute('data-theme')).toBe('mc303-light');
    expect(seen.at(-1)).toEqual({ fam: 'mc303', scheme: 'light', id: 'mc303-light' });
    unsub();
    tm.destroy();

    const onCommit = vi.fn();
    const onSelectMidiInput = vi.fn();
    const modal = createGlobalSettingsModal({
      initialState: { locale: 'en', colorScheme: 'dark', themeFamily: 'ms2000', workingDirectory: '/tmp' },
      isNative: () => true,
      interactiveMidiInputs: true,
      getSampleRate: () => 48000,
      getMidiDevices: () => ({ inputs: [{ id: 'm1', name: 'Virus MIDI', enabled: false }], outputs: [] }),
      onCommit,
      onSelectMidiInput,
    });
    modal.open();
    const dlg = modal.getDialogShell().dialog;
    expect(dlg.querySelector('#abd-set-theme')).toBeTruthy();
    dlg.querySelector('[data-midi-input-id="m1"]').click();
    expect(onSelectMidiInput).toHaveBeenCalledWith('m1');
    const locSel = dlg.querySelector('#abd-set-locale');
    locSel.value = 'es';
    locSel.dispatchEvent(new Event('change'));
    expect(onCommit).toHaveBeenCalledWith(expect.objectContaining({ locale: 'es' }));
    modal.destroy();
  });

  it('P4-15: SavePresetModal, WavetableBrowserModal y diagnosticMetrics', () => {
    const saved = [];
    const saveModal = createSavePresetModal({
      type: 'part',
      partIndex: 2,
      initialName: 'Acid <Lead>',
      onSave: (p) => saved.push(p),
    });
    saveModal.open();
    const saveDlg = saveModal.getDialogShell().dialog;
    const form = saveDlg.querySelector('#abd-save-preset-form');
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(saved[0]).toMatchObject({ type: 'part', partIndex: 2, name: 'Acid <Lead>' });

    const wtCatalog = [
      { slot: 0, name: 'SynWave 1', cat: 1 },
      { slot: 1, name: 'Bell Glass', cat: 2 },
      { slot: 2, name: 'Organ Pipe', cat: 3 },
    ];
    expect(filterWavetableCatalog(wtCatalog, { query: 'bell', categoryId: 2 })).toHaveLength(1);

    const selected = [];
    const wtModal = createWavetableBrowserModal({
      catalog: wtCatalog,
      categories: [{ id: 0, name: 'All' }, { id: 2, name: 'Bell' }],
      onSelect: (e) => selected.push(e),
    });
    wtModal.open();
    const wtDlg = wtModal.getDialogShell().dialog;
    wtDlg.querySelector('[data-wt-cat="2"]').click();
    const items = wtDlg.querySelectorAll('[data-wt-slot]');
    expect(items).toHaveLength(1);
    items[0].click();
    expect(selected[0]).toMatchObject({ slot: 1, name: 'Bell Glass' });
    wtModal.destroy();

    const tone = new Float32Array(256).map((_, i) => Math.sin((2 * Math.PI * i) / 32));
    const metrics = analyzeAudioBufferMetrics(tone, tone);
    expect(metrics.protocolVersion).toBe(DIAGNOSTICS_PROTOCOL_VERSION);
    expect(metrics.isSilent).toBe(false);
    expect(metrics.peakDb).toBeGreaterThan(-0.2);
    expect(JSON.parse(formatDiagnosticReport(metrics)).isSilent).toBe(false);

    const badBuf = analyzeAudioBufferMetrics([0, Number.NaN], [0, 0]);
    expect(badBuf.nonFiniteCount).toBe(1);
    expect(badBuf.isSilent).toBe(true);
  });

  it('P4-16: ShortcutRegistry, WavCodec (16/32-bit), LiveRecorder y MidiExporter (SMF Type 1)', () => {
    const actions = [];
    const reg = createShortcutRegistry({ onAction: (act) => actions.push(act) });
    expect(reg.handleKeyDown({ key: 'z', ctrlKey: true, target: { tagName: 'DIV' } })).toBe('undo');
    expect(reg.handleKeyDown({ key: 'z', ctrlKey: true, shiftKey: true, target: { tagName: 'DIV' } })).toBe('redo');
    expect(reg.handleKeyDown({ key: 'z', ctrlKey: true, target: { tagName: 'INPUT' } })).toBeNull();
    expect(actions).toEqual(['undo', 'redo']);

    const chL = new Float32Array([0, 0.5, -0.5, 0.25]);
    const chR = new Float32Array([0, -0.25, 0.75, -0.5]);
    const wav16 = encodeWav({ channels: [chL, chR], sampleRate: 44100, bitDepth: 16 });
    const dec16 = decodeWavHeaderAndSamples(wav16);
    expect(dec16.sampleRate).toBe(44100);
    expect(dec16.bitDepth).toBe(16);
    expect(dec16.frameCount).toBe(4);
    expect(dec16.channels[0][1]).toBeCloseTo(0.5, 3);

    const wav32 = encodeWav({ channels: [chL, chR], sampleRate: 48000, bitDepth: 32 });
    const dec32 = decodeWavHeaderAndSamples(wav32);
    expect(dec32.bitDepth).toBe(32);
    expect(dec32.channels[1][2]).toBeCloseTo(0.75, 5);

    const rec = createLiveRecorder({ sampleRate: 1000, bitDepth: 16, maxSeconds: 0.01 }); // max 10 frames
    expect(rec.push([new Float32Array(6), new Float32Array(6)])).toBe(6);
    expect(rec.push([new Float32Array(10), new Float32Array(10)])).toBe(4);
    expect(rec.isFull).toBe(true);
    const out = rec.stop();
    expect(out.frames).toBe(10);
    expect(decodeWavHeaderAndSamples(out.wavBuffer).frameCount).toBe(10);

    const smf = encodeMidiFileType1({
      ppq: 96,
      bpm: 128,
      tracks: [{ name: 'Bass', channel1to16: 1, notes: [{ midiNote: 36, startTick: 0, durationTicks: 48, velocity: 110 }] }],
    });
    expect(String.fromCharCode(smf[0], smf[1], smf[2], smf[3])).toBe('MThd');
    expect((smf[8] << 8) | smf[9]).toBe(1); // Format 1
    expect((smf[10] << 8) | smf[11]).toBe(2); // Tempo track + Bass track
  });
});
