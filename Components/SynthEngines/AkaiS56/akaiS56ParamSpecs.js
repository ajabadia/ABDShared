/**
 * ABDShared — Components/SynthEngines/AkaiS56/akaiS56ParamSpecs.js
 * Parameter specifications for the Akai S5000 / S6000 hardware-modeled sampler.
 * Capa aseptica: Wire(host CC/NRPN) <-> Normalizado 0..1 <-> Dominio fisico DSP.
 * El contrato CDD es la SSOT; aqui solo se exponen los helpers puros.
 * Strictly < 200 lines.
 */

import { findParameterById, getParameterSpec } from '../../../Contracts/parameterSpecCatalog.js';

const S56_SPEC = getParameterSpec('akai_s56_synth');
const metaFor = (id) => findParameterById(S56_SPEC, id);

const mk = (id, label, labelEs, section, min, max, def, opts = {}) => ({
  id, key: id, label, labelEs, section, min, max, defaultValue: def,
  step: opts.step ?? (opts.intStep ? 1 : 0.1),
  unit: opts.unit || '', log: Boolean(opts.log), bipolar: Boolean(opts.bipolar),
  isSwitch: Boolean(opts.isSwitch), choices: opts.choices || null,
});

export const AKAI_S56_PARAM_SPECS = Object.freeze([
  // 1. ZONE & PLAYBACK
  mk('rootNote', 'Root Note', 'Nota Raíz', 'zone', 21, 127, 60, { step: 1, intStep: true, unit: 'midi' }),
  mk('tuneFine', 'Fine Tune', 'Afinación Fina', 'zone', 0, 127, 64, { step: 1, intStep: true, bipolar: true, unit: 'ct' }),
  mk('playbackMode', 'Playback Mode', 'Modo Reprod.', 'zone', 0, 2, 1, { step: 1, intStep: true, choices: ['One-Shot', 'Fwd Loop', 'Fwd Until Rel'] }),
  mk('pitchBend', 'Pitch Bend', 'Inflexión Tono', 'zone', 0, 127, 64, { step: 1, intStep: true, bipolar: true, unit: 'st' }),

  // 2. MULTI-MODE FILTER
  mk('filterType', 'Filter Type', 'Tipo Filtro', 'filter', 0, 2, 0, { step: 1, intStep: true, choices: ['LPF 24dB', 'HPF 24dB', 'BPF 12dB'] }),
  mk('cutoffFreq', 'Cutoff Freq', 'Corte Frec.', 'filter', 0, 100, 70, { unit: '%' }),
  mk('resonance', 'Resonance', 'Resonancia', 'filter', 0, 100, 25, { unit: '%' }),
  mk('filterKeyTrack', 'Key Track', 'Seg. Teclado', 'filter', 0, 100, 100, { unit: '%' }),

  // 3. AMP ENVELOPE
  mk('ampAttack', 'Amp Attack', 'Ataque Amp', 'ampEnv', 0, 100, 5, { unit: '%' }),
  mk('ampDecay', 'Amp Decay', 'Decaim. Amp', 'ampEnv', 0, 100, 35, { unit: '%' }),
  mk('ampSustain', 'Amp Sustain', 'Sostén Amp', 'ampEnv', 0, 100, 80, { unit: '%' }),
  mk('ampRelease', 'Amp Release', 'Relevo Amp', 'ampEnv', 0, 100, 30, { unit: '%' }),

  // 4. FILTER ENVELOPE
  mk('filtAttack', 'Filt Attack', 'Ataque Filt', 'filtEnv', 0, 100, 5, { unit: '%' }),
  mk('filtDecay', 'Filt Decay', 'Decaim. Filt', 'filtEnv', 0, 100, 35, { unit: '%' }),
  mk('filtSustain', 'Filt Sustain', 'Sostén Filt', 'filtEnv', 0, 100, 50, { unit: '%' }),
  mk('filtRelease', 'Filt Release', 'Relevo Filt', 'filtEnv', 0, 100, 30, { unit: '%' }),

  // 5. AUX ENVELOPE
  mk('auxAttack', 'Aux Attack', 'Ataque Aux', 'auxEnv', 0, 100, 5, { unit: '%' }),
  mk('auxDecay', 'Aux Decay', 'Decaim. Aux', 'auxEnv', 0, 100, 35, { unit: '%' }),
  mk('auxSustain', 'Aux Sustain', 'Sostén Aux', 'auxEnv', 0, 100, 50, { unit: '%' }),
  mk('auxRelease', 'Aux Release', 'Relevo Aux', 'auxEnv', 0, 100, 30, { unit: '%' }),

  // 6. LFO 1
  mk('lfo1Rate', 'LFO 1 Rate', 'Tasa LFO 1', 'lfo1', 0, 100, 30, { unit: '%' }),
  mk('lfo1Depth', 'LFO 1 Depth', 'Prof. LFO 1', 'lfo1', 0, 100, 0, { unit: '%' }),
  mk('lfo1Delay', 'LFO 1 Delay', 'Retardo LFO 1', 'lfo1', 0, 100, 0, { unit: '%' }),
  mk('lfo1Sync', 'LFO 1 Sync', 'Sincro LFO 1', 'lfo1', 0, 1, 0, { isSwitch: true }),
  mk('lfo1Retrigger', 'LFO 1 Retrig', 'Re-disparo LFO 1', 'lfo1', 0, 1, 0, { isSwitch: true }),

  // 7. LFO 2
  mk('lfo2Rate', 'LFO 2 Rate', 'Tasa LFO 2', 'lfo2', 0, 100, 30, { unit: '%' }),
  mk('lfo2Depth', 'LFO 2 Depth', 'Prof. LFO 2', 'lfo2', 0, 100, 0, { unit: '%' }),
  mk('lfo2Delay', 'LFO 2 Delay', 'Retardo LFO 2', 'lfo2', 0, 100, 0, { unit: '%' }),
  mk('lfo2Sync', 'LFO 2 Sync', 'Sincro LFO 2', 'lfo2', 0, 1, 0, { isSwitch: true }),
  mk('lfo2Retrigger', 'LFO 2 Retrig', 'Re-disparo LFO 2', 'lfo2', 0, 1, 0, { isSwitch: true }),

  // 8. EFFECTS & OUTPUT
  mk('reverbType', 'Reverb Type', 'Tipo Reverb', 'fx', 0, 10, 2, { step: 1, intStep: true, choices: ['Tight Room', 'Small Room', 'Live Room', 'Large Room', 'Small Hall', 'Large Hall', 'Bright Hall', 'Distant Hall', 'Long Hall', 'Rattle Hall', 'Space Hall'] }),
  mk('reverbDecay', 'Reverb Decay', 'Decaim. Rev', 'fx', 0, 100, 50, { unit: '%' }),
  mk('reverbLevel', 'Reverb Level', 'Nivel Rev', 'fx', 0, 100, 0, { unit: '%' }),
  mk('delayTime', 'Delay Time', 'Tiempo Eco', 'fx', 0, 100, 35, { unit: '%' }),
  mk('delayFeedback', 'Delay Feedb.', 'Retroalim. Eco', 'fx', 0, 100, 30, { unit: '%' }),
  mk('chorusRate', 'Chorus Rate', 'Tasa Chorus', 'fx', 0, 100, 30, { unit: '%' }),
  mk('chorusDepth', 'Chorus Depth', 'Prof. Chorus', 'fx', 0, 100, 25, { unit: '%' }),
  mk('fx1Send', 'FX1 Send', 'Envío FX1', 'fx', 0, 100, 0, { unit: '%' }),
  mk('fx2Send', 'FX2 Send', 'Envío FX2', 'fx', 0, 100, 0, { unit: '%' }),
  mk('level', 'Master Level', 'Nivel Salida', 'fx', 0, 1, 1.0, { unit: '%' }),
  mk('pan', 'Pan', 'Panorama', 'fx', -1, 1, 0, { bipolar: true }),
]);

export const AKAI_S56_PARAM_LOOKUP = new Map(AKAI_S56_PARAM_SPECS.map((p) => [p.key, p]));

// Capa aséptica. El CDD manda: Wire(host) <-> Normalizado [0..1] <-> Dominio DSP.
const wireBounds = (m) => ({ lo: m.wireMin ?? m.min ?? 0, hi: m.wireMax ?? m.max ?? 127 });
const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

export function akaiWireToNorm(id, rawWire) {
  const m = metaFor(id) || AKAI_S56_PARAM_LOOKUP.get(id);
  if (!m) return 0;
  const { lo, hi } = wireBounds(m);
  const w = Math.max(lo, Math.min(hi, Number.isFinite(rawWire) ? rawWire : lo));
  if (m.type === 'choice' || m.type === 'boolean' || m.isSwitch) {
    return m.max <= 1 ? (w >= (m.wireZeroCenter ?? 64) ? 1 : 0) : clamp01((w - lo) / (hi - lo || 1));
  }
  const zc = m.wireZeroCenter;
  if (zc !== undefined && m.wireCodec === 'Bipolar' || zc !== undefined && m.type === 'bipolar') {
    if (w === zc) return 0.5;
    return w > zc ? 0.5 + 0.5 * ((w - zc) / (hi - zc || 1)) : 0.5 * ((w - lo) / (zc - lo || 1));
  }
  return clamp01((w - lo) / (hi - lo || 1));
}

export function akaiNormToWire(id, value) {
  const m = metaFor(id) || AKAI_S56_PARAM_LOOKUP.get(id);
  if (!m) return Math.round(value);
  const { lo, hi } = wireBounds(m);
  const n = clamp01(value);
  if (m.type === 'choice' || m.type === 'boolean' || m.isSwitch) {
    return m.max <= 1 ? (n >= 0.5 ? (m.wireZeroCenter ?? 64) : lo) : Math.round(lo + n * (hi - lo));
  }
  const zc = m.wireZeroCenter;
  if (zc !== undefined && (m.wireCodec === 'Bipolar' || m.type === 'bipolar')) {
    if (Math.abs(n - 0.5) < 1e-6) return zc;
    return n > 0.5 ? Math.round(zc + (n - 0.5) * 2 * (hi - zc)) : Math.round(lo + n * 2 * (zc - lo));
  }
  return Math.round(lo + n * (hi - lo));
}

export function akaiNormToPhysicalDomain(id, value) {
  const m = metaFor(id) || AKAI_S56_PARAM_LOOKUP.get(id);
  if (!m) return value;
  const n = clamp01(value);
  if (m.type === 'choice' || m.type === 'boolean' || m.isSwitch) return Math.round(n * (m.max ?? 1));
  const dMin = m.domainMin ?? m.min ?? 0;
  const dMax = m.domainMax ?? m.max ?? 1;
  switch (m.curve) {
    case 'Exp': return (m.curveP0 ?? dMin) * Math.exp(n * (m.curveP1 ?? Math.log(dMax / dMin || 1)));
    case 'Pow': return dMin + n * n * (dMax - dMin);
    case 'SymBipolar': return dMin + n * (dMax - dMin);
    case 'PiecewiseLinear': return dMin + n * (dMax - dMin);
    default: return dMin + n * (dMax - dMin);
  }
}
