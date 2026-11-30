// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import './setup.js';
import { createMinMgEnginePanel } from '../Components/SynthEngines/MinMg/MinMgEnginePanel.js';

describe('MinMgEnginePanel (T1.9 — UnitEngineShell)', () => {
  let panel;

  afterEach(() => {
    panel?.destroy();
    document.body.innerHTML = '';
  });

  it('renders the 5 Minimoog Model D cards + extended card + UnitKit controls with ms2000 skin', () => {
    const bridge = {
      getState: () => ({
        osc1Coarse: 0, osc1Wave: 0, glideEnabled: 1,
        osc1Level: 1.0, osc2Level: 0.85, osc3Level: 0.5, noise: 0.25, cutoff: 2400,
      }),
      getParam: () => 0,
      setParam: vi.fn(),
    };
    const host = document.createElement('div');
    document.body.appendChild(host);
    panel = createMinMgEnginePanel(host, bridge, { locale: 'en' });

    const sections = Array.from(host.querySelectorAll('.abd-kit-card')).map((s) => s.dataset.sec);
    expect(sections).toEqual(['controllers', 'oscillators', 'mixer', 'modifiers', 'output', 'extended']);
    expect(host.querySelector('.abd-skin--ms2000')).toBeTruthy();
    expect(host.querySelectorAll('.abd-toggle').length).toBe(6);
    expect(host.querySelectorAll('[data-mixer-channel]').length).toBe(4);
    expect(host.querySelectorAll('[data-param-id$="Coarse"] .abd-segmented__segment').length).toBe(18);
    expect(host.querySelectorAll('[data-param-id$="Wave"] .abd-segmented__segment').length).toBe(9);
  });

  it('updates 6-pos range, waveform, mixer switches and glide switch through the bridge', () => {
    const setParam = vi.fn();
    const bridge = {
      getState: () => ({ osc1Coarse: 0, osc1Wave: 0, glideEnabled: 0, osc1Level: 1.0 }),
      getParam: () => 0,
      setParam,
    };
    const host = document.createElement('div');
    document.body.appendChild(host);
    panel = createMinMgEnginePanel(host, bridge, { locale: 'es' });

    host.querySelectorAll('[data-param-id="osc1Coarse"] .abd-segmented__segment')[0].click();
    expect(setParam).toHaveBeenCalledWith('osc1Coarse', -36);

    host.querySelectorAll('[data-param-id="osc1Wave"] .abd-segmented__segment')[2].click();
    expect(setParam).toHaveBeenCalledWith('osc1Wave', 2);

    const glideToggle = host.querySelector('[data-param-id="glideEnabled"] .abd-toggle');
    glideToggle.click();
    expect(setParam).toHaveBeenCalledWith('glideEnabled', 1);

    const osc1MixerToggle = host.querySelector('[data-mixer-switch="osc1Level"] .abd-toggle');
    osc1MixerToggle.click();
    expect(setParam).toHaveBeenCalledWith('osc1Level', 0);
    osc1MixerToggle.click();
    expect(setParam).toHaveBeenCalledWith('osc1Level', 1.0);
  });
});
