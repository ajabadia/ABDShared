// @vitest-environment jsdom
/**
 * ABDShared — tests/mc303EnginePanel.test.js
 * Verifies Mc303EnginePanel, 2-phase Tone/Drum blocks, Drum Map Matrix, Kit Overview,
 * Compare A/B, 28 Voice LEDs, < 200 line invariant & 0 #hex literals.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  Mc303EnginePanel, createMc303EnginePanel, resolveUnifiedEngineControls,
  getEngineDrawerCapabilities, listRegisteredEnginePanels,
} from '../Components/SynthEngines/index.js';
import { DEFAULT_ENGINE_METADATA } from '../Components/SynthEngines/engineMetadata.js';

function createMockBridge(initial = {}) {
  const state = {
    'mode.drum': 0, 'tvf.cutoff': 12000, 'tvf.resonance': 0.12,
    'tva.attack': 2, 'tva.decay': 180, 'tva.sustain': 0.75, 'tva.release': 180,
    'tone.level': 0.787, 'tone.pan': 0, ...initial,
  };
  return {
    state,
    getDescriptor: () => ({ typeId: 'mc303_synth', name: 'ABDRMC-303', supportsDrumMode: true }),
    getPresetName: () => state['mode.drum'] >= 0.5 ? 'TR-909 Fallback' : 'Init Acid Saw',
    getState: () => ({ ...state }),
    getParam: (k) => state[k],
    setParam: vi.fn((k, v) => { state[k] = v; }),
    beginGesture: vi.fn(),
    endGesture: vi.fn(),
    auditionNote: vi.fn(),
    getFactoryPresets: () => [],
  };
}

describe('Mc303EnginePanel (T3 UnitKit v2 & Drum Maps)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('enforces <200 lines and 0 #hex/rgb literals across all Mc303 WebUI files & catalogs', () => {
    const mcDir = join(process.cwd(), 'Components', 'SynthEngines', 'Mc303');
    for (const file of readdirSync(mcDir)) {
      const content = readFileSync(join(mcDir, file), 'utf8');
      const lines = content.split(/\r?\n/).length;
      expect(lines, `${file} exceeded 200 lines (${lines})`).toBeLessThan(200);
      expect(content, `${file} contains #hex`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(content, `${file} contains rgb()`).not.toMatch(/\brgba?\s*\(/i);
    }
    for (const rel of [
      join('Components', 'SynthEngines', 'engineMetadata.js'),
      join('Components', 'SynthEngines', 'Common', 'unifiedEngineControlSpecs.js'),
      join('Components', 'SynthEngines', 'index.js'),
    ]) {
      const lines = readFileSync(join(process.cwd(), rel), 'utf8').split(/\r?\n/).length;
      expect(lines, `${rel} exceeded 200 lines (${lines})`).toBeLessThan(200);
    }
  });

  it('registers mc303_synth in engineMetadata, panel registry & unified bindings', () => {
    expect(DEFAULT_ENGINE_METADATA.mc303_synth?.defaultImage).toBe('/assets/models/roland-mc303.webp');
    expect(listRegisteredEnginePanels()).toContain('mc303_synth');
    const unified = resolveUnifiedEngineControls('mc303_synth');
    expect(unified.find((c) => c.id === 'cutoffHz')?.key).toBe('tvf.cutoff');
    expect(unified.find((c) => c.id === 'drive')?.disabled).toBe(true);
    expect(getEngineDrawerCapabilities('mc303_synth').sends).toBe(true);
  });

  it('mounts 28 voice LEDs, LCD strip, Tone blocks & preserves universal acronyms (G-02)', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const bridge = createMockBridge();
    const panel = createMc303EnginePanel(host, bridge, { locale: 'es' });

    expect(host.querySelectorAll('[data-el^="voice-led-"]')).toHaveLength(28);
    expect(host.querySelector('[data-el="engine-lcd"]')).not.toBeNull();
    expect(host.querySelector('[data-block="partials"]')).not.toBeNull();
    expect(host.querySelector('[data-block="tvf"]')).not.toBeNull();
    expect(host.querySelector('[data-param-id="tvf.cutoff"] .abd-kit-label')?.textContent).toBe('CUTOFF');
    expect(host.querySelector('[data-param-id="tvf.resonance"] .abd-kit-label')?.textContent).toBe('RESO');

    panel.destroy();
  });

  it('switches to Drum Kit on mode.drum=1, updates playable notes, edits/resets pads & syncs Overview', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const onPlayable = vi.fn();
    const bridge = createMockBridge({ 'mode.drum': 1, 'drum.36.pitch': -5 });
    const panel = new Mc303EnginePanel(host, bridge, { onPlayableNotesChange: onPlayable });

    expect(onPlayable).toHaveBeenCalledWith(expect.arrayContaining([36, 38, 42, 46]));
    const pad36 = host.querySelector('[data-drum-note="36"]');
    expect(pad36?.dataset.edited).toBe('true');

    // Click pad 38 triggers auditionNote
    host.querySelector('[data-drum-note="38"]')?.click();
    expect(bridge.auditionNote).toHaveBeenCalledWith(38, 0.9, 180);

    // Overview lists pad 36 and toggles Solo editados
    host.querySelector('[data-act="toggle-edited-only"]')?.click();
    expect(host.querySelectorAll('[data-overview-note]')).toHaveLength(1);
    expect(host.querySelector('[data-overview-note="36"]')).not.toBeNull();

    // Reset pad 36 restores default
    host.querySelector('[data-reset-note="36"]')?.click();
    expect(bridge.state['drum.36.pitch']).toBe(0);
    panel.destroy();
  });

  it('toggles Compare A/B between loaded snapshot and edited state', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const bridge = createMockBridge({ 'tvf.cutoff': 12000 });
    const panel = createMc303EnginePanel(host, bridge);

    bridge.state['tvf.cutoff'] = 2400;
    const cmpBtn = host.querySelector('[data-el="compare-btn"]');
    cmpBtn?.click();
    expect(cmpBtn?.getAttribute('aria-pressed')).toBe('true');
    expect(bridge.state['tvf.cutoff']).toBe(12000);

    cmpBtn?.click();
    expect(cmpBtn?.getAttribute('aria-pressed')).toBe('false');
    expect(bridge.state['tvf.cutoff']).toBe(2400);
    panel.destroy();
  });
});
