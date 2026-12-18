import { describe, expect, it, vi } from 'vitest';
import './setup.js';
import contract from '../Contracts/emu_emulator1_parameter_spec.json' with { type: 'json' };
import { getParameterSpec, resolveCanonicalSpecId } from '../Contracts/parameterSpecCatalog.js';
import {
  EMULATOR1_DRAWER_CAPABILITIES,
  EMULATOR1_FACTORY_PRESETS,
  EMULATOR1_PARAM_SPECS,
  EMULATOR1_TELEMETRY_KEYS,
  EMULATOR1_UNIFIED_BINDINGS,
  createEmulator1EnginePanel,
  getEngineDrawerCapabilities,
  getEngineMetadata,
  getEnginePanelFactory,
  listRegisteredEnginePanels,
  resolveUnifiedEngineControls,
} from '../Components/SynthEngines/index.js';

function createMockBridge(initialState = { ...EMULATOR1_FACTORY_PRESETS[0] }) {
  const state = { ...initialState };
  return {
    getState: () => ({ ...state }),
    getPresetName: () => state.name || 'E1 Warm Organ (Init)',
    setParam: vi.fn((k, v) => { state[k] = v; }),
    listPresets: () => EMULATOR1_FACTORY_PRESETS.map((p, index) => ({ index, name: p.name })),
    loadPreset: vi.fn((index) => { Object.assign(state, EMULATOR1_FACTORY_PRESETS[index] || EMULATOR1_FACTORY_PRESETS[0]); }),
  };
}

const EXPECTED_KEYS = [
  'mixLevelDb', 'outputRouting', 'dynamicAllocation', 'tuneLowerCents', 'tuneUpperCents',
  'pitchBendSemitones', 'vibratoRateHz', 'vibratoDepth', 'vibratoLowerEnable', 'vibratoUpperEnable',
  'naturalReleaseLower', 'naturalReleaseUpper', 'releasePedalAssign', 'releasePedalDown',
  'doublingMode', 'channelMask',
  'filterOffsetLower', 'filterOffsetUpper',
  'startPointLower', 'loopLengthLower', 'truncateLower',
  'startPointUpper', 'loopLengthUpper', 'truncateUpper',
  'soundModeLower', 'soundModeUpper', 'backwardsLower', 'backwardsUpper', 'swapHalves',
];

const RETIRED_KEYS = [
  'ampAttackMs', 'ampDecayMs', 'ampSustain', 'ampReleaseMs', 'filterCutoffHz', 'filterResonance',
  'filterKeyTrack', 'filterEnvDepth', 'lfoFilterDepth', 'voicePan', 'glideTimeMs', 'dacCompandMode',
  'loopEnable', 'voicePolyphony', 'coarseTune', 'fineTuneCents',
];

describe('Emulator1EnginePanel', () => {
  it('matches the 29-parameter clean-room contract with measured=false and sin medir', () => {
    expect(contract.totalParameters).toBe(29);
    expect(contract.parameters).toHaveLength(29);
    expect(contract.cleanRoom).toMatchObject({
      policy: 'behavior-only', romBytes: false, romTables: false, disassembly: false,
      measured: false, measuredHardware: false, tolerance: 'sin medir',
    });
    expect(contract.equivalencePolicy).toMatchObject({ measured: false, measuredHardware: false, tolerance: 'sin medir' });
    expect(contract.parameters.map((p) => p.id).sort()).toEqual([...EXPECTED_KEYS].sort());
    expect(contract.parameters.every((p) => p.measured === false && p.measuredHardware === false)).toBe(true);
    for (const key of RETIRED_KEYS) {
      expect(contract.parameters.some((p) => p.id === key)).toBe(false);
      expect(contract.compatibility.retiredParameters).toContain(key);
    }
    expect(contract.compatibility.legacyAliases).toEqual({
      voiceLevelDb: 'mixLevelDb', lfoRateHz: 'vibratoRateHz', lfoPitchDepth: 'vibratoDepth',
    });
    expect(resolveCanonicalSpecId('emulator1_synth')).toBe('emu_emulator1');
    expect(getParameterSpec('emulator1_synth').parameters).toHaveLength(29);
  });

  it('registers emulator1_synth metadata and 29 real performance parameters', () => {
    expect(listRegisteredEnginePanels()).toContain('emulator1_synth');
    expect(getEnginePanelFactory('emulator1_synth')).toBeTypeOf('function');
    const meta = getEngineMetadata('emulator1_synth');
    expect(meta?.shortBadge).toBe('EMU1');
    expect(meta?.defaultImage).toBe('/assets/models/emu-emulator1.webp');
    expect(EMULATOR1_PARAM_SPECS.length).toBe(29);
    expect(EMULATOR1_PARAM_SPECS.map((p) => p.key).sort()).toEqual([...EXPECTED_KEYS].sort());
    expect(EMULATOR1_PARAM_SPECS.map((p) => p.section)).toEqual(expect.arrayContaining(
      ['tune', 'vibrato', 'output', 'system', 'release'],
    ));
    expect(EMULATOR1_PARAM_SPECS.some((p) => RETIRED_KEYS.includes(p.key))).toBe(false);
    expect(EMULATOR1_TELEMETRY_KEYS.every((k) => EXPECTED_KEYS.includes(k))).toBe(true);
    expect(EMULATOR1_FACTORY_PRESETS).toHaveLength(2);
    for (const preset of EMULATOR1_FACTORY_PRESETS) {
      expect(Object.keys(preset).filter((k) => k !== 'name').sort()).toEqual([...EXPECTED_KEYS].sort());
      expect(preset.vibratoRateHz).toBe(5);
      expect(preset.releasePedalAssign).toBe(2);
      expect(preset.channelMask).toBe(255);
    }
    for (const spec of EMULATOR1_PARAM_SPECS) {
      const c = contract.parameters.find((p) => p.id === spec.key);
      expect(c, spec.key).toBeTruthy();
      expect(spec.min).toBe(c.min);
      expect(spec.max).toBe(c.max);
      expect(spec.defaultValue).toBe(c.default);
    }
  });

  it('exposes unified bindings and drawer capabilities without ADSR, filter or pan', () => {
    expect(EMULATOR1_UNIFIED_BINDINGS.level.key).toBe('mixLevelDb');
    expect(EMULATOR1_UNIFIED_BINDINGS.lfoRate.key).toBe('vibratoRateHz');
    expect(EMULATOR1_UNIFIED_BINDINGS.lfoDepth.key).toBe('vibratoDepth');
    expect(EMULATOR1_UNIFIED_BINDINGS.tuneLower.key).toBe('tuneLowerCents');
    expect(EMULATOR1_UNIFIED_BINDINGS.tuneUpper.key).toBe('tuneUpperCents');
    expect(EMULATOR1_UNIFIED_BINDINGS.pitchBend.key).toBe('pitchBendSemitones');
    for (const key of ['coarse', 'fine', 'portaTime', 'cutoffHz', 'resonance', 'filterEnvOct',
      'attack', 'decay', 'sustain', 'release', 'pan']) {
      expect(EMULATOR1_UNIFIED_BINDINGS[key]).toBeNull();
    }
    expect(EMULATOR1_DRAWER_CAPABILITIES).toMatchObject({
      cutoffOffset: false, resonanceOffset: false, envAttackOffset: false,
      envDecayOffset: false, envReleaseOffset: false, pan: false,
      pitchCoarse: false, vibratoOffset: true, level: true,
    });
    expect(getEngineDrawerCapabilities('emulator1_synth')).toEqual(EMULATOR1_DRAWER_CAPABILITIES);
    const controls = resolveUnifiedEngineControls('emulator1_synth', {});
    const byId = Object.fromEntries(controls.map((c) => [c.id, c]));
    expect(byId.level).toMatchObject({ disabled: false, key: 'mixLevelDb' });
    expect(byId.lfoRate).toMatchObject({ disabled: false, key: 'vibratoRateHz' });
    expect(byId.lfoDepth).toMatchObject({ disabled: false, key: 'vibratoDepth' });
    for (const id of ['cutoffHz', 'resonance', 'attack', 'decay', 'sustain', 'release', 'pan', 'portaTime']) {
      expect(byId[id].disabled).toBe(true);
    }
  });

  it('mounts UnitEngineShell with 5 real sections, 16 controls and no retired controls', () => {
    const host = document.createElement('div');
    const bridge = createMockBridge();
    const panel = createEmulator1EnginePanel(host, bridge, { locale: 'en' });
    expect(host.querySelector('.emulator1-panel')).toBeTruthy();
    expect(host.textContent).toContain('E-MU EMULATOR I (1981)');
    expect(host.querySelectorAll('.abd-kit-card')).toHaveLength(8);
    expect(host.querySelectorAll('[data-param-id]')).toHaveLength(29);
    for (const key of EXPECTED_KEYS) {
      expect(host.querySelector(`[data-param-id="${key}"]`), key).toBeTruthy();
    }
    for (const key of RETIRED_KEYS) {
      expect(host.querySelector(`[data-param-id="${key}"]`)).toBeNull();
    }
    expect(host.querySelector('[data-act="getLower"], [data-act="save"], [data-act="stop"]')).toBeNull();
    expect(host.textContent).not.toMatch(/ADSR|Resonance|Cutoff|Glide/i);
    panel.updateLcdStatus('Mix Level', '-12 dB');
    expect(host.querySelector('.abd-kit-lcd-line--sub')?.textContent).toContain('MIX LEVEL: -12 dB');
    bridge.setParam('mixLevelDb', -12);
    expect(bridge.setParam).toHaveBeenCalledWith('mixLevelDb', -12);
    panel.setParamVisual('mixLevelDb', -12);
    expect(host.querySelector('[data-param-id="mixLevelDb"] .abd-kit-val')?.textContent).toMatch(/-12/);
    panel.destroy();
    expect(host.children.length).toBe(0);
  });

  it('updates the LCD and preset name on bridge sync', () => {
    const host = document.createElement('div');
    const bridge = createMockBridge();
    const panel = createEmulator1EnginePanel(host, bridge, { locale: 'en' });
    bridge.loadPreset(1);
    panel.syncFromBridge();
    expect(host.textContent).toContain('E1 VIBRATO SPLIT (INIT)');
    panel.setLocale('es');
    expect(host.textContent).toContain('AFINACIÓN MAESTRA');
    panel.destroy();
  });
});
