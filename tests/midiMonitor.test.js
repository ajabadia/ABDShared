// @vitest-environment jsdom
/**
 * ABDShared -- tests/midiMonitor.test.js
 * Unit tests for midiMonitorDecoder, MidiMonitorModal, bridge wrapping, and suite compliance (<200L, 0 hex/rgb).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MidiMonitorModal,
  createMidiMonitorModal,
  decodeMidiMessage,
  formatMidiMonitorText,
} from '../Components/MidiMonitor/index.js';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('MidiMonitor', () => {
  let mon = null;

  beforeEach(() => { document.body.innerHTML = ''; });
  afterEach(() => { mon?.destroy?.(); mon = null; });

  it('decodes Note On/Off, CC, Pitch Bend, Aftertouch, SysEx and Realtime accurately', () => {
    const nOn = decodeMidiMessage([0x90, 60, 108], { dir: 'in' });
    expect(nOn.type).toBe('NOTE ON');
    expect(nOn.ch).toBe(1);
    expect(nOn.summary).toContain('C4 (60) vel 108');

    const nOff = decodeMidiMessage([0x90, 60, 0], { dir: 'in' });
    expect(nOff.type).toBe('NOTE OFF');

    const cc = decodeMidiMessage([0xb2, 1, 127], { dir: 'int' });
    expect(cc.ch).toBe(3);
    expect(cc.summary).toContain('CC 1 Mod Wheel = 127');

    const pb = decodeMidiMessage([0xe0, 0x7f, 0x7f], { dir: 'in' });
    expect(pb.type).toBe('PITCH BEND');
    expect(pb.summary).toContain('+8191');

    const at = decodeMidiMessage([0xd0, 127], { dir: 'in' });
    expect(at.type).toBe('AFTERTOUCH');
    expect(at.summary).toContain('100%');

    const syx = decodeMidiMessage([0xf0, 0x41, 0x10, 0x14, 0x12, 0xf7], { dir: 'out' });
    expect(syx.type).toBe('SYSEX');
    expect(syx.summary).toContain('Roland (6 B)');

    const clk = decodeMidiMessage([0xf8], { dir: 'in' });
    expect(clk.category).toBe('clock');
    expect(clk.summary).toBe('Clock');
  });

  it('renders rows, respects ring buffer, filters, pause, clear and bridge wrapping', () => {
    mon = createMidiMonitorModal({ maxEntries: 5, autoWebMidi: false, locale: 'es' });
    const fakeBridge = {
      noteOn: () => {}, noteOff: () => {}, setPitchBend: () => {}, setModWheel: () => {},
    };
    const unwrap = mon.wrapBridge(fakeBridge, { dir: 'int', source: 'TEST' });
    mon.open();
    expect(mon.isOpen()).toBe(true);

    fakeBridge.noteOn(60, 0.85);
    fakeBridge.setModWheel(1.0);
    fakeBridge.setPitchBend(1.0);
    fakeBridge.noteOff(60);
    mon.logRaw([0xf0, 0x41, 0x10, 0xf7], { dir: 'out' });
    mon.logRaw([0xb0, 74, 64], { dir: 'in' });
    expect(mon.entries.length).toBe(5); // ring buffer cap

    const text = formatMidiMonitorText(mon.entries, mon.originMs);
    expect(text).toContain('SYSEX');
    expect(text).toContain('CC 74 Cutoff = 64');

    // Filter to OUT only
    mon.shell.dialog.querySelector('[data-mmon-dir="out"]').click();
    expect(mon.shell.dialog.querySelectorAll('.abd-mmon-row').length).toBe(1);

    // Pause blocks new entries from entering list
    mon.shell.dialog.querySelector('[data-mmon-act="pause"]').click();
    mon.logRaw([0x90, 64, 100], { dir: 'in' });
    expect(mon.entries.length).toBe(5);

    // Clear resets entries
    mon.shell.dialog.querySelector('[data-mmon-act="clear"]').click();
    expect(mon.entries.length).toBe(0);

    unwrap();
    expect(mon instanceof MidiMonitorModal).toBe(true);
  });

  it('complies with suite budgets (< 200 lines per file and 0 hardcoded #hex/rgb in CSS)', () => {
    const files = [
      'Components/MidiMonitor/midiMonitorDecoder.js',
      'Components/MidiMonitor/midiMonitorView.js',
      'Components/MidiMonitor/MidiMonitorModal.js',
      'Components/MidiMonitor/index.js',
      'Assets/styles/components/midi-monitor.css',
    ];
    for (const rel of files) {
      const text = readFileSync(join(rootDir, rel), 'utf8');
      const lines = text.split(/\r?\n/).length;
      expect(lines, `${rel} exceeds 200 lines (${lines})`).toBeLessThan(200);
      if (rel.endsWith('.css')) {
        const literals = text.match(/(#[0-9a-fA-F]{3,8}\b|\brgba?\(\s*\d|\bhsla?\(\s*\d)/g) || [];
        expect(literals, `${rel} contains hardcoded colors`).toEqual([]);
      }
    }
  });
});
