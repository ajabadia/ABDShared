// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import {
  Juno601EnginePanel,
  createJuno601EnginePanel,
  JUNO601_BLOCK_ROWS,
  JUNO601_PARAM_SPECS,
  createJuno601Re201Bridge,
  toRe201Key,
  getEnginePanelFactory,
  mountEnginePanel,
} from '../index.js';

function makeBridge(initial = {}) {
  const state = {
    vcfFreq: 0.72,
    resonance: 0.35,
    chorus1: 1,
    delayRepeatRate: 0.45,
    delaySetting: 4,
    delayReverbType: 1,
    ...initial,
  };
  const setCalls = [];
  return {
    setCalls,
    getDescriptor: () => ({ typeId: 'juno601_synth', displayName: 'JUNiO-601 DCO Synth' }),
    getPresetName: () => 'Brass Poly',
    getParam: (k) => state[k],
    setParam: (k, v) => { state[k] = v; setCalls.push([k, v]); },
    getState: () => ({ ...state }),
  };
}

describe('Juno601EnginePanel & SSOT blocks', () => {
  it('registers juno601_synth factory and mounts via mountEnginePanel', () => {
    expect(getEnginePanelFactory('juno601_synth')).toBe(createJuno601EnginePanel);
    const host = document.createElement('div');
    const bridge = makeBridge();
    const panel = mountEnginePanel(host, bridge, { locale: 'es' });
    expect(panel).toBeInstanceOf(Juno601EnginePanel);
    expect(host.querySelectorAll('.juno601-module-card').length).toBe(10);
    expect(host.querySelector('.juno601-module-card[data-section="chorus"]')).not.toBeNull();
    panel.destroy();
  });

  it('exposes all canonical Juno sections and param specs', () => {
    const sectionIds = JUNO601_BLOCK_ROWS.flatMap((r) => r.sections.map((s) => s.id));
    expect(sectionIds).toEqual([
      'lfo', 'dco', 'hpf', 'vcf', 'vca', 'env', 'chorus',
      'performance', 'portamento', 'arp',
    ]);
    expect(JUNO601_PARAM_SPECS.some((p) => p.key === 'vcfFreq')).toBe(true);
    expect(JUNO601_PARAM_SPECS.some((p) => p.key === 'chorus1')).toBe(true);
  });

  it('mounts shared Re201Faceplate in fx tab and maps RE-201 keys <-> delay* keys', () => {
    const host = document.createElement('div');
    const bridge = makeBridge();
    const panel = createJuno601EnginePanel(host, bridge, { locale: 'en' });

    expect(host.querySelector('.abd-re201-faceplate')).not.toBeNull();
    expect(host.querySelector('.juno601-fx-powerbar')).not.toBeNull();

    const reBridge = createJuno601Re201Bridge(bridge);
    expect(reBridge.getParam('rate')).toBe(0.45);
    expect(reBridge.getParam('mode')).toBe(4);
    expect(reBridge.getParam('revType')).toBe(1);

    reBridge.setParam('echoVol', 0.88);
    expect(bridge.getParam('delayEchoVol')).toBe(0.88);
    reBridge.setParam('revType', 1);
    expect(bridge.getParam('delayReverbType')).toBe(2);
    expect(toRe201Key('delayIntensity')).toBe('intensity');

    panel.destroy();
  });
});
