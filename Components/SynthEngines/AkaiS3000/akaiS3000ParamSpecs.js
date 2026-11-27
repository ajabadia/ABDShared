/**
 * ABDShared — Components/SynthEngines/AkaiS3000/akaiS3000ParamSpecs.js
 * Parameter specifications for the Akai S3000 / S3000XL / S3200 stereo sampler family.
 * Clean-room SSOT: Wire(host CC/NRPN) <-> Normalizado 0..1 <-> Dominio DSP C++.
 * Strictly < 120 lines.
 */

import { findParameterById, getParameterSpec } from '../../../Contracts/parameterSpecCatalog.js';

const S3K_SPEC = getParameterSpec('akai_s3k_synth');
export const getS3KSpecMeta = (id) => findParameterById(S3K_SPEC, id);

const mk = (id, label, labelEs, section, min, max, def, opts = {}) => ({
  id, key: id, label, labelEs, section, min, max, defaultValue: def,
  step: opts.step ?? (opts.intStep ? 1 : 0.1),
  unit: opts.unit || '', log: Boolean(opts.log), bipolar: Boolean(opts.bipolar),
  isSwitch: Boolean(opts.isSwitch), choices: opts.choices || null,
});

export const AKAI_S3K_PARAM_SPECS = Object.freeze([
  // 1. PROGRAM & TUNING
  mk('programTune', 'Program Tune', 'Afinación', 'tuning', -50, 50, 0, { step: 1, intStep: true, bipolar: true, unit: 'ct' }),
  mk('pitchBendRange', 'Pitch Bend', 'Rango Bend', 'tuning', 0, 24, 2, { step: 1, intStep: true, unit: 'st' }),
  mk('polyphony', 'Polyphony', 'Polifonía', 'tuning', 0, 31, 31, { step: 1, intStep: true }),
  mk('outputPort', 'Output Port', 'Salida Física', 'output', 0, 10, 0, { step: 1, intStep: true, choices: ['ALL', 'OUT1', 'OUT2', 'OUT3', 'OUT4', 'OUT5', 'OUT6', 'OUT7', 'OUT8', 'LEFT', 'RIGHT'] }),

  // 2. FILTERS (Dual Filter Section — Resonant Lowpass & Multi-mode IB304F)
  mk('filter1Cutoff', 'Filter 1 Cutoff', 'Corte Filtro 1', 'filter', 0, 99, 70, { step: 1, intStep: true }),
  mk('filter1Resonance', 'Filter 1 Reso', 'Reso. Filtro 1', 'filter', 0, 99, 25, { step: 1, intStep: true }),
  mk('filter1KeyTrack', 'Filter 1 KeyTrack', 'Seg. Teclado 1', 'filter', 0, 100, 100, { step: 1, intStep: true, unit: '%' }),
  mk('filter2Cutoff', 'Filter 2 Cutoff', 'Corte Filtro 2', 'filter', 0, 99, 70, { step: 1, intStep: true }),
  mk('filter2Resonance', 'Filter 2 Reso', 'Reso. Filtro 2', 'filter', 0, 99, 25, { step: 1, intStep: true }),

  // 3. ENVELOPE 1 (Amp TVA)
  mk('env1Attack', 'Amp Attack', 'Ataque TVA', 'env1', 0, 99, 5, { step: 1, intStep: true }),
  mk('env1Decay', 'Amp Decay', 'Decaim. TVA', 'env1', 0, 99, 35, { step: 1, intStep: true }),
  mk('env1Sustain', 'Amp Sustain', 'Sostén TVA', 'env1', 0, 99, 80, { step: 1, intStep: true }),
  mk('env1Release', 'Amp Release', 'Relevo TVA', 'env1', 0, 99, 30, { step: 1, intStep: true }),

  // 4. ENVELOPE 2 (Filter TVF / Mod)
  mk('env2Attack', 'Filter Attack', 'Ataque TVF', 'env2', 0, 99, 5, { step: 1, intStep: true }),
  mk('env2Decay', 'Filter Decay', 'Decaim. TVF', 'env2', 0, 99, 35, { step: 1, intStep: true }),
  mk('env2Sustain', 'Filter Sustain', 'Sostén TVF', 'env2', 0, 99, 60, { step: 1, intStep: true }),
  mk('env2Release', 'Filter Release', 'Relevo TVF', 'env2', 0, 99, 30, { step: 1, intStep: true }),

  // 5. ENVELOPE 3 (Aux / Pitch)
  mk('env3Attack', 'Aux Attack', 'Ataque Aux', 'env3', 0, 99, 5, { step: 1, intStep: true }),
  mk('env3Decay', 'Aux Decay', 'Decaim. Aux', 'env3', 0, 99, 35, { step: 1, intStep: true }),
  mk('env3Sustain', 'Aux Sustain', 'Sostén Aux', 'env3', 0, 99, 60, { step: 1, intStep: true }),
  mk('env3Release', 'Aux Release', 'Relevo Aux', 'env3', 0, 99, 30, { step: 1, intStep: true }),

  // 6. LFO MODULATION
  mk('lfo1Shape', 'LFO 1 Shape', 'Forma LFO 1', 'lfo', 0, 3, 0, { step: 1, intStep: true, choices: ['Sine', 'Tri', 'Saw', 'Sq'] }),
  mk('lfo1Rate', 'LFO 1 Rate', 'Tasa LFO 1', 'lfo', 0, 99, 30, { step: 1, intStep: true }),
  mk('lfo1Depth', 'LFO 1 Depth', 'Prof. LFO 1', 'lfo', 0, 99, 0, { step: 1, intStep: true }),
  mk('lfo1Delay', 'LFO 1 Delay', 'Retardo LFO 1', 'lfo', 0, 99, 0, { step: 1, intStep: true }),
  mk('lfo2Rate', 'LFO 2 Rate', 'Tasa LFO 2', 'lfo', 0, 99, 30, { step: 1, intStep: true }),
  mk('lfo2Depth', 'LFO 2 Depth', 'Prof. LFO 2', 'lfo', 0, 99, 0, { step: 1, intStep: true }),

  // 7. EFFECTS & SENDS (EB16 Multi-FX)
  mk('fx1Send', 'Reverb Send', 'Envío Reverb', 'effects', 0, 100, 0, { step: 1, intStep: true, unit: '%' }),
  mk('fx2Send', 'Chorus Send', 'Envío Chorus', 'effects', 0, 100, 0, { step: 1, intStep: true, unit: '%' }),
  mk('modWheelDepth', 'Mod Wheel', 'Rueda Mod.', 'performance', 0, 99, 0, { step: 1, intStep: true }),
  mk('aftertouchDepth', 'Aftertouch', 'Aftertouch', 'performance', 0, 99, 0, { step: 1, intStep: true }),

  // 8. MASTER
  mk('masterLevel', 'Master Level', 'Nivel Master', 'master', 0, 127, 100, { step: 1, intStep: true }),
  mk('masterPan', 'Master Pan', 'Panorama', 'master', 0, 127, 64, { step: 1, intStep: true, bipolar: true }),
]);

export const AKAI_S3K_PARAM_LOOKUP = Object.freeze(
  new Map(AKAI_S3K_PARAM_SPECS.map((spec) => [spec.id, spec]))
);
