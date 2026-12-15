/**
 * ABDShared — Components/SynthEngines/Mc303/mc303UnifiedBindings.js
 * Common-denominator bindings & drawer capabilities for mc303_synth in ABDMCX0X.
 * Strictly < 120 lines. 0 #hex/rgb literals.
 */

export const MC303_UNIFIED_BINDINGS = Object.freeze({
  coarse: { key: 'p1.coarse', label: 'Coarse', labelEs: 'Coarse', min: -48, max: 48, defaultValue: 0, bipolar: true, intStep: true },
  fine: { key: 'p1.fine', label: 'Fine', labelEs: 'Fine', min: -100, max: 100, defaultValue: 0, bipolar: true },
  pulseWidth: null,
  portaTime: { key: 'voice.portaTime', label: 'Porta Time', labelEs: 'Porta Time', min: 0, max: 5000, defaultValue: 0, log: false },
  cutoffHz: { key: 'tvf.cutoff', label: 'CUTOFF', labelEs: 'CUTOFF', min: 20, max: 20000, defaultValue: 12000, log: true },
  resonance: { key: 'tvf.resonance', label: 'RESO', labelEs: 'RESO', min: 0, max: 0.98, defaultValue: 0.12 },
  filterEnvOct: { key: 'tvf.envDepth', label: 'Env Depth', labelEs: 'Prof. Env', min: -1, max: 1, defaultValue: 0.2, bipolar: true },
  drive: null,
  attack: { key: 'tva.attack', label: 'Attack', labelEs: 'Attack', min: 0.5, max: 10000, defaultValue: 2, log: true },
  decay: { key: 'tva.decay', label: 'Decay', labelEs: 'Decay', min: 1, max: 15000, defaultValue: 180, log: true },
  sustain: { key: 'tva.sustain', label: 'Sustain', labelEs: 'Sustain', min: 0, max: 1, defaultValue: 0.75 },
  release: { key: 'tva.release', label: 'Release', labelEs: 'Release', min: 1, max: 20000, defaultValue: 180, log: true },
  lfoRate: { key: 'lfo.rate', label: 'LFO Rate', labelEs: 'LFO Rate', min: 0.05, max: 20, defaultValue: 3.5, log: true },
  lfoDepth: { key: 'lfo.depth', label: 'LFO Depth', labelEs: 'LFO Depth', min: 0, max: 1, defaultValue: 0, bipolar: false },
  chorusSend: { key: 'fx.chorusSend', label: 'Chorus', labelEs: 'Chorus', min: 0, max: 1, defaultValue: 0 },
  level: { key: 'tone.level', label: 'Level', labelEs: 'Nivel', min: 0, max: 1.5, defaultValue: 0.787 },
  pan: { key: 'tone.pan', label: 'Pan', labelEs: 'Pan', min: -1, max: 1, defaultValue: 0, bipolar: true },
});

export const MC303_DRAWER_CAPABILITIES = Object.freeze({
  cutoffOffset: true,
  resonanceOffset: true,
  envAttackOffset: true,
  envDecayOffset: true,
  envReleaseOffset: true,
  vibratoOffset: true,
  pitchCoarse: true,
  pitchFine: true,
  portaMode: true,
  eq: false,
  drive: false,
  sends: true,
  insertFx: false,
  pan: true,
  level: true,
});
