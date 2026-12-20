/**
 * ABDShared -- tests/fxFaceplates.test.js
 * Unit tests for FxFaceplateBridge, FxFaceplateRegistry, faceplates and FxFaceplateModal.
 * Strict line limit: < 200 lines.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { createMemoryFxBridge } from '../Contracts/fxFaceplateBridge.ts';
import {
  FxFaceplateModal,
  getFxDescriptor,
  mountFxFaceplate,
  Re201Faceplate,
  ZitaReverbFaceplate,
  BbdChorusFaceplate,
  StereoDelayFaceplate,
  SaturationFaceplate,
  FlangerFaceplate,
  MidasEqFaceplate,
  FairCompFaceplate,
  MoodFilterFaceplate,
  RolandLa50FxFaceplate,
  GenericFxFaceplate,
} from '../Components/FxFaceplates/index.js';

describe('FxFaceplates & FxFaceplateModal', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('retrieves descriptor and pre-configured metadata for canonical algorithms', () => {
    const re201 = getFxDescriptor('space_echo');
    expect(re201.name).toBe('Space Echo RE-201');
    expect(re201.badge).toBe('RE2');
    expect(re201.canDuck).toBe(true);
    expect(re201.tailSec).toBe(5.0);

    const zita = getFxDescriptor('zita');
    expect(zita.name).toBe('Zita Reverb');
    expect(zita.badge).toBe('REV');
    expect(zita.category).toBe('reverb');

    const bbd = getFxDescriptor('bbd_chorus');
    expect(bbd.name).toBe('Roland BBD Chorus');
    expect(bbd.canDuck).toBe(false);

    const generic = getFxDescriptor('unknown_custom_fx');
    expect(generic.algoId).toBe('unknown_custom_fx');
    expect(generic.badge).toBe('FX'); // fallback category
  });

  it('mounts bespoke faceplates based on bridge descriptor', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const re201Bridge = createMemoryFxBridge(getFxDescriptor('space_echo'), { rate: 0.6, intensity: 0.7 });
    const fp1 = mountFxFaceplate(container, re201Bridge);
    expect(fp1).toBeInstanceOf(Re201Faceplate);
    expect(container.querySelector('.abd-re201-faceplate')).toBeTruthy();
    expect(container.querySelector('.abd-kit-surface')).toBeTruthy();
    expect(container.querySelector('.abd-skin--ms2000')).toBeTruthy();
    fp1.destroy();

    const zitaBridge = createMemoryFxBridge(getFxDescriptor('zita'), { decay: 0.5 });
    const fp2 = mountFxFaceplate(container, zitaBridge);
    expect(fp2).toBeInstanceOf(ZitaReverbFaceplate);
    expect(container.querySelector('.abd-zita-faceplate')).toBeTruthy();
    expect(container.querySelector('.abd-kit-surface')).toBeTruthy();
    expect(container.querySelector('.abd-skin--ms2000')).toBeTruthy();
    fp2.destroy();

    const bbdBridge = createMemoryFxBridge(getFxDescriptor('bbd_chorus'), { rate: 0.3 });
    const fp3 = mountFxFaceplate(container, bbdBridge);
    expect(fp3).toBeInstanceOf(BbdChorusFaceplate);
    expect(container.querySelector('.abd-bbd-faceplate')).toBeTruthy();
    fp3.destroy();

    const delayBridge = createMemoryFxBridge(getFxDescriptor('stereo_delay'), { time: 0.4 });
    const fp4 = mountFxFaceplate(container, delayBridge);
    expect(fp4).toBeInstanceOf(StereoDelayFaceplate);
    expect(container.querySelector('.abd-delay-faceplate')).toBeTruthy();
    fp4.destroy();

    const satBridge = createMemoryFxBridge(getFxDescriptor('saturation'), { drive: 0.8 });
    const fp5 = mountFxFaceplate(container, satBridge);
    expect(fp5).toBeInstanceOf(SaturationFaceplate);
    expect(container.querySelector('.abd-sat-faceplate')).toBeTruthy();
    fp5.destroy();

    const flgBridge = createMemoryFxBridge(getFxDescriptor('flanger'), { rate: 0.5 });
    const fp6 = mountFxFaceplate(container, flgBridge);
    expect(fp6).toBeInstanceOf(FlangerFaceplate);
    expect(container.querySelector('.abd-flanger-faceplate')).toBeTruthy();
    fp6.destroy();

    const eqBridge = createMemoryFxBridge(getFxDescriptor('midas_eq'), { midGain: 0.6 });
    const fp7 = mountFxFaceplate(container, eqBridge);
    expect(fp7).toBeInstanceOf(MidasEqFaceplate);
    expect(container.querySelector('.abd-midas-eq-faceplate')).toBeTruthy();
    expect(container.querySelector('.abd-kit-surface')).toBeTruthy();
    expect(container.querySelector('.abd-skin--ms2000')).toBeTruthy();
    fp7.destroy();

    const compBridge = createMemoryFxBridge(getFxDescriptor('fair_comp'), { thresh: 0.5 });
    const fp8 = mountFxFaceplate(container, compBridge);
    expect(fp8).toBeInstanceOf(FairCompFaceplate);
    expect(container.querySelector('.abd-fair-comp-faceplate')).toBeTruthy();
    expect(container.querySelector('.abd-kit-surface')).toBeTruthy();
    fp8.destroy();

    const moodBridge = createMemoryFxBridge(getFxDescriptor('mood_filter'), { cutoff: 0.7 });
    const fp9 = mountFxFaceplate(container, moodBridge);
    expect(fp9).toBeInstanceOf(MoodFilterFaceplate);
    expect(container.querySelector('.abd-mood-filter-faceplate')).toBeTruthy();
    expect(container.querySelector('.abd-kit-surface')).toBeTruthy();
    fp9.destroy();

    const pg1000Ids = new Set(['roland_boss_reverb', 'roland_mt32_reverb', 'roland_multi_chorus', 'roland_tone_eq']);
    for (const [id, cls] of [
      ['roland_boss_reverb', '.abd-roland-boss-reverb-faceplate'],
      ['roland_mt32_reverb', '.abd-roland-mt32-reverb-faceplate'],
      ['roland_multi_chorus', '.abd-roland-multi-chorus-faceplate'],
      ['roland_tone_eq', '.abd-roland-tone-eq-faceplate'],
      ['roland_jv_reverb', '.abd-roland-jv-reverb-faceplate'],
      ['roland_jv_chorus', '.abd-roland-jv-chorus-faceplate'],
      ['roland_gs_delay', '.abd-roland-gs-delay-faceplate'],
      ['ms2000_chorus_flanger', '.abd-ms2000-choflg-faceplate'],
      ['ms2000_ensemble', '.abd-ms2000-ensemble-faceplate'],
      ['ms2000_phaser', '.abd-ms2000-phaser-faceplate'],
      ['ms2000_delay', '.abd-ms2000-delay-faceplate'],
      ['ms2000_distortion', '.abd-ms2000-distortion-faceplate'],
      ['ms2000_eq', '.abd-ms2000-eq-faceplate'],
      ['neuron_silver_filter', '.abd-neuron-silver-filter-faceplate'], ['neuron_silver_freq', '.abd-neuron-silver-freq-faceplate'],
      ['neuron_silver_time', '.abd-neuron-silver-time-faceplate'], ['neuron_slicer', '.abd-neuron-slicer-faceplate'],
      ['golana_reverb', '.abd-golana-reverb-faceplate'], ['iterum_delay', '.abd-iterum-delay-faceplate'],
      ['re201_wdf', '.abd-re201-wdf-faceplate'], ['kr106_chorus', '.abd-kr106-chorus-faceplate'],
    ]) {
      const fp = mountFxFaceplate(container, createMemoryFxBridge(getFxDescriptor(id)));
      expect(fp).toBeInstanceOf(RolandLa50FxFaceplate);
      expect(container.querySelector(cls)).toBeTruthy();
      expect(container.querySelector('.abd-kit-surface')).toBeTruthy();
      expect(container.querySelector(pg1000Ids.has(id) ? '.abd-skin--pg1000' : '.abd-skin--ms2000')).toBeTruthy();
      fp.destroy();
    }

    const genericBridge = createMemoryFxBridge({
      algoId: 'weird_ringmod', name: 'Weird RingMod', category: 'pitch', badge: 'RNG',
      baseColor: '#201020', accentColor: '#ff2288', icon: 'zap', tailSec: 0.1, canDuck: false,
      presets: ['Preset A'], params: [{ key: 'carrier', label: 'CARRIER', defaultValue: 0.5 }],
    });
    const fp10 = mountFxFaceplate(container, genericBridge);
    expect(fp10).toBeInstanceOf(GenericFxFaceplate);
    expect(container.querySelector('.abd-generic-fx-faceplate')).toBeTruthy();
    expect(container.querySelector('.abd-kit-surface')).toBeTruthy();
    expect(container.querySelector('.abd-skin--ms2000')).toBeTruthy();
    fp10.destroy();
  }, 15000);

  it('manages modal dialog lifecycle: open, preset change, bypass, ducking and close', () => {
    const modal = new FxFaceplateModal();
    expect(modal.isOpen()).toBe(false);

    const bridge = createMemoryFxBridge(getFxDescriptor('space_echo'), { rate: 0.4 });
    modal.open(0, 'space_echo', 'Echo Solo Lead', bridge);

    expect(modal.isOpen()).toBe(true);
    expect(document.querySelector('.abd-fx-modal-backdrop')).toBeTruthy();
    expect(document.querySelector('.abd-fx-modal-title')?.textContent).toBe('Space Echo RE-201');
    expect(document.querySelector('.abd-fx-modal-custom-name')?.textContent).toContain('Echo Solo Lead');

    // Bypass button
    const bypassBtn = document.querySelector('#fx-modal-bypass');
    expect(bypassBtn?.textContent?.trim()).toBe('POWER ON');
    bypassBtn?.dispatchEvent(new MouseEvent('click'));
    expect(bridge.isBypassed()).toBe(true);
    expect(bypassBtn?.textContent?.trim()).toBe('BYPASS (0% CPU)');

    // Ducking button & depth slider
    const duckBtn = document.querySelector('#fx-modal-duck');
    expect(duckBtn?.classList.contains('is-active')).toBe(true);
    const duckAmt = document.querySelector('#fx-modal-duck-amt');
    if (duckAmt) {
      duckAmt.value = '0.85';
      duckAmt.dispatchEvent(new Event('input'));
      expect(bridge.getDucking().amount).toBeCloseTo(0.85, 2);
    }
    duckBtn?.dispatchEvent(new MouseEvent('click'));
    expect(bridge.getDucking().enabled).toBe(false);

    // Preset selection
    const presetSelect = document.querySelector('#fx-modal-presets');
    if (presetSelect) {
      presetSelect.value = '1';
      presetSelect.dispatchEvent(new Event('change'));
      expect(bridge.getPresetName()).toBe('2: Echo 2 (H2)');
    }

    modal.close();
    expect(modal.isOpen()).toBe(false);
    expect(document.querySelector('.abd-fx-modal-backdrop')).toBeFalsy();
  });
});
