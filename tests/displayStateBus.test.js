// @vitest-environment jsdom
/**
 * ABDShared — tests/displayStateBus.test.js
 * Verifies DisplayStateBus P0..P4 arbitration, anti-echo filter, P3 notice lock, host forwarding,
 * `mountUniversalLcd` (`strip`, `character`, `oled`, `seven-segment`) & metrology widgets.
 * Strictly < 170 lines.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './setup.js';
import {
  bindDisplayBusToLcd,
  createDisplayStateBus,
  midiNoteToName,
  mountKitTrafficCounters,
  mountKitVoiceLeds,
  mountUniversalLcd,
} from '../Components/UnitKit/index.js';

describe('Universal LCD Standard (`DisplayStateBus` & `mountUniversalLcd`)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

  it('cycles through P0..P4, respects anti-echo & P3 notice lock, and forwards only user events', () => {
    const forwarded = [];
    const bus = createDisplayStateBus({ timeoutMs: 1500, idleTitle: 'A01: INIT', onHostForward: (s) => forwarded.push(s.kind) });
    expect(bus.getState()).toMatchObject({ kind: 'idle', title: 'A01: INIT' });
    expect(midiNoteToName(60)).toBe('C4');

    // Anti-echo: engine_echo never updates display or forwards
    bus.showParam('VCF', 'Cutoff', '999 Hz', { origin: 'engine_echo' });
    expect(bus.getState().kind).toBe('idle');
    expect(forwarded).toEqual([]);

    // P1 user param
    bus.showParam('VCF', 'Cutoff', '1200 Hz');
    expect(bus.getState()).toMatchObject({ kind: 'param', section: 'VCF', label: 'Cutoff', valueText: '1200 Hz' });
    expect(forwarded).toEqual(['param']);
    vi.advanceTimersByTime(1500);
    expect(bus.getState().kind).toBe('idle');

    // P3 notice blocks P1 and P2 until expiration, then returns to idle
    bus.flashNotice('SAVED', 'BANK A');
    expect(bus.getState()).toMatchObject({ kind: 'clipboard', action: 'SAVED', detail: 'BANK A' });
    bus.showParam('VCA', 'Level', '-6 dB');
    bus.showNote(69, 0.8);
    expect(bus.getState().kind).toBe('clipboard');
    expect(forwarded).toEqual(['param', 'clipboard']);
    vi.advanceTimersByTime(1500);
    expect(bus.getState().kind).toBe('idle');

    // P4 sticky MIDI Learn overlays P1 without blocking user param updates behind it
    bus.setMidiLearn(true, 'VCF Cutoff', 'MOVE KNOB');
    bus.showParam('VCA', 'Level', '-3 dB');
    expect(bus.getState().kind).toBe('midi_learn');
    bus.setMidiLearn(false);
    expect(bus.getState().kind).toBe('param');
    bus.destroy();
  });

  it('mounts `mountUniversalLcd` in strip, character (with D-pad menu), oled & seven-segment variants', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const bus = createDisplayStateBus({ idleTitle: '<script>x</script>', idleSubtitle: 'BANK A', idleCode: 'A01', timeoutMs: null });

    const strip = mountUniversalLcd(host, { variant: 'strip', bus });
    const charMenu = mountUniversalLcd(host, {
      variant: 'character', bus, widthChars: 16,
      menu: [{ label: 'GLOBAL', sub: [{ label: 'MASTER', paramId: 'lvl' }] }],
    });
    const oled = mountUniversalLcd(host, { variant: 'oled', bus });
    const seg = mountUniversalLcd(host, { variant: 'seven-segment', bus, digits: 3, idleCode: 'P05' });

    expect(oled.el.querySelector('script')).toBeNull();
    expect(oled.el.textContent).toContain('<script>x</script>');
    expect(seg.el.textContent.replace(/\s+/g, '')).toBe('P05');

    bus.showParam('VCF', 'Resonance', '75%', { numericValue: 75 });
    expect(strip.el.querySelectorAll('.abd-kit-lcd-line')[1]?.textContent).toBe('75%');
    expect(charMenu.el.querySelectorAll('.abd-lcd__line')[1]?.textContent).toBe('75%');
    expect(oled.el.querySelector('strong')?.textContent).toBe('Resonance');
    expect(seg.el.textContent.replace(/\s+/g, '')).toBe('75');

    // Menu P4 from character panel D-pad propagates across OLED & 7-seg
    host.querySelector('.abd-lcd-panel__btn--menu')?.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    return Promise.resolve().then(() => {
      expect(bus.getState().kind).toBe('menu');
      expect(seg.el.textContent.replace(/\s+/g, '')).toBe('MNU');
      strip.destroy(); charMenu.destroy(); oled.destroy(); seg.destroy(); bus.destroy();
    });
  });

  it('renders voice LEDs, traffic counters and bindDisplayBusToLcd cleanly', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const bus = createDisplayStateBus({ idleTitle: 'READY' });
    const target = document.createElement('div');
    const unbind = bindDisplayBusToLcd(bus, target, { variant: 'compact' });

    bus.showNote(60, 0.9);
    expect(target.dataset.displayKind).toBe('note');
    expect(target.textContent).toBe('C4 (90%)');

    const leds = mountKitVoiceLeds(host, { count: 12 });
    leds.setStates([true, false, true]);
    expect(leds.leds[0].classList.contains('is-active')).toBe(true);
    expect(leds.leds[1].classList.contains('is-active')).toBe(false);
    expect(leds.leds[2].classList.contains('is-active')).toBe(true);

    const traffic = mountKitTrafficCounters(host);
    traffic.update({ txBytes: 128, rxBytes: 256, nrpnCount: 9 });
    expect(host.querySelector('[data-counter="tx"]')?.textContent).toBe('128');
    expect(host.querySelector('[data-counter="nrpn"]')?.textContent).toBe('9');
    traffic.reset();
    expect(host.querySelector('[data-counter="nrpn"]')?.textContent).toBe('0');

    bus.revertToIdle();
    bus.setIdle('Stab Saw', { compare: true });
    expect(target.textContent).toBe('[CMP] Stab Saw');
    bus.setIdle('Stab Saw', { compare: false });
    expect(target.textContent).toBe('Stab Saw');
    unbind(); bus.destroy();
  });
});
