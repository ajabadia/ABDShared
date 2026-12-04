// @vitest-environment jsdom
/**
 * ABDShared — tests/abyssMindEnginePanel.test.js
 * Verifies unified 7-module AbyssMind UnitKit v2 UI (3 top + 4 bottom, sub-instances,
 * 2-state tune-sliders button, 8 Mod Matrix buses, telemetry strip, standalone mode).
 * Strictly < 150 lines.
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
    hpfBassBoost: 0, hpfCutoff: 40, vcaMode: 0, level: -6, pan: 0,
    attack: 0.01, decay: 0.3, sustain: 0.7, release: 0.35,
    lfoRate: 2, lfo1Depth: 1, lfoDepth: 0.1, lfo1Bipolar: 1, lfo2Bipolar: 1, chorusSend: 0.3,
    portaTime: 0, voiceDrift: 0.08, paramDrift: 0.05,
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

describe('AbyssMindEnginePanel (Unified 7-Module UnitKit v2 SSOT)', () => {
  let host;

  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });
  afterEach(() => { host.remove(); });

  it('mounts 7 real synthesis modules in 2 rows (3 top + 4 bottom), 8 Mod Matrix buses, telemetry & 0 keyboards', () => {
    const panel = mountEnginePanel(host, createMockAbyssMindBridge(), { locale: 'es' });

    expect(host.querySelector('[data-row="top"]')?.querySelectorAll('.abyssmind-module-card')).toHaveLength(3);
    expect(host.querySelector('[data-row="bottom"]')?.querySelectorAll('.abyssmind-module-card')).toHaveLength(4);
    expect(host.querySelectorAll('.abyssmind-module-card')).toHaveLength(7);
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

  it('updates LCD on control touch, sends Mod Matrix bus edits, and randomizes via RND PTCH', () => {
    const bridge = createMockAbyssMindBridge();
    const panel = createAbyssMindEnginePanel(host, bridge, { locale: 'en' });

    const bus0Src = host.querySelector('.abyssmind-mod-row[data-bus="0"] [data-field="source"]');
    bus0Src.value = '7';
    bus0Src.dispatchEvent(new Event('change', { bubbles: true }));
    expect(bridge.setModMatrixSlot).toHaveBeenCalledWith(0, expect.objectContaining({ source: 7 }));

    panel.synthView?.options?.onParamTouch?.('Cutoff', '1200 Hz');
    expect(host.querySelector('[data-el="abyssmind-lcd"]')?.textContent).toBe('Cutoff: 1200 Hz');

    host.querySelector('[data-el="rnd-patch-btn"]')?.click();
    expect(bridge.setParam).toHaveBeenCalledWith('cutoffHz', expect.any(Number));
    expect(host.querySelector('[data-el="abyssmind-lcd"]')?.textContent).toContain('RND:');
    panel.destroy();
  });

  it('mounts clean hostless synth surface without header or telemetry strip for ABDEep reuse', () => {
    const surface = createAbyssMindSynthSurface(host, createMockAbyssMindBridge(), { locale: 'en' });
    expect(host.querySelector('[data-shell="header"]')).toBeNull();
    expect(host.querySelector('.abyssmind-telemetry-bar')).toBeNull();
    expect(surface.synthView.el.querySelectorAll('.abyssmind-module-card')).toHaveLength(7);
    surface.destroy();
  });

  it('switches internal instances (OSC 1/2, ENV VCA/VCF/MOD), toggles 2-state detail button & evaluates vcfModel `when`', () => {
    const panel = createAbyssMindEnginePanel(host, createMockAbyssMindBridge(), { locale: 'es' });

    const oscBlock = host.querySelector('[data-block="osc"]');
    expect(oscBlock.querySelector('[data-instance-pane="osc1"]').hidden).toBe(false);
    expect(oscBlock.querySelector('[data-instance-pane="osc2"]').hidden).toBe(true);
    oscBlock.querySelector('[data-instance-id="osc2"]').click();
    expect(oscBlock.querySelector('[data-instance-pane="osc1"]').hidden).toBe(true);
    expect(oscBlock.querySelector('[data-instance-pane="osc2"]').hidden).toBe(false);
    expect(oscBlock.querySelector('[data-param-id="noiseLevel"]')).not.toBeNull();

    const envBlock = host.querySelector('[data-block="env"]');
    envBlock.querySelector('[data-instance-id="env2"]').click();
    expect(envBlock.querySelector('[data-instance-pane="env2"]').hidden).toBe(false);

    const vcfBtn = host.querySelector('[data-block="vcf"] [data-block-expand="vcf"]');
    const vcfExpanded = host.querySelector('[data-block="vcf"] .abd-kit-block-expanded');
    expect(vcfBtn.dataset.iconState).toBe('closed');
    expect(vcfExpanded.hidden).toBe(true);

    vcfBtn.click();
    expect(vcfBtn.dataset.iconState).toBe('open');
    expect(vcfExpanded.hidden).toBe(false);

    const vcfVoicing = host.querySelector('[data-block="vcf"] [data-param-id="vcfVoicingMode"]');
    const vcfMoog = host.querySelector('[data-block="vcf"] [data-param-id="vcfMoogSubMode"]');
    expect(vcfVoicing.hidden).toBe(false);
    expect(vcfMoog.hidden).toBe(true);

    panel.setParamVisual('vcfModel', 1);
    expect(vcfVoicing.hidden).toBe(true);
    expect(vcfMoog.hidden).toBe(false);
    panel.destroy();
  });

  it('exposes Control Seq tab backed by UnitKit and routes seqEnabled/seqStep0 edits to bridge', () => {
    const bridge = createMockAbyssMindBridge();
    const panel = createAbyssMindEnginePanel(host, bridge, { locale: 'en' });

    const seqTab = host.querySelector('[data-tab-id="seq"]');
    expect(seqTab).not.toBeNull();
    seqTab.click();
    expect(host.querySelector('.abd-seq-dialog')).not.toBeNull();

    host.querySelector('[data-act="toggle-power"]')?.click();
    expect(bridge.setParam).toHaveBeenCalledWith('seqEnabled', 1);

    const step0 = host.querySelector('[data-act="seq-step"][data-step="0"]');
    step0.value = '64';
    step0.dispatchEvent(new Event('input', { bubbles: true }));
    expect(bridge.setParam).toHaveBeenCalledWith('seqStep0', 64);

    const fxTab = host.querySelector('[data-tab-id="fx"]');
    expect(fxTab).not.toBeNull();
    fxTab.click();
    expect(host.querySelectorAll('[data-fx-slot]')).toHaveLength(4);
    const rtSel = host.querySelector('[data-fx-global="fx.routing"]');
    rtSel.value = '6';
    rtSel.dispatchEvent(new Event('change', { bubbles: true }));
    expect(bridge.setParam).toHaveBeenCalledWith('fx.routing', 6);
    const slot0Sel = host.querySelector('[data-fx-type="0"]');
    slot0Sel.value = '1';
    slot0Sel.dispatchEvent(new Event('change', { bubbles: true }));
    expect(bridge.setParam).toHaveBeenCalledWith('fx.0.type', 1);
    expect(bridge.setParam).toHaveBeenCalledWith('fx.0.bypass', 0);
    panel.destroy();
  });
});
