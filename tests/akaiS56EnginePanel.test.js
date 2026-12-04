// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import './setup.js';
import { createMemoryEngineBridge } from '../Contracts/enginePanelBridge.ts';
import {
  AKAI_S56_PARAM_SPECS,
  AkaiS56EnginePanel,
} from '../Components/SynthEngines/index.js';

describe('AkaiS56EnginePanel (T1.4 — UnitEngineShell)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
  });

  it('mounts Akai S5000/S6000 on UnitEngineShell with cards, subcards, selects, toggles & ms2000 skin', () => {
    const host = document.createElement('div');
    const bridge = createMemoryEngineBridge(
      { typeId: 'akai_s56_synth', displayName: 'Akai S5000/S6000 Sampler' },
      { cutoffFreq: 70, filterType: 1, playbackMode: 1, reverbType: 2, lfo1Sync: 1, lfo2Retrigger: 1 },
      ['Studio Grand S5000'],
    );
    const panel = new AkaiS56EnginePanel(host, bridge, { locale: 'en' });

    const pill = panel.el.querySelector('.abd-kit-pill');
    expect(pill?.textContent).toContain('AKAI S5000 / S6000');
    expect(pill?.textContent).toContain('24-BIT / 99 ZONES');
    expect(panel.el.querySelector('[data-el="engine-lcd"]')?.textContent).toContain('Studio Grand S5000');
    expect(panel.el.querySelector('[data-block="zone"]')).toBeTruthy();
    expect(panel.el.querySelectorAll('.abd-kit-card').length).toBe(5);
    expect(panel.el.querySelectorAll('.abd-kit-subcard').length).toBe(5);
    expect(panel.el.querySelectorAll('[data-param-id]').length).toBe(AKAI_S56_PARAM_SPECS.length);
    expect(panel.el.querySelector('.abd-skin--ms2000')).toBeTruthy();

    for (const selKey of ['playbackMode', 'filterType', 'reverbType']) {
      expect(panel.el.querySelector(`[data-param-id="${selKey}"] select`)).toBeTruthy();
    }
    for (const togKey of ['lfo1Sync', 'lfo1Retrigger', 'lfo2Sync', 'lfo2Retrigger']) {
      expect(panel.el.querySelector(`[data-param-id="${togKey}"] button`)).toBeTruthy();
    }

    panel.setParamVisual('cutoffFreq', 82);
    expect(panel.el.querySelector('[data-param-id="cutoffFreq"] .abd-kit-val')?.textContent).toBe('82.0 %');

    panel.destroy();
    expect(host.children.length).toBe(0);
  });
});
