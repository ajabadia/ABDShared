/**
 * ABDShared — Components/SynthEngines/Emulator1/emulator1UnifiedBindings.js
 * Unified drawer bindings & capabilities for emulator1_synth. Strictly < 80 lines.
 */

export const EMULATOR1_UNIFIED_BINDINGS = {
  coarse: null,
  fine: null,
  portaTime: null,
  cutoffHz: null,
  resonance: null,
  filterEnvOct: null,
  attack: null,
  decay: null,
  sustain: null,
  release: null,
  lfoRate: { key: 'vibratoRateHz', min: 0.5, max: 12, defaultValue: 5 },
  lfoDepth: { key: 'vibratoDepth', min: 0, max: 1, defaultValue: 0 },
  level: { key: 'mixLevelDb', min: -60, max: 0, defaultValue: 0 },
  pan: null,
  tuneLower: { key: 'tuneLowerCents', min: -100, max: 100, defaultValue: 0, bipolar: true },
  tuneUpper: { key: 'tuneUpperCents', min: -100, max: 100, defaultValue: 0, bipolar: true },
  pitchBend: { key: 'pitchBendSemitones', min: -2, max: 2, defaultValue: 0, bipolar: true },
};

export const EMULATOR1_DRAWER_CAPABILITIES = Object.freeze({
  cutoffOffset: false,
  resonanceOffset: false,
  envAttackOffset: false,
  envDecayOffset: false,
  envReleaseOffset: false,
  vibratoOffset: true,
  pitchCoarse: false,
  pitchFine: false,
  portaMode: false,
  eq: true,
  drive: false,
  sends: true,
  insertFx: true,
  pan: false,
  level: true,
});
