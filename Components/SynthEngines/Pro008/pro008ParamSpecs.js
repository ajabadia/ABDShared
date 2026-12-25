/**
 * ABDShared — Components/SynthEngines/Pro008/pro008ParamSpecs.js
 * Canonical 83-parameter specs synchronized 1:1 with Pro008ParamSpecs.h.
 * Strictly < 160 lines.
 */

import { WAVEFORM_GLYPHS } from '../../waveforms.js';

export const PRO008_FACTORY_PRESETS = [
  'Init Saw',
  'Prophet Brass',
  'Warm Poly Strings',
  'Sync Lead',
  'Acid Sub Bass',
  'Unison Detune Pad',
  'Poly-Mod Bell',
  'Soft Analog Keys',
];

const NOISE_GLYPH = '<svg viewBox="0 0 24 16" width="24" height="16" aria-hidden="true" focusable="false"><path d="M2 8 L4 4 L6 12 L8 5 L10 13 L12 4 L14 11 L16 3 L18 12 L20 6 L22 9" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export const PRO008_LFO_DEST_BITS = [
  { bit: 1, label: 'Freq', labelEs: 'Frec' },
  { bit: 2, label: 'Filter', labelEs: 'Filtro' },
  { bit: 4, label: 'PW', labelEs: 'PW' },
  { bit: 8, label: 'Osc A', labelEs: 'Osc A' },
  { bit: 16, label: 'Osc B', labelEs: 'Osc B' },
];

export const PRO008_LFO_SHAPES = [
  { value: 0, label: 'Pulse', glyph: WAVEFORM_GLYPHS[4], note: 'Pulse' },
  { value: 1, label: 'Tri', glyph: WAVEFORM_GLYPHS[1], note: 'Triangle' },
  { value: 2, label: 'Rand', glyph: WAVEFORM_GLYPHS[5], note: 'Random S&H' },
  { value: 3, label: 'Sin', glyph: WAVEFORM_GLYPHS[0], note: 'Sine' },
  { value: 4, label: 'Noise', glyph: NOISE_GLYPH, note: 'Noise' },
  { value: 5, label: 'Saw', glyph: WAVEFORM_GLYPHS[2], note: 'Saw' },
];

export const PRO008_MANIFEST = Object.freeze({
  typeId: 'pro800_synth',
  displayName: 'Behringer Pro-800',
  defaultPresetName: 'Init Saw',
  defaultCategoryId: 0,
  factoryPresets: PRO008_FACTORY_PRESETS,
});

const c = (key, label, labelEs, defaultValue = 64, extra = {}) => ({
  key, label, labelEs, role: 'continuous', min: 0, max: 127, step: 1, defaultValue, ...extra,
});
const b = (key, label, labelEs, defaultValue = 0, extra = {}) => ({
  key, label, labelEs, role: 'boolean', min: 0, max: 1, step: 1, defaultValue, ...extra,
});
const s = (key, label, labelEs, choices, defaultValue = 0, extra = {}) => ({
  key, label, labelEs, role: choices.length <= 4 ? 'choice' : 'select', min: 0, max: choices.length - 1, step: 1, defaultValue, choices, ...extra,
});
const bm = (key, label, labelEs, defaultValue, bits, extra = {}) => ({
  key, label, labelEs, role: 'bitmask', kind: 'bitmask', min: 0, max: 31, step: 1, defaultValue, bits, ...extra,
});

export const PRO008_PARAM_SPECS = [
  c('oscAFreq', 'Osc A Freq', 'Freq Osc A', 64, { bipolar: true }),
  c('oscALevel', 'Osc A Level', 'Nivel Osc A', 100),
  c('oscAPulseWidth', 'Osc A PW', 'Ancho Pulso A', 64),
  c('oscBFreq', 'Osc B Freq', 'Freq Osc B', 64, { bipolar: true }),
  c('oscBLevel', 'Osc B Level', 'Nivel Osc B', 0),
  c('oscBPulseWidth', 'Osc B PW', 'Ancho Pulso B', 64),
  c('oscBFineFreq', 'Osc B Fine', 'Fino Osc B', 64, { bipolar: true }),
  s('oscAFreqMode', 'Osc A Range', 'Rango Osc A', ['Free', 'Semi', 'Oct'], 0),
  s('oscBFreqMode', 'Osc B Range', 'Rango Osc B', ['Free', 'Semi', 'Oct'], 0),
  c('unisonDetune', 'Unison Detune', 'Desaf. Unísono', 0),
  c('noiseAmount', 'Noise', 'Ruido', 0),
  b('oscASaw', 'Saw', 'Sierra', 1, { glyph: WAVEFORM_GLYPHS[2], iconOnly: true }),
  b('oscATri', 'Tri', 'Triáng.', 0, { glyph: WAVEFORM_GLYPHS[1], iconOnly: true }),
  b('oscARect', 'Rect', 'Pulso', 0, { glyph: WAVEFORM_GLYPHS[4], iconOnly: true }),
  b('oscBSaw', 'Saw', 'Sierra', 0, { glyph: WAVEFORM_GLYPHS[2], iconOnly: true }),
  b('oscBTri', 'Tri', 'Triáng.', 0, { glyph: WAVEFORM_GLYPHS[1], iconOnly: true }),
  b('oscBRect', 'Rect', 'Pulso', 1, { glyph: WAVEFORM_GLYPHS[4], iconOnly: true }),
  b('oscASync', 'Osc A Sync', 'Sync Osc A', 0),
  b('unison', 'Unison', 'Unísono', 0),

  c('filterCutoff', 'Cutoff', 'Corte', 112),
  c('filterResonance', 'Resonance', 'Resonancia', 0),
  c('filterEnvAmount', 'Env Amount', 'Cant. Env', 64, { bipolar: true }),
  c('filterRelease', 'Release', 'Relajación', 24),
  c('filterSustain', 'Sustain', 'Sostenido', 96),
  c('filterDecay', 'Decay', 'Decaim.', 48),
  c('filterAttack', 'Attack', 'Ataque', 0),
  c('vcfAftertouch', 'VCF AT', 'AT Filtro', 0),
  s('vcfAftertouchPolarity', 'VCF AT Pol', 'Polaridad AT VCF', ['High', 'Low'], 0, { kind: 'segmented' }),
  s('filterKeyTrack', 'Key Track', 'Seguimiento', ['Off', 'Half', 'Full'], 1),
  s('filterKeyTrackRef', 'Key Track Ref', 'Ref. Teclado', ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'], 3, { kind: 'segmented' }),
  s('filterEnvShape', 'Env Shape', 'Curva Env', ['Lin', 'Exp'], 1),
  s('filterEnvSpeed', 'Env Speed', 'Veloc. Env', ['Fast', 'Slow'], 0),

  c('ampRelease', 'Release', 'Relajación', 24),
  c('ampSustain', 'Sustain', 'Sostenido', 127),
  c('ampDecay', 'Decay', 'Decaim.', 32),
  c('ampAttack', 'Attack', 'Ataque', 0),
  s('ampEnvShape', 'Env Shape', 'Curva Env', ['Lin', 'Exp'], 1),
  s('ampEnvSpeed', 'Env Speed', 'Veloc. Env', ['Fast', 'Slow'], 0),

  c('polyModFilterEnv', 'Filter Env', 'Env Filtro', 64, { bipolar: true }),
  c('polyModOscB', 'Osc B Mod', 'Mod Osc B', 0),
  c('modDelay', 'Mod Delay', 'Retardo Mod', 0),
  b('polyModDestFreqA', 'Dest Freq A', 'Dest Freq A', 0),
  b('polyModDestFilter', 'Dest Filter', 'Dest Filtro', 0),

  c('lfoFreq', 'LFO Rate', 'Veloc. LFO', 64),
  c('lfoAmount', 'LFO Amount', 'Cantidad LFO', 0),
  c('vibratoSpeed', 'Vib Speed', 'Vel. Vibrato', 64),
  c('vibratoAmount', 'Vib Amount', 'Cant. Vibrato', 0),
  c('lfoAftertouch', 'LFO AT', 'AT LFO', 0),
  s('lfoShape', 'LFO Shape', 'Forma LFO', PRO008_LFO_SHAPES, 1, { role: 'choice', kind: 'segmented' }),
  s('lfoRange', 'LFO Range', 'Rango LFO', ['Slow', 'Fast'], 1),
  bm('lfoDest', 'LFO Dest', 'Dest LFO', 0, PRO008_LFO_DEST_BITS, { max: 127 }), // bit 64 (VCA): dato, sin ruta audible
  s('lfoOscTarget', 'LFO Osc', 'Osc LFO', ['A+B', 'Osc A', 'Osc B'], 0, { kind: 'segmented' }),
  b('lfoSync', 'LFO Sync', 'Sync LFO', 0),
  s('lfoDiv', 'LFO Div', 'Div. LFO', ['4 Bars', '2 Bars', '1 Bar', '1/2', '1/4', '1/8 D', '1/8', '1/8 T', '1/16', '1/16 T', '1/32'], 4, { kind: 'segmented' }),
  s('syncSource', 'Sync Source', 'Fuente Sync', ['Internal', 'Host', 'MIDI'], 1, { kind: 'segmented' }),

  c('glideAmount', 'Glide', 'Portamento', 0),
  s('glideMode', 'Glide Mode', 'Modo Glide', ['Time', 'Speed'], 0),
  c('ampVelocity', 'Amp Vel', 'Vel. Amp', 0),
  c('filterVelocity', 'Filter Vel', 'Vel. Filtro', 0),
  c('vcaAftertouch', 'VCA AT', 'AT VCA', 0),
  s('vcaAftertouchPolarity', 'VCA AT Pol', 'Polaridad AT VCA', ['High', 'Low'], 0, { kind: 'segmented' }),
  c('pitchbendRange', 'PB Range', 'Rango Bend', 24),
  s('bendTarget', 'Bend Target', 'Dest. Bend', ['Off', 'Pitch', 'Filter', 'Vol'], 1),
  c('modWheel', 'Mod Wheel', 'Rueda Mod', 0),
  s('modWheelAmount', 'MW Amount', 'Cant. Rueda', ['Min', 'Low', 'High', 'Full'], 0),
  s('modWheelTarget', 'MW Target', 'Dest. Rueda', ['LFO', 'Vib'], 0),
  s('monoMode', 'Voice Mode', 'Modo Voz', ['Poly', 'Mono'], 0),
  s('polyUnison', 'Unison Mode', 'Modo Unís.', ['Mono', 'Poly'], 0),
  s('unisonVoices', 'Unison Voices', 'Voces Unísono', ['2', '4', '6', '8'], 3, { kind: 'segmented' }),

  b('vintage', 'Vintage', 'Carácter analógico', 0),
  b('vintageX', 'Vintage X', 'Carácter X', 0),
  s('voicePriority', 'Voice Priority', 'Prioridad Voz', ['Last', 'Low', 'High'], 0, { kind: 'segmented' }),
  c('transpose', 'Transpose', 'Transposición', 0, { bipolar: true, min: -35, max: 35, step: 1 }),
  c('voiceMask', 'Voice Mask', 'Máscara Voz', 255, { min: 0, max: 255 }),

  c('masterTune', 'Master Tune', 'Afinación', 64, { bipolar: true }),
  c('mainVolume', 'Volume', 'Volumen', 100),
  c('masterPan', 'Pan', 'Pan', 64, { bipolar: true }),
  s('arpMode', 'Arp Mode', 'Modo Arp', ['Off', 'Up', 'Down', 'Up/Down', 'Up+Down', 'Random', 'Played'], 0),
  s('arpOctaves', 'Arp Octaves', 'Octavas Arp', ['1 Oct', '2 Oct', '3 Oct'], 1, { min: 1, max: 3, role: 'choice' }),
  s('arpDiv', 'Arp Division', 'División Arp', ['1/2', '1/4', '1/8 D', '1/8', '1/8 S', '1/8 T', '1/16', '1/16 S', '1/16 T', '1/32'], 6, { role: 'select' }),
  c('arpSwing', 'Arp Swing', 'Swing Arp', 0, { min: 0, max: 100 }),
  c('arpGate', 'Arp Gate', 'Gate Arp', 50, { min: 0, max: 100 }),
  b('voiceSpread', 'Voice Spread', 'Dispersión', 1),
];

export const PRO008_PARAM_LOOKUP = new Map(PRO008_PARAM_SPECS.map((sp) => [sp.key, sp]));
