// @vitest-environment jsdom
/**
 * ABDShared — tests/abyssMindEnginePanel.test.js
 * Verifies unified responsive AbyssMind UI (7 synthesis modules, 8 Mod Matrix buses, telemetry strip, standalone mode).
 * Strictly < 200 lines.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './setup.js';
import {
  createAbyssMindEnginePanel,
  createAbyssMindSynthSurface,
  mountEnginePanel,
} from '../Components/SynthEngines/index.js';

function createMockAbyssMindBridge() {
  const state = {
    pulseWidth: 0.5, osc1Saw: 1, osc1Pulse: 1, osc2Level: 0.45, osc2Pitch: 0, subLevel: 0, noiseLevel: 0,
    vcfModel: 0, cutoffHz: 4200, resonance: 0.35, filterEnvOct: 1.5, drive: 0.1,
    hpfCutoff: 40, level: -6, pan: 0, attack: 0.01, decay: 0.3, sustain: 0.7, release: 0.35,
    lfoRate: 2, lfoDepth: 0.1, lfo1Bipolar: 1, lfo2Bipolar: 1, chorusSend: 0.3, portaTime: 0, voiceDrift: 0.08, paramDrift: 0.05,
  };
  return {
    getDescriptor: () => ({ typeId: 'abyssmind_synth', displayName: 'AbyssMind', supportsDrumMode: false, supportsBankArchives: false }),
    getState: () => ({ ...state }),
    getParam: (k) => (k in state ? state[k] : 0),
    setParam: vi.fn((k, v) => { state[k] = v; }),
    setModMatrixSlot: vi.fn(),
    getPresetName: () => 'AbyssMind Init',
    listFactoryPresets: () => ['AbyssMind Init', 'Deep Pad'],
  };
}

describe('AbyssMindEnginePanel (Unified Responsive UnitKit SSOT)', () => {
  let host;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
  });

  afterEach(() => {
    host.remove();
  });

  it('mounts 11 synthesis blocks in 3 rows (4+4+3), 8 Mod Matrix buses, telemetry strip and 0 embedded keyboards', () => {
    const bridge = createMockAbyssMindBridge();
    const panel = mountEnginePanel(host, bridge, { locale: 'es' });

    expect(host.querySelector('[data-row="top"]')?.querySelectorAll('.abyssmind-module-card')).toHaveLength(4);
    expect(host.querySelector('[data-row="mid"]')?.querySelectorAll('.abyssmind-module-card')).toHaveLength(4);
    expect(host.querySelector('[data-row="bottom"]')?.querySelectorAll('.abyssmind-module-card')).toHaveLength(3);
    expect(host.querySelectorAll('.abyssmind-module-card')).toHaveLength(11);
    expect(host.querySelectorAll('.abyssmind-mod-row')).toHaveLength(8);
    expect(host.querySelector('[data-el="abyssmind-lcd"]')?.textContent).toBe('AbyssMind Init');
    expect(host.querySelectorAll('.abyssmind-voice-led')).toHaveLength(12);
    expect(host.querySelector('keyboard-section')).toBeNull();

    panel.setVoiceStates([true, false, true]);
    expect(host.querySelector('[data-el="voice-led-0"]')?.classList.contains('is-active')).toBe(true);
    expect(host.querySelector('[data-el="voice-led-1"]')?.classList.contains('is-active')).toBe(false);
    expect(host.querySelector('[data-el="voice-led-2"]')?.classList.contains('is-active')).toBe(true);
    panel.destroy();
  });

  it('updates LCD on control touch, sends Mod Matrix bus edits cleanly, and randomizes via RND PTCH', () => {
    const bridge = createMockAbyssMindBridge();
    const panel = createAbyssMindEnginePanel(host, bridge, { locale: 'en' });

    const bus0Src = host.querySelector('.abyssmind-mod-row[data-bus="0"] [data-field="source"]');
    bus0Src.value = '7';
    bus0Src.dispatchEvent(new Event('change', { bubbles: true }));
    expect(bridge.setModMatrixSlot).toHaveBeenCalledWith(0, expect.objectContaining({ source: 7 }));

    host.querySelector('[data-el="rnd-patch-btn"]')?.click();
    expect(bridge.setParam).toHaveBeenCalledWith('cutoffHz', expect.any(Number));
    expect(host.querySelector('[data-el="abyssmind-lcd"]')?.textContent).toContain('RND:');

    panel.synthView?.options?.onParamTouch?.('Cutoff', '1200 Hz');
    expect(host.querySelector('[data-el="abyssmind-lcd"]')?.textContent).toBe('Cutoff: 1200 Hz');
    panel.destroy();
  });

  it('mounts clean hostless synth surface without header or telemetry strip for ABDEep standalone reuse', () => {
    const bridge = createMockAbyssMindBridge();
    const surface = createAbyssMindSynthSurface(host, bridge, { locale: 'en' });
    expect(host.querySelector('[data-shell="header"]')).toBeNull();
    expect(host.querySelector('.abyssmind-telemetry-bar')).toBeNull();
    expect(surface.synthView.el.querySelectorAll('.abyssmind-module-card')).toHaveLength(11);
    surface.destroy();
  });

  it('expands blocks inline via SVG chevron and toggles reactive `when` controls on vcfModel change', () => {
    const bridge = createMockAbyssMindBridge();
    const panel = createAbyssMindEnginePanel(host, bridge, { locale: 'es' });

    const hpfExpandBtn = host.querySelector('[data-block="hpf"] [data-block-expand="hpf"]');
    const hpfExpanded = host.querySelector('[data-block="hpf"] .abd-kit-block-expanded');
    expect(hpfExpandBtn).not.toBeNull();
    expect(hpfExpandBtn.querySelector('svg')).not.toBeNull();
    expect(hpfExpanded.hidden).toBe(true);

    hpfExpandBtn.click();
    expect(hpfExpanded.hidden).toBe(false);
    const bassBoostCell = hpfExpanded.querySelector('[data-param-id="hpfBassBoost"] input[type="checkbox"], [data-param-id="hpfBassBoost"] button');
    bassBoostCell.click();
    expect(bridge.setParam).toHaveBeenCalledWith('hpfBassBoost', expect.any(Number));

    const vcfVoicing = host.querySelector('[data-block="vcf"] [data-param-id="vcfVoicingMode"]');
    const vcfMoog = host.querySelector('[data-block="vcf"] [data-param-id="vcfMoogSubMode"]');
    expect(vcfVoicing.hidden).toBe(false);
    expect(vcfMoog.hidden).toBe(true);

    panel.setParamVisual('vcfModel', 1);
    expect(vcfVoicing.hidden).toBe(true);
    expect(vcfMoog.hidden).toBe(false);
    panel.destroy();
  });
});
