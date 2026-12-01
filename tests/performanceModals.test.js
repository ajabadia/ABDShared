// @vitest-environment jsdom
/**
 * ABDShared — tests/performanceModals.test.js
 * Verifies expanded GrooveArpeggiatorModal (32 steps + 64 patterns), ControlSequencerModal
 * (32 bipolar steps DOM/Canvas), and ChordModal (Chord Memory + Poly Chord).
 * Strictly < 165 lines.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import './setup.js';
import {
  ARP_PATTERNS,
  ChordModal,
  ControlSequencerModal,
  GrooveArpeggiatorModal,
  SEQ_FACTORY_PRESETS,
} from '../Components/index.js';

describe('Shared Performance Modals (T5.4 — ABDEep 100% coverage)', () => {
  const created = [];
  const track = (m) => { created.push(m); return m; };

  afterEach(() => {
    while (created.length) created.pop().destroy();
    document.body.replaceChildren();
  });

  it('GrooveArpeggiatorModal supports 32-step toggle, 64 patterns, keySync, velGate, activeStep & reset', () => {
    const onParamChange = vi.fn();
    const onStepChange = vi.fn();
    const arp = track(new GrooveArpeggiatorModal({ partIndex: 0, onParamChange, onStepChange }));

    expect(ARP_PATTERNS).toHaveLength(65);
    const steps = arp.el.querySelectorAll('[data-act="arp-step"]');
    expect(steps).toHaveLength(32);

    steps[4].click();
    expect(arp.state.steps[4]).toBe(0);
    expect(onStepChange).toHaveBeenCalledWith(0, 4, 0);

    arp.el.querySelector('[data-act="keySync"]').click();
    expect(arp.state.keySync).toBe(true);
    expect(onParamChange).toHaveBeenCalledWith(0, 'keySync', true);

    const patSel = arp.el.querySelector('[data-act="pattern"]');
    patSel.value = '40';
    patSel.dispatchEvent(new Event('change', { bubbles: true }));
    expect(arp.state.pattern).toBe(40);

    const vgSel = arp.el.querySelector('[data-act="velGate"]');
    vgSel.value = '2';
    vgSel.dispatchEvent(new Event('change', { bubbles: true }));
    expect(arp.state.velGate).toBe(2);

    arp.setActiveStep(7);
    expect(arp.el.querySelector('[data-act="arp-step"][data-step="7"]').classList.contains('is-playing')).toBe(true);

    arp.el.querySelector('[data-act="arp-reset"]').click();
    expect(arp.state.steps[4]).toBe(1);
    expect(arp.state.pattern).toBe(0);

    document.documentElement.setAttribute('data-theme', 'deepmind-light');
    arp.open(0);
    expect(arp.el.hasAttribute('data-theme')).toBe(false);
    expect(arp.el.querySelector('[data-act="print-seq"]')).toBeNull();
    expect(arp.el.querySelector('[data-act="load-preset"]')).toBeNull();

    arp.setModeOptions({
      showStepGrid: false,
      latchModes: [{ id: 0, code: 'OFF', label: 'Off' }, { id: 1, code: 'HOLD', label: 'Hold' }],
    });
    expect(arp.el.querySelectorAll('[data-act="arp-step"]')).toHaveLength(0);
    expect(arp.el.querySelector('[data-act="keySync"]')).not.toBeNull();
    expect(arp.el.querySelectorAll('[data-act="latch"]')).toHaveLength(2);
    document.documentElement.removeAttribute('data-theme');
  });

  it('ControlSequencerModal supports 32 bipolar steps, Length mute, DOM/Canvas toggle, presets & reset', () => {
    const onStepChange = vi.fn();
    const seq = track(new ControlSequencerModal({ locale: 'en', onStepChange }));

    const stepInputs = seq.el.querySelectorAll('[data-act="seq-step"]');
    expect(stepInputs).toHaveLength(32);

    stepInputs[2].value = '-96';
    stepInputs[2].dispatchEvent(new Event('input', { bubbles: true }));
    expect(seq.state.steps[2]).toBe(-96);
    expect(onStepChange).toHaveBeenCalledWith(2, -96, -0.75);

    stepInputs[2].dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(seq.state.steps[2]).toBe(0);

    const lenSel = seq.el.querySelector('[data-act="length"]');
    lenSel.value = '8';
    lenSel.dispatchEvent(new Event('change', { bubbles: true }));
    expect(seq.el.querySelector('[data-step-col="10"]').classList.contains('is-muted')).toBe(true);

    const presetSel = seq.el.querySelector('[data-act="preset-select"]');
    presetSel.value = '1';
    presetSel.dispatchEvent(new Event('change', { bubbles: true }));
    seq.el.querySelector('[data-act="load-preset"]').click();
    expect(seq.state.steps[4]).toBe(SEQ_FACTORY_PRESETS[1].steps[4]);

    seq.setActiveStep(3);
    expect(seq.el.querySelector('[data-step-col="3"]').classList.contains('is-playing')).toBe(true);

    seq.el.querySelector('[data-view="canvas"]').click();
    expect(seq.state.viewMode).toBe('canvas');
    expect(seq.el.querySelector('[data-el="dom-grid"]').hidden).toBe(true);
    expect(seq.el.querySelector('[data-el="canvas-wrap"]').hidden).toBe(false);

    seq.el.querySelector('[data-act="seq-reset"]').click();
    expect(seq.state.steps[4]).toBe(0);
  });

  it('ChordModal manages Chord Memory + Poly Chord (embedded and dialog)', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const onParamChange = vi.fn();
    const onPolyChange = vi.fn();
    const onSendToHw = vi.fn();
    const chord = track(new ChordModal({ container: host, onParamChange, onPolyChange, onSendToHw }));

    chord.el.querySelector('[data-act="toggle-chord"]').click();
    expect(chord.state.chordEnabled).toBe(true);
    chord.el.querySelector('[data-chord-root="4"]').click();
    chord.el.querySelector('[data-chord-type="3"]').click();
    expect(onParamChange).toHaveBeenCalledWith('chordRoot', 4);
    expect(onParamChange).toHaveBeenCalledWith('chordType', 3);

    chord.el.querySelector('[data-act="hw-send"]').click();
    expect(onSendToHw).toHaveBeenCalled();

    chord.el.querySelector('[data-chord-tab="poly"]').click();
    expect(chord.state.mode).toBe('poly');
    chord.el.querySelector('[data-poly-key="2"]').click();
    chord.el.querySelector('[data-poly-root="7"]').click();
    chord.el.querySelector('[data-poly-type="5"]').click();
    expect(onPolyChange).toHaveBeenLastCalledWith(2, { root: 7, type: 5 });
    expect(chord.el.querySelector('.abd-chord-poly-summary').textContent).toContain('D: G Dom7');
  });

  it('supports MS2000 layouts (GrooveArp 8-step & ControlSeq 16-step multi-track with -63..63 stepRange)', () => {
    const onTrackChange = vi.fn();
    const onStepChange = vi.fn();
    const arp8 = track(new GrooveArpeggiatorModal({ stepCount: 8 }));
    expect(arp8.el.querySelectorAll('[data-act="arp-step"]')).toHaveLength(8);

    const seq16 = track(new ControlSequencerModal({
      maxSteps: 16,
      tracks: ['SEQ 1', 'SEQ 2', 'SEQ 3'],
      stepRange: { min: -63, max: 63, step: 1 },
      onTrackChange,
      onStepChange,
    }));
    expect(seq16.el.querySelectorAll('[data-act="seq-step"]')).toHaveLength(16);
    expect(seq16.el.querySelectorAll('[data-act="seq-track"]')).toHaveLength(3);

    seq16.el.querySelectorAll('[data-act="seq-track"]')[1].click();
    expect(onTrackChange).toHaveBeenCalledWith(1);

    const s0 = seq16.el.querySelector('[data-act="seq-step"][data-step="0"]');
    s0.value = '63';
    s0.dispatchEvent(new Event('input', { bubbles: true }));
    expect(onStepChange).toHaveBeenCalledWith(0, 63, 1);
  });
});
