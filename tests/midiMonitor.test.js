// @vitest-environment jsdom
/**
 * ABDShared -- tests/midiMonitor.test.js
 * Unit tests for midiMonitorDecoder, midiMonitorSemantics, MidiMonitorModal & budgets.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MidiMonitorModal,
  createMidiMonitorModal,
  createMidiSemanticResolver,
  createNrpnRpnTracker,
  decodeMidiMessage,
  formatMidiMonitorJson,
  formatMidiMonitorText,
} from '../Components/MidiMonitor/index.js';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(readFileSync(join(rootDir, rel), 'utf8'));

describe('MidiMonitor', () => {
  let mon = null;

  beforeEach(() => { document.body.innerHTML = ''; });
  afterEach(() => { mon?.destroy?.(); mon = null; });

  it('decodes Note On/Off, CC, Pitch Bend, Aftertouch, SysEx, System Common & Realtime', () => {
    const nOn = decodeMidiMessage([0x90, 60, 108], { dir: 'in' });
    expect(nOn.type).toBe('NOTE ON');
    expect(nOn.ch).toBe(1);
    expect(nOn.summary).toContain('C4 (60) vel 108');

    expect(decodeMidiMessage([0x90, 60, 0], { dir: 'in' }).type).toBe('NOTE OFF');

    const cc = decodeMidiMessage([0xb2, 1, 127], { dir: 'int' });
    expect(cc.ch).toBe(3);
    expect(cc.summary).toContain('CC 1 Mod Wheel = 127');

    const pb = decodeMidiMessage([0xe0, 0x7f, 0x7f], { dir: 'in' });
    expect(pb.type).toBe('PITCH BEND');
    expect(pb.summary).toContain('+8191');

    expect(decodeMidiMessage([0xd0, 127], { dir: 'in' }).summary).toContain('100%');
    expect(decodeMidiMessage([0xf0, 0x41, 0x10, 0x14, 0x12, 0xf7], { dir: 'out' }).summary).toContain('Roland (6 B)');
    expect(decodeMidiMessage([0xf8], { dir: 'in' }).summary).toBe('Clock');
    expect(decodeMidiMessage([0xf2, 0x00, 0x01], { dir: 'in' }).type).toBe('SPP');
    expect(decodeMidiMessage([0xf3, 0x04], { dir: 'in' }).summary).toBe('Song 5');
  });

  it('assembles 14-bit NRPN/RPN and resolves semantics aseptically from parameter_spec', () => {
    const mc303Spec = readJson('Contracts/roland_mc303_parameter_spec.json');
    const pro800Spec = readJson('Contracts/behringer_pro800_parameter_spec.json');
    const tracker = createNrpnRpnTracker();
    const mcResolver = createMidiSemanticResolver(mc303Spec);
    const proResolver = createMidiSemanticResolver(pro800Spec);

    const ccEv = decodeMidiMessage([0xb0, 74, 64], { dir: 'in' }, { nrpnTracker: tracker, resolver: mcResolver });
    expect(ccEv.semantic?.paramId).toBe('tvf.cutoff');
    expect(ccEv.summary).toContain('CUTOFF');
    expect(ccEv.summary).toContain('Hz');

    decodeMidiMessage([0xb0, 99, 1], { dir: 'in' }, { nrpnTracker: tracker, resolver: mcResolver });
    decodeMidiMessage([0xb0, 98, 8], { dir: 'in' }, { nrpnTracker: tracker, resolver: mcResolver });
    const nrpnEv = decodeMidiMessage([0xb0, 6, 64], { dir: 'in' }, { nrpnTracker: tracker, resolver: mcResolver });
    expect(nrpnEv.type).toBe('NRPN');
    expect(nrpnEv.semantic?.paramId).toBe('lfo.rate');
    expect(nrpnEv.summary).toContain('LFO Rate');

    const syxEv = decodeMidiMessage(
      [0xf0, 0x41, 0x10, 0x00, 0x03, 0x12, 64, 1, 52, 64, 0x00, 0xf7],
      { dir: 'in' },
      { resolver: mcResolver },
    );
    expect(syxEv.semantic?.paramId).toBe('fx.reverbTime');

    expect(decodeMidiMessage([0xb0, 15, 64], {}, { resolver: proResolver }).semantic?.paramId).toBe('filterCutoff');
    expect(decodeMidiMessage([0xb0, 57, 3], {}, { resolver: proResolver }).semantic?.formatted).toBe('Sin');

    decodeMidiMessage([0xb1, 101, 0], { dir: 'in' }, { nrpnTracker: tracker });
    decodeMidiMessage([0xb1, 100, 0], { dir: 'in' }, { nrpnTracker: tracker });
    const rpnEv = decodeMidiMessage([0xb1, 6, 12], { dir: 'in' }, { nrpnTracker: tracker });
    expect(rpnEv.type).toBe('RPN');
    expect(rpnEv.summary).toContain('Pitch Bend Range');

    decodeMidiMessage([0xb1, 101, 127], {}, { nrpnTracker: tracker });
    decodeMidiMessage([0xb1, 100, 127], {}, { nrpnTracker: tracker });
    expect(decodeMidiMessage([0xb1, 6, 5], {}, { nrpnTracker: tracker }).type).toBe('CC');
  });

  it('renders, filters, pauses, computes rate, ingests native events, exports JSON/TXT & switches locale', () => {
    mon = createMidiMonitorModal({ maxEntries: 6, autoWebMidi: false, locale: 'es' });
    const fakeBridge = { noteOn: () => {}, noteOff: () => {}, setPitchBend: () => {}, setModWheel: () => {} };
    const unwrap = mon.wrapBridge(fakeBridge, { dir: 'int', source: 'TEST' });
    mon.open();

    const now = Date.now();
    fakeBridge.noteOn(60, 0.85);
    fakeBridge.setModWheel(1.0);
    fakeBridge.setPitchBend(1.0);
    fakeBridge.noteOff(60);
    mon.logRaw([0xf0, 0x41, 0x10, 0xf7], { dir: 'out', tsMs: now });
    mon.ingestNativeEvents([{ direction: 0, bytes: [0xb0, 74, 64], tsMs: now, source: 'DAW' }]);
    expect(mon.entries.length).toBe(6);
    expect(mon.getEventRate(now)).toBeGreaterThanOrEqual(2);

    const text = formatMidiMonitorText(mon.entries, mon.originMs);
    expect(text).toContain('SYSEX');
    const json = JSON.parse(formatMidiMonitorJson(mon.entries, { originMs: mon.originMs }));
    expect(json.count).toBe(6);

    mon.shell.dialog.querySelector('[data-mmon-dir="out"]').click();
    expect(mon.shell.dialog.querySelectorAll('.abd-mmon-row').length).toBe(1);
    mon.shell.dialog.querySelector('[data-mmon-act="export-txt"]').click();
    mon.shell.dialog.querySelector('[data-mmon-act="export-json"]').click();

    mon.setLocale('en');
    expect(mon.shell.dialog.querySelector('[data-mmon-col="time"]').textContent).toBe('TIME');

    mon.shell.dialog.querySelector('[data-mmon-act="pause"]').click();
    mon.logRaw([0x90, 64, 100], { dir: 'in' });
    expect(mon.entries.length).toBe(6);

    mon.shell.dialog.querySelector('[data-mmon-act="clear"]').click();
    expect(mon.entries.length).toBe(0);
    unwrap();
    expect(mon instanceof MidiMonitorModal).toBe(true);
  });

  it('complies with suite budgets (< 200 JS/CSS, < 300 C++, 0 color literals)', () => {
    const webFiles = [
      'Components/MidiMonitor/midiMonitorDecoder.js',
      'Components/MidiMonitor/midiMonitorSemantics.js',
      'Components/MidiMonitor/midiMonitorTap.js',
      'Components/MidiMonitor/midiMonitorView.js',
      'Components/MidiMonitor/MidiMonitorModal.js',
      'Components/MidiMonitor/index.js',
      'Assets/styles/components/midi-monitor.css',
    ];
    for (const rel of webFiles) {
      const text = readFileSync(join(rootDir, rel), 'utf8');
      const lines = text.split(/\r?\n/).length;
      expect(lines, `${rel} exceeds 200 lines (${lines})`).toBeLessThan(200);
      if (rel.endsWith('.css')) {
        const literals = text.match(/(#[0-9a-fA-F]{3,8}\b|\brgba?\(\s*\d|\bhsla?\(\s*\d)/g) || [];
        expect(literals, `${rel} contains hardcoded colors`).toEqual([]);
      }
    }
    const cppLines = readFileSync(join(rootDir, 'Code/SynthCore/MidiMonitorRingBuffer.h'), 'utf8').split(/\r?\n/).length;
    expect(cppLines).toBeLessThan(300);
  });
});
