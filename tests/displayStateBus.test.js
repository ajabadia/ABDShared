// @vitest-environment jsdom
/**
 * ABDShared — tests/displayStateBus.test.js
 * Verifies DisplayStateBus (all 7 states, sticky priority, auto-revert),
 * XSS-safe `bindDisplayBusToLcd` (`compact` & `oled`), `mountKitVoiceLeds`, and `mountKitTrafficCounters`.
 * Strictly < 130 lines.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './setup.js';
import {
  bindDisplayBusToLcd,
  createDisplayStateBus,
  midiNoteToName,
  mountKitTrafficCounters,
  mountKitVoiceLeds,
} from '../Components/UnitKit/index.js';

describe('DisplayStateBus & Shared Metrology', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

  it('cycles through all 7 LCD states, respects sticky priority & auto-reverts to idle', () => {
    const bus = createDisplayStateBus({ timeoutMs: 1500, idleTitle: 'A01: INIT' });
    expect(bus.getState()).toMatchObject({ kind: 'idle', title: 'A01: INIT' });
    expect(midiNoteToName(60)).toBe('C4');

    bus.showParam('VCF', 'Cutoff', '1200 Hz');
    expect(bus.getState()).toMatchObject({ kind: 'param', section: 'VCF', label: 'Cutoff', valueText: '1200 Hz' });

    vi.advanceTimersByTime(1500);
    expect(bus.getState().kind).toBe('idle');

    bus.showNote(69, 0.8);
    expect(bus.getState()).toMatchObject({ kind: 'note', noteName: 'A4', midiNote: 69, velocityPct: 80 });

    bus.showClipboard('COPIED', 'Deep Bass');
    expect(bus.getState()).toMatchObject({ kind: 'clipboard', action: 'COPIED', detail: 'Deep Bass' });

    bus.showChord('CHORD MEM', ['C4', 'E4', 'G4'], { learning: true });
    expect(bus.getState()).toMatchObject({ kind: 'chord', learning: true });
    bus.clearSticky('chord');

    bus.setMidiLearn(true, 'VCF Cutoff', 'MOVE KNOB');
    bus.showParam('VCA', 'Level', '-3 dB');
    expect(bus.getState().kind).toBe('midi_learn');
    bus.setMidiLearn(false);
    expect(bus.getState().kind).toBe('param');

    bus.showSysEx('DUMP RX', '242 B', { progress: 1, sticky: true });
    expect(bus.getState()).toMatchObject({ kind: 'sysex', phase: 'DUMP RX' });
    bus.clearSticky('sysex');
    bus.destroy();
  });

  it('renders XSS-safe compact & oled LCD views and updates voice LEDs + traffic counters', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const compactEl = document.createElement('div');
    const oledEl = document.createElement('div');
    host.append(compactEl, oledEl);

    const bus = createDisplayStateBus({ idleTitle: '<script>x</script>' });
    const u1 = bindDisplayBusToLcd(bus, compactEl, { variant: 'compact' });
    const u2 = bindDisplayBusToLcd(bus, oledEl, { variant: 'oled' });

    expect(oledEl.querySelector('script')).toBeNull();
    expect(oledEl.textContent).toContain('<script>x</script>');

    bus.showNote(60, 0.9);
    expect(compactEl.dataset.displayKind).toBe('note');
    expect(compactEl.textContent).toBe('C4 (90%)');
    expect(oledEl.querySelector('strong')?.textContent).toContain('C4 (MIDI 60)');

    const leds = mountKitVoiceLeds(host, { count: 12 });
    leds.setStates([true, false, true]);
    expect(leds.leds[0].classList.contains('is-active')).toBe(true);
    expect(leds.leds[1].classList.contains('is-active')).toBe(false);
    expect(leds.leds[2].classList.contains('is-active')).toBe(true);

    const traffic = mountKitTrafficCounters(host);
    traffic.update({ txBytes: 128, rxBytes: 256, nrpnCount: 9 });
    expect(host.querySelector('[data-counter="tx"]')?.textContent).toBe('128');
    expect(host.querySelector('[data-counter="rx"]')?.textContent).toBe('256');
    expect(host.querySelector('[data-counter="nrpn"]')?.textContent).toBe('9');
    traffic.reset();
    expect(host.querySelector('[data-counter="nrpn"]')?.textContent).toBe('0');

    u1(); u2(); bus.destroy();
  });
});
