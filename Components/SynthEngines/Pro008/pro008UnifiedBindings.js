/**
 * ABDShared — Components/SynthEngines/Pro008/pro008UnifiedBindings.js
 * Common-denominator bindings & drawer capabilities for pro800_synth.
 * Strictly < 40 lines.
 */

export const PRO008_UNIFIED_BINDINGS = Object.freeze({
  coarse: { key: 'oscAFreq', label: 'Osc A Freq', labelEs: 'Freq Osc A', min: 0, max: 127, defaultValue: 64, bipolar: true, intStep: true },
  fine: { key: 'masterTune', label: 'Master Tune', labelEs: 'Afinación', min: 0, max: 127, defaultValue: 64, bipolar: true, intStep: true },
  pulseWidth: { key: 'oscAPulseWidth', label: 'Osc A PW', labelEs: 'Ancho Pulso A', min: 0, max: 127, defaultValue: 64, intStep: true },
  portaTime: { key: 'glideAmount', label: 'Glide', labelEs: 'Portamento', min: 0, max: 127, defaultValue: 0, log: false, intStep: true },
  cutoffHz: { key: 'filterCutoff', label: 'Cutoff', labelEs: 'Corte VCF', min: 0, max: 127, defaultValue: 112, log: false, intStep: true },
  resonance: { key: 'filterResonance', label: 'Reso', labelEs: 'Resonancia', min: 0, max: 127, defaultValue: 0, intStep: true },
  filterEnvOct: { key: 'filterEnvAmount', label: 'Env Amt', labelEs: 'Cant. Env', min: 0, max: 127, defaultValue: 64, bipolar: true, intStep: true },
  attack: { key: 'ampAttack', label: 'Attack', labelEs: 'Ataque', min: 0, max: 127, defaultValue: 0, log: false, intStep: true },
  decay: { key: 'ampDecay', label: 'Decay', labelEs: 'Decaimiento', min: 0, max: 127, defaultValue: 32, log: false, intStep: true },
  sustain: { key: 'ampSustain', label: 'Sustain', labelEs: 'Sostén', min: 0, max: 127, defaultValue: 127, intStep: true },
  release: { key: 'ampRelease', label: 'Release', labelEs: 'Relajación', min: 0, max: 127, defaultValue: 24, log: false, intStep: true },
  lfoRate: { key: 'lfoFreq', label: 'LFO Rate', labelEs: 'Veloc. LFO', min: 0, max: 127, defaultValue: 64, log: false, intStep: true },
  lfoDepth: { key: 'lfoAmount', label: 'LFO Amt', labelEs: 'Cant. LFO', min: 0, max: 127, defaultValue: 0, bipolar: false, intStep: true },
  level: { key: 'mainVolume', label: 'Volume', labelEs: 'Volumen', min: 0, max: 127, defaultValue: 100, intStep: true },
});

export const PRO008_DRAWER_CAPABILITIES = Object.freeze({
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
