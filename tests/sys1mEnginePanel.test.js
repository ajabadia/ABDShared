/**
 * ABDShared — tests/sys1mEnginePanel.test.js
 * Verifies canonical sys1m_synth registration, contracts, capabilities, and UnitKit v2 panel mount.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  getEnginePanelFactory,
  getEngineMetadata,
  getEngineDrawerCapabilities,
  resolveUnifiedEngineControls,
  createSys1mEnginePanel,
  SYS1M_PARAM_SPECS,
  parseSys1mPrm,
  serializeSys1mPrm,
} from '../Components/SynthEngines/index.js';
import { getParameterSpec } from '../Contracts/parameterSpecCatalog.js';

function makeMockBridge() {
  const state = {};
  for (const sp of SYS1M_PARAM_SPECS) state[sp.id] = sp.default;
  return {
    getDescriptor: () => ({
      typeId: 'sys1m_synth',
      displayName: 'Roland SYSTEM-1m',
      supportsDrumMode: false,
      supportsBankArchives: true,
    }),
    getState: () => ({ ...state }),
    getParam: (k) => state[k] ?? 0,
    setParam: (k, v) => { state[k] = v; },
    getPresetName: () => 'Init ACB Saw',
    listFactoryPresets: () => ['Init ACB Saw', 'SuperSaw Anthem'],
    loadFactoryPreset: () => true,
    onStateChange: () => () => {},
  };
}

describe('sys1m_synth canonical integration in ABDShared', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('registers metadata, panel factory, parameter spec, and drawer capabilities', () => {
    expect(getEnginePanelFactory('sys1m_synth')).toBe(createSys1mEnginePanel);
    const meta = getEngineMetadata('sys1m_synth');
    expect(meta.shortBadge).toBe('SYS1');
    expect(meta.defaultImage).toBe('/assets/models/roland-system1m.webp');

    const spec = getParameterSpec('sys1m_synth');
    expect(spec?.id).toBe('roland_system1m');
    expect(spec?.performanceDeck?.macros?.length).toBeGreaterThanOrEqual(8);

    const caps = getEngineDrawerCapabilities('sys1m_synth');
    expect(caps.cutoffOffset).toBe(true);
    expect(caps.pitchCoarse).toBe(true);

    const unified = resolveUnifiedEngineControls('sys1m_synth');
    const cut = unified.find((c) => c.id === 'cutoffHz');
    expect(cut?.key).toBe('lpf_cutoff');
    expect(cut?.disabled).toBe(false);
  });

  it('mounts 2x4 hardware faceplate without keybed and supports .PRM round-trip', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const bridge = makeMockBridge();
    const panel = createSys1mEnginePanel(host, bridge, { locale: 'es' });

    expect(host.querySelector('.sys1m-faceplate')).toBeTruthy();
    expect(host.querySelectorAll('.sys1m-blocks-grid').length).toBe(2);
    expect(host.querySelectorAll('.abd-kit-card').length).toBe(8);
    expect(host.querySelector('#piano-keyboard')).toBeNull();

    const prmText = serializeSys1mPrm({ lfo_wave: 2, voice_mode: 1, osc1_wave: 3 }, 'SYS1M TEST');
    const parsed = parseSys1mPrm(prmText);
    expect(parsed.ok).toBe(true);
    expect(parsed.patchName).toBe('SYS1M TEST');
    expect(parsed.params.lfo_wave).toBe(2);
    expect(parsed.params.voice_mode).toBe(1);

    panel.destroy();
  });
});
