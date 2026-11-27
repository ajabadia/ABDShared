/**
 * ABDShared — Components/SynthEngines/AkaiS950/akaiS950ParamSpecs.js
 * Parameter specifications for the Akai S900 / S950 hardware-modeled sampler.
 * Clean-room SSOT: Wire(host CC/NRPN) <-> Normalizado 0..1 <-> Dominio DSP C++.
 * Strictly < 200 lines.
 */

import { findParameterById, getParameterSpec } from '../../../Contracts/parameterSpecCatalog.js';

const S950_SPEC = getParameterSpec('akai_s950_synth');
export const getS950SpecMeta = (id) => findParameterById(S950_SPEC, id);

const mk = (id, label, labelEs, section, min, max, def, opts = {}) => ({
  id, key: id, label, labelEs, section, min, max, defaultValue: def,
  step: opts.step ?? (opts.intStep ? 1 : 0.1),
  unit: opts.unit || '', log: Boolean(opts.log), bipolar: Boolean(opts.bipolar),
  isSwitch: Boolean(opts.isSwitch), choices: opts.choices || null,
});

export const AKAI_S950_PARAM_SPECS = Object.freeze([
  // 1. ZONING & SAMPLE PLAYBACK
  mk('lowKey', 'Low Key', 'Tecla Mín.', 'zone', 0, 127, 0, { step: 1, intStep: true, unit: 'midi' }),
  mk('highKey', 'High Key', 'Tecla Máx.', 'zone', 0, 127, 127, { step: 1, intStep: true, unit: 'midi' }),
  mk('velocitySwitch', 'Vel Switch', 'Conmut. Vel.', 'zone', 1, 128, 128, { step: 1, intStep: true }),
  mk('outputPort', 'Output Port', 'Salida Física', 'zone', 0, 10, 0, { step: 1, intStep: true, choices: ['ALL', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'L', 'R'] }),
  mk('oneShot', 'One Shot', 'Disparo Único', 'zone', 0, 1, 0, { isSwitch: true }),

  // 2. VCF ANALOG FILTER (MF6CN-50 Butterworth 6-Pole)
  mk('softFilter', 'VCF Cutoff', 'Corte VCF', 'filter', 0, 99, 70, { step: 1, intStep: true }),
  mk('resonance', 'Resonance', 'Resonancia', 'filter', 0, 99, 0, { step: 1, intStep: true }),
  mk('vcfAmount', 'VCF Env Depth', 'Prof. Env VCF', 'filter', -50, 50, 0, { step: 1, intStep: true, bipolar: true }),
  mk('keyToFilter', 'Key Tracking', 'Seg. Teclado', 'filter', 0, 99, 50, { step: 1, intStep: true }),
  mk('velToFilter', 'Vel to Filter', 'Vel a Filtro', 'filter', 0, 99, 0, { step: 1, intStep: true }),

  // 3. VCF ENVELOPE
  mk('vcfAttack', 'VCF Attack', 'Ataque VCF', 'vcfEnv', 0, 99, 10, { step: 1, intStep: true }),
  mk('vcfDecay', 'VCF Decay', 'Decaim. VCF', 'vcfEnv', 0, 99, 30, { step: 1, intStep: true }),
  mk('vcfSustain', 'VCF Sustain', 'Sostén VCF', 'vcfEnv', 0, 99, 60, { step: 1, intStep: true }),
  mk('vcfRelease', 'VCF Release', 'Relevo VCF', 'vcfEnv', 0, 99, 20, { step: 1, intStep: true }),

  // 4. VCA ENVELOPE
  mk('vcaAttack', 'VCA Attack', 'Ataque VCA', 'vcaEnv', 0, 99, 10, { step: 1, intStep: true }),
  mk('vcaDecay', 'VCA Decay', 'Decaim. VCA', 'vcaEnv', 0, 99, 30, { step: 1, intStep: true }),
  mk('vcaSustain', 'VCA Sustain', 'Sostén VCA', 'vcaEnv', 0, 99, 80, { step: 1, intStep: true }),
  mk('vcaRelease', 'VCA Release', 'Relevo VCA', 'vcaEnv', 0, 99, 20, { step: 1, intStep: true }),
  mk('velToLoudness', 'Vel to Level', 'Vel a Volumen', 'vcaEnv', 0, 99, 20, { step: 1, intStep: true }),

  // 5. TUNING & PITCH WARP
  mk('softTranspose', 'Transpose', 'Transposición', 'tuning', -50, 50, 0, { step: 1, intStep: true, bipolar: true, unit: 'st' }),
  mk('softFine', 'Fine Tune', 'Afinación Fina', 'tuning', 0, 255, 0, { step: 1, intStep: true, unit: 'ct' }),
  mk('warpDepth', 'Warp Depth', 'Prof. Warp', 'tuning', -50, 50, 0, { step: 1, intStep: true, bipolar: true }),
  mk('warpTime', 'Warp Time', 'Tiempo Warp', 'tuning', 0, 99, 0, { step: 1, intStep: true }),
  mk('constantPitch', 'Constant Pitch', 'Tono Fijo', 'tuning', 0, 1, 0, { isSwitch: true }),

  // 6. LFO MODULATION
  mk('lfoRate', 'LFO Rate', 'Tasa LFO', 'lfo', 0, 99, 30, { step: 1, intStep: true }),
  mk('lfoDepth', 'LFO Depth', 'Prof. LFO', 'lfo', 0, 99, 0, { step: 1, intStep: true }),
  mk('lfoDelay', 'LFO Delay', 'Retardo LFO', 'lfo', 0, 99, 0, { step: 1, intStep: true }),
  mk('lfoShape', 'LFO Shape', 'Forma LFO', 'lfo', 0, 3, 0, { step: 1, intStep: true, choices: ['Sine', 'Tri', 'Saw', 'Sq'] }),
  mk('lfoDesync', 'LFO Desync', 'Desync LFO', 'lfo', 0, 1, 0, { isSwitch: true }),

  // 7. MASTER & OUTPUT
  mk('level', 'Master Level', 'Nivel Master', 'master', 0, 127, 100, { step: 1, intStep: true }),
  mk('pan', 'Master Pan', 'Panorama', 'master', 0, 127, 64, { step: 1, intStep: true, bipolar: true }),
]);

export const AKAI_S950_PARAM_LOOKUP = new Map(AKAI_S950_PARAM_SPECS.map((s) => [s.id, s]));
