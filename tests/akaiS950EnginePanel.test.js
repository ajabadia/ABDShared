// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import './setup.js';
import { createMemoryEngineBridge } from '../Contracts/enginePanelBridge.ts';
import {
  AKAI_S950_PARAM_SPECS,
  AkaiS950EnginePanel,
} from '../Components/SynthEngines/index.js';

describe('AkaiS950EnginePanel (T1.7 — UnitEngineShell)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
  });

  it('mounts Akai S950 on UnitEngineShell with .abd-kit-lcd, 7 sections, selects, toggles & ms2000 skin', () => {
    const host = document.createElement('div');
    const bridge = createMemoryEngineBridge(
      { typeId: 'akai_s950_synth', displayName: 'Akai S900/S950 Sampler' },
      { softFilter: 70, outputPort: 1, lfoShape: 2, oneShot: 1, constantPitch: 0, lfoDesync: 1 },
      ['12-Bit Amen Kit'],
    );
    const panel = new AkaiS950EnginePanel(host, bridge, { locale: 'en' });

    const pill = panel.el.querySelector('.abd-kit-pill');
    expect(pill?.textContent).toContain('AKAI S950');
    const lcd = panel.el.querySelector('[data-shell="strip"] .abd-kit-lcd');
    expect(lcd).toBeTruthy();
    expect(lcd.querySelector('.abd-kit-lcd-line')?.textContent).toContain('12-BIT AMEN KIT');
    expect(panel.el.querySelector('[data-el="engine-lcd"]')?.textContent).toContain('12-Bit Amen Kit');
    expect(panel.el.querySelector('[data-block="filter"]')).toBeTruthy();
    expect(panel.el.querySelectorAll('.abd-kit-card').length).toBe(7);
    expect(panel.el.querySelectorAll('[data-param-id]').length).toBe(AKAI_S950_PARAM_SPECS.length);
    expect(panel.el.querySelector('.abd-skin--ms2000')).toBeTruthy();

    for (const selKey of ['outputPort', 'lfoShape']) {
      expect(panel.el.querySelector(`[data-param-id="${selKey}"] select`)).toBeTruthy();
    }
    for (const togKey of ['oneShot', 'constantPitch', 'lfoDesync']) {
      expect(panel.el.querySelector(`[data-param-id="${togKey}"] button`)).toBeTruthy();
    }

    panel.setParamVisual('softFilter', 45);
    expect(panel.el.querySelector('[data-param-id="softFilter"] .abd-kit-val')?.textContent).toBe('45');
    expect(panel.el.querySelector('.abd-kit-lcd-line--sub')?.textContent).toBe('VCF CUTOFF: 45');

    panel.destroy();
    expect(host.children.length).toBe(0);
  });
});
