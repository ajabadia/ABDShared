// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import './setup.js';
import { createMemoryEngineBridge } from '../Contracts/enginePanelBridge.ts';
import {
  ROLAND_S7XX_PARAM_SPECS,
  RolandS7xxEnginePanel,
} from '../Components/SynthEngines/index.js';

describe('RolandS7xxEnginePanel (T1.3 — UnitEngineShell)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
  });

  it('mounts S-7xx on UnitEngineShell with .abd-kit-lcd, 7 sections, ms2000 skin, segmented & toggle', () => {
    const host = document.createElement('div');
    const bridge = createMemoryEngineBridge(
      { typeId: 'roland_s7xx_synth', displayName: 'Roland S-7xx / S-5xx Sampler' },
      { cutoff: 100, filterMode: 1, lfoWaveform: 2, lfoKeySync: 1, hardwareMode: 0 },
      ['S-770 Strings'],
    );
    const panel = new RolandS7xxEnginePanel(host, bridge, { locale: 'en' });

    const lcd = panel.el.querySelector('[data-shell="strip"] .abd-kit-lcd');
    expect(lcd).toBeTruthy();
    expect(lcd.querySelector('.abd-kit-lcd-line')?.textContent).toContain('S-770 STRINGS');
    expect(panel.el.querySelector('[data-el="engine-lcd"]')?.textContent).toContain('S-770 Strings');
    expect(panel.el.querySelector('[data-block="tvf"]')).toBeTruthy();
    expect(panel.el.querySelectorAll('.abd-kit-card').length).toBe(7);
    expect(panel.el.querySelectorAll('[data-param-id]').length).toBe(ROLAND_S7XX_PARAM_SPECS.length);
    expect(panel.el.querySelector('.abd-skin--ms2000')).toBeTruthy();
    expect(panel.el.querySelector('[data-param-id="filterMode"] .abd-segmented__segment')).toBeTruthy();
    expect(panel.el.querySelector('[data-param-id="lfoWaveform"] .abd-segmented__segment')).toBeTruthy();
    expect(panel.el.querySelector('[data-param-id="hardwareMode"] .abd-segmented__segment')).toBeTruthy();
    expect(panel.el.querySelector('[data-param-id="lfoKeySync"] button[aria-pressed="true"]')).toBeTruthy();

    panel.setParamVisual('cutoff', 84);
    expect(panel.el.querySelector('[data-param-id="cutoff"] .abd-kit-val')?.textContent).toBe('84');
    panel.updateLcdStatus('Cutoff', '84');
    expect(panel.el.querySelector('.abd-kit-lcd-line--sub')?.textContent).toBe('CUTOFF: 84');

    panel.destroy();
    expect(host.children.length).toBe(0);
  });
});
