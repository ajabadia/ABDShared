/**
 * ABDShared — Components/SynthEngines/Emulator1/emulator1ParamSpecs.js
 * Performance parameter specs and factory presets for E-mu Emulator I (1981). Strictly < 200 lines.
 */

const P = { mixLevelDb: 0, outputRouting: 0, dynamicAllocation: 0, tuneLowerCents: 0, tuneUpperCents: 0,
  pitchBendSemitones: 0, vibratoRateHz: 5, vibratoDepth: 0, vibratoLowerEnable: 0, vibratoUpperEnable: 0,
  naturalReleaseLower: 0, naturalReleaseUpper: 0, releasePedalAssign: 2, releasePedalDown: 0, doublingMode: 0, channelMask: 255,
  filterOffsetLower: 0, filterOffsetUpper: 0,
  startPointLower: 0, loopLengthLower: 1, truncateLower: 1,
  startPointUpper: 0, loopLengthUpper: 1, truncateUpper: 1,
  soundModeLower: 0, soundModeUpper: 0, backwardsLower: 0, backwardsUpper: 0, swapHalves: 0 };

export const EMULATOR1_FACTORY_PRESETS = [
  { name: 'E1 Warm Organ (Init)', ...P },
  { name: 'E1 Vibrato Split (Init)', ...P, tuneUpperCents: 4, vibratoDepth: 0.35, vibratoLowerEnable: 1, outputRouting: 1 },
];

export const EMULATOR1_TELEMETRY_KEYS = [
  'tuneLowerCents', 'tuneUpperCents', 'vibratoRateHz', 'vibratoDepth', 'mixLevelDb',
];

export const EMULATOR1_PARAM_SPECS = [
  { id: 'tuneLowerCents', key: 'tuneLowerCents', label: 'Lower Tune', labelEs: 'Afin. Lower', section: 'tune', kind: 'knob', min: -100, max: 100, step: 1, defaultValue: 0, bipolar: true, unit: 'c' },
  { id: 'tuneUpperCents', key: 'tuneUpperCents', label: 'Upper Tune', labelEs: 'Afin. Upper', section: 'tune', kind: 'knob', min: -100, max: 100, step: 1, defaultValue: 0, bipolar: true, unit: 'c' },
  { id: 'vibratoRateHz', key: 'vibratoRateHz', label: 'Vib Rate', labelEs: 'Tasa Vibrato', section: 'vibrato', kind: 'knob', min: 0.5, max: 12, step: 0.05, defaultValue: 5, unit: 'Hz' },
  { id: 'vibratoDepth', key: 'vibratoDepth', label: 'Vib Depth', labelEs: 'Prof. Vibrato', section: 'vibrato', kind: 'knob', min: 0, max: 1, step: 0.01, defaultValue: 0, unit: '' },
  { id: 'pitchBendSemitones', key: 'pitchBendSemitones', label: 'Pitch Bend', labelEs: 'Pitch Bend', section: 'vibrato', kind: 'knob', min: -2, max: 2, step: 0.01, defaultValue: 0, bipolar: true, unit: 'st' },
  { id: 'vibratoLowerEnable', key: 'vibratoLowerEnable', label: 'Lower Vib', labelEs: 'Vibrato Lower', section: 'vibrato', kind: 'toggle', isSwitch: true, min: 0, max: 1, step: 1, defaultValue: 0 },
  { id: 'vibratoUpperEnable', key: 'vibratoUpperEnable', label: 'Upper Vib', labelEs: 'Vibrato Upper', section: 'vibrato', kind: 'toggle', isSwitch: true, min: 0, max: 1, step: 1, defaultValue: 0 },
  { id: 'mixLevelDb', key: 'mixLevelDb', label: 'Mix Level', labelEs: 'Nivel Mix', section: 'output', kind: 'knob', min: -60, max: 0, step: 0.5, defaultValue: 0, unit: 'dB' },
  { id: 'outputRouting', key: 'outputRouting', label: 'Routing', labelEs: 'Enrutado', section: 'output', kind: 'segmented', min: 0, max: 1, step: 1, defaultValue: 0, choices: ['Mix', 'Split'] },
  { id: 'dynamicAllocation', key: 'dynamicAllocation', label: 'Dyn Alloc', labelEs: 'Asign. Dinámica', section: 'system', kind: 'toggle', isSwitch: true, min: 0, max: 1, step: 1, defaultValue: 0 },
  { id: 'channelMask', key: 'channelMask', label: 'Channel Mask', labelEs: 'Máscara Canales', section: 'system', kind: 'knob', min: 0, max: 255, step: 1, defaultValue: 255 },
  { id: 'naturalReleaseLower', key: 'naturalReleaseLower', label: 'Lower Release', labelEs: 'Release Lower', section: 'release', kind: 'toggle', isSwitch: true, min: 0, max: 1, step: 1, defaultValue: 0 },
  { id: 'naturalReleaseUpper', key: 'naturalReleaseUpper', label: 'Upper Release', labelEs: 'Release Upper', section: 'release', kind: 'toggle', isSwitch: true, min: 0, max: 1, step: 1, defaultValue: 0 },
  { id: 'releasePedalAssign', key: 'releasePedalAssign', label: 'Pedal Assign', labelEs: 'Asign. Pedal', section: 'release', kind: 'segmented', min: 0, max: 2, step: 1, defaultValue: 2, choices: ['Lower', 'Upper', 'Both'] },
  { id: 'releasePedalDown', key: 'releasePedalDown', label: 'Pedal Down', labelEs: 'Pedal Pisado', section: 'release', kind: 'toggle', isSwitch: true, min: 0, max: 1, step: 1, defaultValue: 0 },
  { id: 'doublingMode', key: 'doublingMode', label: 'Doubling', labelEs: 'Duplicar', section: 'release', kind: 'toggle', isSwitch: true, min: 0, max: 1, step: 1, defaultValue: 0 },
  { id: 'startPointLower', key: 'startPointLower', label: 'Start L', labelEs: 'Inicio L', section: 'sustainL', kind: 'slider', min: 0, max: 1, step: 0.01, defaultValue: 0 },
  { id: 'loopLengthLower', key: 'loopLengthLower', label: 'Loop L', labelEs: 'Bucle L', section: 'sustainL', kind: 'slider', min: 0, max: 1, step: 0.01, defaultValue: 1 },
  { id: 'truncateLower', key: 'truncateLower', label: 'Trunc L', labelEs: 'Trunc L', section: 'sustainL', kind: 'slider', min: 0, max: 1, step: 0.01, defaultValue: 1 },
  { id: 'filterOffsetLower', key: 'filterOffsetLower', label: 'Filter L', labelEs: 'Filtro L', section: 'sustainL', kind: 'knob', min: 0, max: 7, step: 1, defaultValue: 0 },
  { id: 'startPointUpper', key: 'startPointUpper', label: 'Start U', labelEs: 'Inicio U', section: 'sustainU', kind: 'slider', min: 0, max: 1, step: 0.01, defaultValue: 0 },
  { id: 'loopLengthUpper', key: 'loopLengthUpper', label: 'Loop U', labelEs: 'Bucle U', section: 'sustainU', kind: 'slider', min: 0, max: 1, step: 0.01, defaultValue: 1 },
  { id: 'truncateUpper', key: 'truncateUpper', label: 'Trunc U', labelEs: 'Trunc U', section: 'sustainU', kind: 'slider', min: 0, max: 1, step: 0.01, defaultValue: 1 },
  { id: 'filterOffsetUpper', key: 'filterOffsetUpper', label: 'Filter U', labelEs: 'Filtro U', section: 'sustainU', kind: 'knob', min: 0, max: 7, step: 1, defaultValue: 0 },
  { id: 'soundModeLower', key: 'soundModeLower', label: 'Mode L', labelEs: 'Modo Lower', section: 'modes', kind: 'segmented', min: 0, max: 2, step: 1, defaultValue: 0, choices: ['Normal', 'Solo', 'No-Tr'] },
  { id: 'soundModeUpper', key: 'soundModeUpper', label: 'Mode U', labelEs: 'Modo Upper', section: 'modes', kind: 'segmented', min: 0, max: 2, step: 1, defaultValue: 0, choices: ['Normal', 'Solo', 'No-Tr'] },
  { id: 'backwardsLower', key: 'backwardsLower', label: 'Rev L (B3)', labelEs: 'Reversa L', section: 'modes', kind: 'toggle', isSwitch: true, min: 0, max: 1, step: 1, defaultValue: 0 },
  { id: 'backwardsUpper', key: 'backwardsUpper', label: 'Rev U (B3)', labelEs: 'Reversa U', section: 'modes', kind: 'toggle', isSwitch: true, min: 0, max: 1, step: 1, defaultValue: 0 },
  { id: 'swapHalves', key: 'swapHalves', label: 'Swap L/U', labelEs: 'Swap L/U', section: 'modes', kind: 'toggle', isSwitch: true, min: 0, max: 1, step: 1, defaultValue: 0 },
];
