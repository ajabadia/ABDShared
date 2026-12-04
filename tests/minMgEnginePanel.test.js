import { describe, it, expect, vi, afterEach } from 'vitest';
import { createMinMgEnginePanel } from '../Components/SynthEngines/MinMg/MinMgEnginePanel.js';

describe('MinMgEnginePanel (UnitEngineShell + Model D Hardware Layout)', () => {
  let panel;

  afterEach(() => {
    panel?.destroy();
    document.body.innerHTML = '';
  });

  it('mounts inside UnitEngineShell with 5 Model D sections, extended strip and UnitKit rockers', () => {
    const bridge = {
      getState: () => ({ osc1Coarse: 0, osc1Wave: 0, glideEnabled: 1, osc1Level: 1.0, osc2Level: 0.85, osc3Level: 0.5, noise: 0.25, cutoff: 2400 }),
      getParam: () => 0,
      setParam: vi.fn(),
    };
    const host = document.createElement('div');
    document.body.appendChild(host);
    panel = createMinMgEnginePanel(host, bridge, { locale: 'en' });

    expect(host.querySelector('.abd-kit-shell')).not.toBeNull();
    expect(host.querySelector('.abd-kit-pill')).not.toBeNull();
    const sections = Array.from(host.querySelectorAll('.minmg-section')).map((s) => s.dataset.section);
    expect(sections).toEqual(['controllers', 'oscillators', 'mixer', 'modifiers', 'output']);
    expect(host.querySelectorAll('.abd-kit-rocker').length).toBe(6);
    expect(host.querySelectorAll('.abd-kit-rocker--blue').length).toBe(4);
    expect(host.querySelectorAll('.abd-segmented--compact').length).toBe(6);
    expect(host.querySelector('.minmg-ext-strip')).not.toBeNull();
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

    const rangeCell = host.querySelector('[data-param-id="osc1Coarse"]');
    const rangeLo = rangeCell.querySelectorAll('.abd-segmented__segment')[0];
    rangeLo.click();
    expect(setParam).toHaveBeenCalledWith('osc1Coarse', -36);

    const waveCell = host.querySelector('[data-param-id="osc1Wave"]');
    const wavePulse = waveCell.querySelectorAll('.abd-segmented__segment')[2];
    wavePulse.click();
    expect(setParam).toHaveBeenCalledWith('osc1Wave', 2);

    const glideRocker = host.querySelector('.minmg-section[data-section="controllers"] .abd-kit-rocker');
    glideRocker.click();
    expect(setParam).toHaveBeenCalledWith('glideEnabled', 1);

    const osc1MixerSwitch = host.querySelector('.abd-kit-rocker--blue');
    osc1MixerSwitch.click();
    expect(setParam).toHaveBeenCalledWith('osc1Level', 0);
    osc1MixerSwitch.click();
    expect(setParam).toHaveBeenCalledWith('osc1Level', 1.0);
  });
});
