/**
 * ABDShared — tests/pro008EnginePanel.test.js
 * Verifies canonical pro800_synth registration, contracts, capabilities, and UnitKit v2 panel mount.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  getEnginePanelFactory,
  getEngineMetadata,
  getEngineDrawerCapabilities,
  resolveUnifiedEngineControls,
  createPro008EnginePanel,
  PRO008_PARAM_SPECS,
  buildPro008Syx,
  parsePro008Syx,
} from '../Components/SynthEngines/index.js';
import { getParameterSpec } from '../Contracts/parameterSpecCatalog.js';

function makeMockBridge() {
  const state = {};
  for (const sp of PRO008_PARAM_SPECS) state[sp.key] = sp.defaultValue;
  return {
    getDescriptor: () => ({
      typeId: 'pro800_synth',
      displayName: 'Behringer Pro-800',
      supportsDrumMode: false,
      supportsBankArchives: true,
    }),
    getState: () => ({ ...state }),
    getParam: (k) => state[k] ?? 0,
    setParam: (k, v) => { state[k] = v; },
    getPresetName: () => 'Init Saw',
    listFactoryPresets: () => ['Init Saw', 'Prophet Brass'],
    loadFactoryPreset: () => true,
    onStateChange: () => () => {},
  };
}

describe('pro800_synth canonical integration in ABDShared', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('registers metadata, panel factory, parameter spec, and drawer capabilities', () => {
    expect(getEnginePanelFactory('pro800_synth')).toBe(createPro008EnginePanel);
    const meta = getEngineMetadata('pro800_synth');
    expect(meta.shortBadge).toBe('PRO8');
    expect(meta.defaultImage).toBe('/assets/models/abd-pro008.webp');

    const spec = getParameterSpec('pro800_synth');
    expect(spec?.id).toBe('behringer_pro800');
    expect(spec?.performanceDeck?.macros?.length).toBe(10);
    expect(spec?.performanceDeck?.xyPad?.x).toBe('filterCutoff');

    const caps = getEngineDrawerCapabilities('pro800_synth');
    expect(caps.cutoffOffset).toBe(true);
    expect(caps.pitchCoarse).toBe(true);

    const unified = resolveUnifiedEngineControls('pro800_synth');
    const cut = unified.find((c) => c.id === 'cutoffHz');
    expect(cut?.key).toBe('filterCutoff');
    expect(cut?.disabled).toBe(false);
  });

  it('mounts 2x4 hardware faceplate without keybed and supports SysEx round-trip', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const bridge = makeMockBridge();
    const panel = createPro008EnginePanel(host, bridge, { locale: 'es' });

    expect(host.querySelector('.pro008-faceplate')).toBeTruthy();
    expect(host.querySelectorAll('.pro008-blocks-grid').length).toBe(2);
    expect(host.querySelectorAll('.abd-kit-card').length).toBe(8);
    expect(host.querySelectorAll('.abd-knob__ticks line').length).toBeGreaterThan(0);
    expect(host.querySelector('.abd-knob__ticks')?.querySelectorAll('line').length).toBe(11);
    expect(host.querySelector('#piano-keyboard')).toBeNull();
    const lfoBits = [...host.querySelectorAll('[data-param-id="lfoDest"] .abd-bitmask__btn')];
    expect(lfoBits.length).toBe(5);
    expect(lfoBits.map((b) => b.textContent)).toEqual(['Frec', 'Filtro', 'PW', 'Osc A', 'Osc B']);
    lfoBits[3].click();
    expect(bridge.getParam('lfoDest')).toBe(8);
    lfoBits[0].click(); // Freq + Osc A only.
    expect(bridge.getParam('lfoDest')).toBe(9);
    lfoBits[3].click(); // Turn Osc A off -> Freq only (not A+B).
    expect(bridge.getParam('lfoDest')).toBe(1);
    expect(host.querySelector('[data-param-id="lfoOscTarget"]')).toBeNull();

    const syx = buildPro008Syx({ filterCutoff: 95, oscASaw: 1 }, 'Brass800', 12);
    const parsed = parsePro008Syx(syx);
    expect(parsed.length).toBe(1);
    expect(parsed[0].name).toBe('Brass800');
    expect(Math.round(parsed[0].params.filterCutoff)).toBe(95);

    panel.destroy();
  });
});
