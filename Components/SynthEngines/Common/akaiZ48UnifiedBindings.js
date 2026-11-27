/**
 * ABDShared — Components/SynthEngines/Common/akaiZ48UnifiedBindings.js
 * Common-denominator bindings for akai_z48_synth. Claves reales del motor Z48.
 * Strictly < 200 lines. 0 #hex colors.
 */

export const AKAI_Z48_UNIFIED_BINDINGS = Object.freeze({
  coarse: { key: 'programTune', label: 'Program Tune', labelEs: 'Afin. Programa', min: 0, max: 99, defaultValue: 50 },
  fine: { key: 'kg0.z0.sampleFineTune', label: 'Sample Fine', labelEs: 'Afin. Muestra', min: 0, max: 99, defaultValue: 50 },
  cutoffHz: { key: 'filter1Cutoff', label: 'Cutoff', labelEs: 'Corte F1', min: 0, max: 99, defaultValue: 80 },
  resonance: { key: 'filter1Resonance', label: 'Reso', labelEs: 'Resonancia', min: 0, max: 99, defaultValue: 0 },
  filterEnvOct: { key: 'kg0.z0.filterEnvDepth', label: 'Env Mod', labelEs: 'Prof. Env', min: 0, max: 99, defaultValue: 0 },
  attack: { key: 'env1Attack', label: 'Attack', labelEs: 'Ataque', min: 0, max: 99, defaultValue: 0 },
  decay: { key: 'env1Decay', label: 'Decay', labelEs: 'Decaim.', min: 0, max: 99, defaultValue: 80 },
  sustain: { key: 'env1Sustain', label: 'Sustain', labelEs: 'Sostén', min: 0, max: 99, defaultValue: 80 },
  release: { key: 'env1Release', label: 'Release', labelEs: 'Relevo', min: 0, max: 99, defaultValue: 80 },
  lfoRate: { key: 'lfo1Rate', min: 0, max: 99, defaultValue: 40 },
  lfoDepth: { key: 'lfo1Depth', min: 0, max: 99, defaultValue: 0 },
  chorusSend: { key: 'fx2Send', min: 0, max: 99, defaultValue: 0 },
  level: { key: 'masterLevel', label: 'Level', labelEs: 'Nivel', min: 0, max: 99, defaultValue: 80 },
  pan: { key: 'masterPan', label: 'Pan', labelEs: 'Panorama', min: 0, max: 99, defaultValue: 50 },
});
