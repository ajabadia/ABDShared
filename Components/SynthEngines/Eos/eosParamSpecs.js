/**
 * ABDShared — Components/SynthEngines/Eos/eosParamSpecs.js
 * UI ranges for the clean-room EOS / E5B0 vertical slice. Keys match
 * EmuEosSoundEngine::setParamByKey; derived timings remain "sin medir".
 */

export const EOS_PARAM_SPECS = Object.freeze([
  { id: 'voicePolyphony', key: 'voicePolyphony', section: 'osc', label: 'Voices', labelEs: 'Voces', min: 1, max: 32, defaultValue: 32, intStep: true },
  { id: 'voiceLevelDb', key: 'voiceLevelDb', section: 'mod', label: 'Level', labelEs: 'Nivel', min: -96, max: 10, defaultValue: 0 },
  { id: 'voicePan', key: 'voicePan', section: 'mod', label: 'Pan', labelEs: 'Panorama', min: -50, max: 50, defaultValue: 0, bipolar: true },
  { id: 'filterCutoffHz', key: 'filterCutoffHz', section: 'filter', label: 'Cutoff', labelEs: 'Corte', min: 20, max: 18000, defaultValue: 8500, log: true },
  { id: 'filterResonance', key: 'filterResonance', section: 'filter', label: 'Reso', labelEs: 'Resonancia', min: 0, max: 0.98, defaultValue: 0.18 },
  { id: 'filterEnvDepth', key: 'filterEnvDepth', section: 'filter', label: 'Env Amt', labelEs: 'Prof. Env', min: -1200, max: 1200, defaultValue: 0, bipolar: true },
  { id: 'lfo1Rate', key: 'lfo1Rate', section: 'mod', label: 'LFO Rate', labelEs: 'Tasa LFO', min: 0.08, max: 18.14, defaultValue: 2.4, log: true },
  { id: 'lfo1Depth', key: 'lfo1Depth', section: 'mod', label: 'LFO Depth', labelEs: 'Prof. LFO', min: 0, max: 1, defaultValue: 0 },
  { id: 'velToCutoff', key: 'velToCutoff', section: 'mod', label: 'Vel→VCF', labelEs: 'Vel→VCF', min: -1, max: 1, defaultValue: 0, bipolar: true },
  { id: 'ampSustain', key: 'ampSustain', section: 'env', label: 'Sustain', labelEs: 'Sostén', min: 0, max: 1, defaultValue: 0.18 },
  { id: 'ampA1Rate', key: 'ampA1Rate', section: 'env', label: 'A1 Rate', labelEs: 'Tasa A1', min: 0, max: 127, defaultValue: 34, intStep: true },
  { id: 'ampA2Rate', key: 'ampA2Rate', section: 'env', label: 'A2 Rate', labelEs: 'Tasa A2', min: 0, max: 127, defaultValue: 44, intStep: true },
  { id: 'ampD1Rate', key: 'ampD1Rate', section: 'env', label: 'D1 Rate', labelEs: 'Tasa D1', min: 0, max: 127, defaultValue: 58, intStep: true },
  { id: 'ampD2Rate', key: 'ampD2Rate', section: 'env', label: 'D2 Rate', labelEs: 'Tasa D2', min: 0, max: 127, defaultValue: 66, intStep: true },
  { id: 'ampR1Rate', key: 'ampR1Rate', section: 'env', label: 'R1 Rate', labelEs: 'Tasa R1', min: 0, max: 127, defaultValue: 74, intStep: true },
  { id: 'ampR2Rate', key: 'ampR2Rate', section: 'env', label: 'R2 Rate', labelEs: 'Tasa R2', min: 0, max: 127, defaultValue: 82, intStep: true },
]);

/**
 * Espejo de los dos factory presets de EmuEosSoundEngine. Valores derivados
 * del contrato, ninguno medido en hardware E-mu; se usan para que el WebUI
 * muestre el mismo snapshot que el motor al cambiar de preset de fabrica.
 */
export const EOS_FACTORY_PRESETS = Object.freeze([
  {
    presetName: 'EOS Init (derived)',
    voicePolyphony: 32, voiceLevelDb: 0, voicePan: 0,
    filterCutoffHz: 8500, filterResonance: 0.18, filterEnvDepth: 0,
    lfo1Rate: 2.4, lfo1Depth: 0, velToCutoff: 0, ampSustain: 0.18,
    ampA1Rate: 34, ampA2Rate: 44, ampD1Rate: 58,
    ampD2Rate: 66, ampR1Rate: 74, ampR2Rate: 82,
  },
  {
    presetName: 'EOS Vel-Cut (derived)',
    voicePolyphony: 32, voiceLevelDb: 0, voicePan: 0,
    filterCutoffHz: 5200, filterResonance: 0.18, filterEnvDepth: 0,
    lfo1Rate: 2.4, lfo1Depth: 0.1, velToCutoff: 0.35, ampSustain: 0.18,
    ampA1Rate: 34, ampA2Rate: 44, ampD1Rate: 58,
    ampD2Rate: 66, ampR1Rate: 74, ampR2Rate: 82,
  },
]);

export const EOS_TELEMETRY_KEYS = Object.freeze([
  { key: 'voicePolyphony', label: 'Voices', labelEs: 'Voces' },
  { key: 'filterCutoffHz', label: 'Cutoff', labelEs: 'Corte' },
  { key: 'filterResonance', label: 'Reso', labelEs: 'Reso' },
]);
