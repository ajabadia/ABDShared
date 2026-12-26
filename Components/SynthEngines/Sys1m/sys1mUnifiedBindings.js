/**
 * ABDShared — Components/SynthEngines/Sys1m/sys1mUnifiedBindings.js
 * Common-denominator bindings & drawer capabilities for sys1m_synth.
 * Strictly < 50 lines.
 */

export const SYS1M_UNIFIED_BINDINGS = Object.freeze({
  coarse: { key: 'transpose_st', label: 'Transpose', labelEs: 'Transpos.', min: -24, max: 24, defaultValue: 0, bipolar: true, intStep: true },
  fine: { key: 'osc2_fine', label: 'OSC 2 Fine', labelEs: 'Fino OSC 2', min: -100, max: 100, defaultValue: 0, bipolar: true },
  pulseWidth: { key: 'osc1_color', label: 'OSC 1 Color', labelEs: 'Color OSC 1', min: 0, max: 100, defaultValue: 0 },
  portaTime: { key: 'portamento', label: 'Portamento', labelEs: 'Portamento', min: 0, max: 1.15, defaultValue: 0 },
  cutoffHz: { key: 'lpf_cutoff', label: 'LPF Cutoff', labelEs: 'Corte LPF', min: 21.4375, max: 21000, defaultValue: 21000 },
  resonance: { key: 'lpf_res', label: 'Resonance', labelEs: 'Resonancia', min: 0, max: 100, defaultValue: 0 },
  filterEnvOct: { key: 'filter_env_depth', label: 'Filter Env', labelEs: 'Env Filtro', min: -100, max: 100, defaultValue: 0, bipolar: true },
  drive: { key: 'amp_crusher', label: 'Crusher', labelEs: 'Crusher', min: 0, max: 100, defaultValue: 0 },
  attack: { key: 'amp_attack', label: 'Amp Attack', labelEs: 'Ataque Amp', min: 0.0005, max: 4.45, defaultValue: 0.0005 },
  decay: { key: 'amp_decay', label: 'Amp Decay', labelEs: 'Decaim. Amp', min: 0.005, max: 2.205, defaultValue: 0.76 },
  sustain: { key: 'amp_sustain', label: 'Amp Sustain', labelEs: 'Sostén Amp', min: 0, max: 100, defaultValue: 100 },
  release: { key: 'amp_release', label: 'Amp Release', labelEs: 'Relaj. Amp', min: 0.015, max: 2.86, defaultValue: 0.2 },
  lfoRate: { key: 'lfo_rate', label: 'LFO Rate', labelEs: 'Veloc. LFO', min: 0.0498046875, max: 196, defaultValue: 2.0859375 },
  lfoDepth: { key: 'lfo_filter_depth', label: 'LFO Filter', labelEs: 'LFO Filtro', min: -100, max: 100, defaultValue: 0, bipolar: true },
  chorusSend: { key: 'delay_level', label: 'Delay', labelEs: 'Delay', min: 0, max: 100, defaultValue: 0 },
  level: { key: 'master_volume', label: 'Volume', labelEs: 'Volumen', min: 0, max: 100, defaultValue: 78.7 },
  pan: { key: 'master_pan', label: 'Pan', labelEs: 'Panorama', min: -100, max: 100, defaultValue: 0, bipolar: true },
});

export const SYS1M_DRAWER_CAPABILITIES = Object.freeze({
  cutoffOffset: true,
  resonanceOffset: true,
  envAttackOffset: true,
  envDecayOffset: true,
  envReleaseOffset: true,
  vibratoOffset: true,
  pitchCoarse: true,
  pitchFine: true,
  portaMode: true,
  eq: true,
  drive: true,
  sends: true,
  insertFx: true,
  pan: true,
  level: true,
});
