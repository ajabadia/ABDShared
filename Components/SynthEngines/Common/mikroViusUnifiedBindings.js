/**
 * ABDShared — Components/SynthEngines/Common/mikroViusUnifiedBindings.js
 * Common-denominator bindings for mikrovius_synth mapping to authentic Access Virus keys.
 * Strictly < 60 lines.
 */

export const MIKROVIUS_UNIFIED_BINDINGS = Object.freeze({
  coarse: { key: 'transpose', min: 0, max: 127, defaultValue: 64, bipolar: true, intStep: true },
  fine: { key: 'osc2_detune', min: 0, max: 127, defaultValue: 32, bipolar: false, intStep: true },
  pulseWidth: { key: 'osc1_pw', min: 0, max: 127, defaultValue: 0, intStep: true },
  portaTime: { key: 'portamento', min: 0, max: 127, defaultValue: 0, log: false, intStep: true },
  cutoffHz: { key: 'cutoff1', label: 'Cutoff 1', labelEs: 'Corte 1', min: 0, max: 127, defaultValue: 127, log: false, intStep: true },
  resonance: { key: 'reso1', label: 'Reso 1', labelEs: 'Reso 1', min: 0, max: 127, defaultValue: 0, intStep: true },
  filterEnvOct: { key: 'fenv1_amt', label: 'FEnv 1', labelEs: 'Env F1', min: 0, max: 127, defaultValue: 0, bipolar: false, intStep: true },
  drive: { key: 'dist_intensity', label: 'Dist Amt', labelEs: 'Distorsión', min: 0, max: 127, defaultValue: 0, intStep: true },
  attack: { key: 'amp_attack', min: 0, max: 127, defaultValue: 0, log: false, intStep: true },
  decay: { key: 'amp_decay', min: 0, max: 127, defaultValue: 127, log: false, intStep: true },
  sustain: { key: 'amp_sustain', min: 0, max: 127, defaultValue: 127, intStep: true },
  release: { key: 'amp_release', min: 0, max: 127, defaultValue: 12, log: false, intStep: true },
  lfoRate: { key: 'lfo1_rate', min: 0, max: 127, defaultValue: 48, log: false, intStep: true },
  lfoDepth: { key: 'lfo2_cut1', label: 'LFO→Cut', labelEs: 'LFO→Corte', min: 0, max: 127, defaultValue: 64, bipolar: true, intStep: true },
  chorusSend: { key: 'chorus_mix', min: 0, max: 127, defaultValue: 0, intStep: true },
  level: { key: 'patch_volume', label: 'Volume', labelEs: 'Volumen', min: 0, max: 127, defaultValue: 100, intStep: true },
  pan: { key: 'pan', min: 0, max: 127, defaultValue: 64, bipolar: true, intStep: true },
});
