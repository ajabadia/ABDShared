/**
 * ABDShared — Components/SynthEngines/RolandS7xx/rolandS7xxParamSpecs.js
 * Hardware parameter specifications for Roland S-7xx / S-5xx sampler engine.
 * Strictly < 200 lines. 100% compliant with RolandS7xxCore.h param tables.
 */

export const ROLAND_S7XX_PARAM_SPECS = Object.freeze([
  // MASTER & PITCH
  { id: 'patchLevel', key: 'patchLevel', section: 'master', label: 'Patch Level', labelEs: 'Nivel Patch', min: 0, max: 127, defaultValue: 127, intStep: true },
  { id: 'patchPan', key: 'patchPan', section: 'master', label: 'Patch Pan', labelEs: 'Panorama', min: -64, max: 63, defaultValue: 0, bipolar: true, intStep: true },
  { id: 'octaveShift', key: 'octaveShift', section: 'pitch', label: 'Octave', labelEs: 'Octava', min: -2, max: 2, defaultValue: 0, bipolar: true, intStep: true },
  { id: 'coarseTune', key: 'coarseTune', section: 'pitch', label: 'Coarse Tune', labelEs: 'Afin. Semitonos', min: -48, max: 48, defaultValue: 0, bipolar: true, intStep: true },
  { id: 'fineTune', key: 'fineTune', section: 'pitch', label: 'Fine Tune', labelEs: 'Afin. Fina', min: -50, max: 50, defaultValue: 0, bipolar: true, unit: 'cents', intStep: true },
  { id: 'analogFeel', key: 'analogFeel', section: 'pitch', label: 'Analog Feel', labelEs: 'Sabor Analógico', min: 0, max: 127, defaultValue: 0, intStep: true, expanded: true },
  { id: 'hardwareMode', key: 'hardwareMode', section: 'master', label: 'Model Mode', labelEs: 'Modelo', min: 0, max: 1, defaultValue: 0, widget: 'segmented', choices: ['S-7xx 16b', 'S-5xx 12b'] },
  { id: 'priority', key: 'priority', section: 'master', label: 'Voice Priority', labelEs: 'Prioridad Voz', min: 0, max: 1, defaultValue: 1, widget: 'segmented', choices: ['Low', 'High'], expanded: true },

  // TVF (FILTER)
  { id: 'filterMode', key: 'filterMode', section: 'tvf', label: 'TVF Mode', labelEs: 'Modo TVF', min: 0, max: 3, defaultValue: 1, widget: 'segmented', choices: ['Off', 'LPF', 'BPF', 'HPF'] },
  { id: 'cutoff', key: 'cutoff', section: 'tvf', label: 'Cutoff', labelEs: 'Corte', min: 0, max: 127, defaultValue: 127, intStep: true },
  { id: 'resonance', key: 'resonance', section: 'tvf', label: 'Resonance', labelEs: 'Resonancia', min: 0, max: 127, defaultValue: 0, intStep: true },
  { id: 'cutoffKeyFollow', key: 'cutoffKeyFollow', section: 'tvf', label: 'Key Follow', labelEs: 'Seguimiento', min: 0, max: 200, defaultValue: 100, unit: '%', intStep: true, expanded: true },
  { id: 'tvfVelSens', key: 'tvfVelSens', section: 'tvf', label: 'Vel Sens', labelEs: 'Sens. Vel.', min: -64, max: 63, defaultValue: 0, bipolar: true, intStep: true, expanded: true },
  { id: 'tvfEnvDepth', key: 'tvfEnvDepth', section: 'tvf', label: 'Env Depth', labelEs: 'Prof. Env', min: -64, max: 63, defaultValue: 0, bipolar: true, intStep: true },

  // TVF ENVELOPE (T1..T4, L1..L4)
  { id: 'tvfT1', key: 'tvfT1', section: 'tvfEnv', label: 'T1 (Atk Time)', labelEs: 'T1 Ataque', min: 0, max: 127, defaultValue: 127, intStep: true },
  { id: 'tvfL1', key: 'tvfL1', section: 'tvfEnv', label: 'L1 (Peak Lvl)', labelEs: 'L1 Pico', min: 0, max: 127, defaultValue: 127, intStep: true, expanded: true },
  { id: 'tvfT2', key: 'tvfT2', section: 'tvfEnv', label: 'T2 (Dec Time)', labelEs: 'T2 Caída', min: 0, max: 127, defaultValue: 80, intStep: true },
  { id: 'tvfL2', key: 'tvfL2', section: 'tvfEnv', label: 'L2 (Dec Lvl)', labelEs: 'L2 Nivel', min: 0, max: 127, defaultValue: 100, intStep: true, expanded: true },
  { id: 'tvfT3', key: 'tvfT3', section: 'tvfEnv', label: 'T3 (Sus Time)', labelEs: 'T3 Sostén', min: 0, max: 127, defaultValue: 60, intStep: true, expanded: true },
  { id: 'tvfL3', key: 'tvfL3', section: 'tvfEnv', label: 'L3 (Sus Lvl)', labelEs: 'L3 Nivel', min: 0, max: 127, defaultValue: 80, intStep: true },
  { id: 'tvfT4', key: 'tvfT4', section: 'tvfEnv', label: 'T4 (Rel Time)', labelEs: 'T4 Relajación', min: 0, max: 127, defaultValue: 70, intStep: true },
  { id: 'tvfL4', key: 'tvfL4', section: 'tvfEnv', label: 'L4 (End Lvl)', labelEs: 'L4 Fin', min: 0, max: 127, defaultValue: 0, intStep: true, expanded: true },

  // TVA (AMPLITUDE)
  { id: 'partialLevel', key: 'partialLevel', section: 'tva', label: 'TVA Level', labelEs: 'Nivel TVA', min: 0, max: 127, defaultValue: 127, intStep: true },
  { id: 'partialPan', key: 'partialPan', section: 'tva', label: 'TVA Pan', labelEs: 'Panorama TVA', min: -64, max: 63, defaultValue: 0, bipolar: true, intStep: true },
  { id: 'tvaVelSens', key: 'tvaVelSens', section: 'tva', label: 'Vel Sens', labelEs: 'Sens. Vel.', min: -64, max: 63, defaultValue: 32, bipolar: true, intStep: true, expanded: true },
  { id: 'tvaLevelKeyFollow', key: 'tvaLevelKeyFollow', section: 'tva', label: 'Key Follow', labelEs: 'Seguimiento', min: -100, max: 100, defaultValue: 0, bipolar: true, unit: '%', intStep: true, expanded: true },

  // TVA ENVELOPE (T1..T4, L1..L3)
  { id: 'tvaT1', key: 'tvaT1', section: 'tvaEnv', label: 'T1 (Attack)', labelEs: 'T1 Ataque', min: 0, max: 127, defaultValue: 127, intStep: true },
  { id: 'tvaL1', key: 'tvaL1', section: 'tvaEnv', label: 'L1 (Peak)', labelEs: 'L1 Pico', min: 0, max: 127, defaultValue: 127, intStep: true, expanded: true },
  { id: 'tvaT2', key: 'tvaT2', section: 'tvaEnv', label: 'T2 (Decay 1)', labelEs: 'T2 Caída 1', min: 0, max: 127, defaultValue: 80, intStep: true },
  { id: 'tvaL2', key: 'tvaL2', section: 'tvaEnv', label: 'L2 (Level 2)', labelEs: 'L2 Nivel 2', min: 0, max: 127, defaultValue: 110, intStep: true, expanded: true },
  { id: 'tvaT3', key: 'tvaT3', section: 'tvaEnv', label: 'T3 (Decay 2)', labelEs: 'T3 Caída 2', min: 0, max: 127, defaultValue: 60, intStep: true, expanded: true },
  { id: 'tvaL3', key: 'tvaL3', section: 'tvaEnv', label: 'L3 (Sustain)', labelEs: 'L3 Sostén', min: 0, max: 127, defaultValue: 100, intStep: true },
  { id: 'tvaT4', key: 'tvaT4', section: 'tvaEnv', label: 'T4 (Release)', labelEs: 'T4 Relajación', min: 0, max: 127, defaultValue: 75, intStep: true },

  // LFO & MODULATION
  { id: 'lfoWaveform', key: 'lfoWaveform', section: 'lfo', label: 'Waveform', labelEs: 'Onda LFO', min: 0, max: 7, defaultValue: 0, widget: 'segmented', choices: ['Tri', 'Sin', 'Saw', 'Sqr', 'Trap', 'S&H', 'Rnd', 'Chaos'] },
  { id: 'lfoRate', key: 'lfoRate', section: 'lfo', label: 'Rate', labelEs: 'Velocidad', min: 0, max: 127, defaultValue: 45, intStep: true },
  { id: 'lfoDelay', key: 'lfoDelay', section: 'lfo', label: 'Delay', labelEs: 'Retardo', min: 0, max: 127, defaultValue: 0, intStep: true, expanded: true },
  { id: 'lfoKeySync', key: 'lfoKeySync', section: 'lfo', label: 'Key Sync', labelEs: 'Sincro Tecla', min: 0, max: 1, defaultValue: 0, isSwitch: true, expanded: true },
  { id: 'lfoPitchDepth', key: 'lfoPitchDepth', section: 'lfo', label: 'Pitch Depth', labelEs: 'Prof. Tono', min: -64, max: 63, defaultValue: 0, bipolar: true, intStep: true },
  { id: 'lfoTvfDepth', key: 'lfoTvfDepth', section: 'lfo', label: 'TVF Depth', labelEs: 'Prof. TVF', min: -64, max: 63, defaultValue: 0, bipolar: true, intStep: true },
  { id: 'lfoTvaDepth', key: 'lfoTvaDepth', section: 'lfo', label: 'TVA Depth', labelEs: 'Prof. TVA', min: -64, max: 63, defaultValue: 0, bipolar: true, intStep: true },
  { id: 'lfoPanDepth', key: 'lfoPanDepth', section: 'lfo', label: 'Pan Depth', labelEs: 'Prof. Pan', min: -64, max: 63, defaultValue: 0, bipolar: true, intStep: true },
]);

export const ROLAND_S7XX_PARAM_LOOKUP = Object.freeze(
  Object.fromEntries(ROLAND_S7XX_PARAM_SPECS.map((s) => [s.key, s]))
);

export const ROLAND_S7XX_FACTORY_PRESETS = Object.freeze([
  { presetName: 'Init S7xx Patch', filterMode: 1, cutoff: 127, resonance: 0, tvaT1: 127, tvaT4: 75, hardwareMode: 0 },
  { presetName: 'Warm Pad S770', filterMode: 1, cutoff: 85, resonance: 15, tvfT1: 70, tvaT1: 65, tvaT4: 45, lfoTvfDepth: 12, hardwareMode: 0 },
  { presetName: 'Dark Strings S760', filterMode: 1, cutoff: 72, resonance: 8, tvfT1: 80, tvaT1: 75, tvaT4: 55, analogFeel: 24, hardwareMode: 0 },
  { presetName: 'Bass Sample S750', filterMode: 1, cutoff: 64, resonance: 30, tvfEnvDepth: 25, tvfT2: 60, hardwareMode: 1 },
]);

export function rolandS7xxWireToNorm(spec, raw) {
  const v = Number.isFinite(raw) ? Math.max(spec.min, Math.min(spec.max, raw)) : spec.defaultValue;
  return Math.max(0, Math.min(1, (v - spec.min) / Math.max(1e-6, spec.max - spec.min)));
}

export function rolandS7xxNormToWire(spec, norm) {
  const n = Math.max(0, Math.min(1, norm));
  const raw = spec.min + n * (spec.max - spec.min);
  return spec.intStep ? Math.round(raw) : Math.round(raw * 10) / 10;
}
