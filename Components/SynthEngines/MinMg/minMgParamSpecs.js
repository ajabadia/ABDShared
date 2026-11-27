/**
 * ABDShared — Components/SynthEngines/MinMg/minMgParamSpecs.js
 * Parameter specifications for the authentic 5 sections of Minimoog Model D.
 * Strictly < 200 lines.
 */

const mk = (id, label, labelEs, section, min, max, def, opts = {}) => ({
  id, key: id, label, labelEs, section, min, max, defaultValue: def,
  step: opts.step ?? (opts.intStep ? 1 : 0.01),
  unit: opts.unit || '', log: Boolean(opts.log), bipolar: Boolean(opts.bipolar), isSwitch: Boolean(opts.isSwitch),
});

export const MINMG_PARAM_SPECS = Object.freeze([
  // 1. CONTROLLERS
  mk('tune', 'Tune', 'Afinación', 'controllers', -12, 12, 0, { step: 1, bipolar: true, unit: 'st' }),
  mk('glide', 'Glide', 'Glide', 'controllers', 0, 1, 0, { unit: 's' }),
  mk('modMix', 'Mod Mix', 'Mezcla Mod', 'controllers', 0, 1, 0),
  mk('glideEnabled', 'Glide Switch', 'Conmut. Glide', 'controllers', 0, 1, 0, { isSwitch: true }),

  // 2. OSCILLATOR BANK
  mk('osc1Coarse', 'Osc1 Range', 'Rango Osc1', 'oscillators', -24, 24, 0, { step: 12, intStep: true }),
  mk('osc1Wave', 'Osc1 Wave', 'Onda Osc1', 'oscillators', 0, 2, 0, { step: 1, intStep: true }),
  mk('osc2Coarse', 'Osc2 Range', 'Rango Osc2', 'oscillators', -24, 24, -12, { step: 12, intStep: true }),
  mk('osc2Fine', 'Osc2 Fine', 'Afin. Osc2', 'oscillators', -1, 1, 0, { bipolar: true }),
  mk('osc2Wave', 'Osc2 Wave', 'Onda Osc2', 'oscillators', 0, 2, 1, { step: 1, intStep: true }),
  mk('osc3Coarse', 'Osc3 Range', 'Rango Osc3', 'oscillators', -24, 24, -24, { step: 12, intStep: true }),
  mk('osc3Fine', 'Osc3 Fine', 'Afin. Osc3', 'oscillators', -1, 1, 0, { bipolar: true }),
  mk('osc3Wave', 'Osc3 Wave', 'Onda Osc3', 'oscillators', 0, 2, 0, { step: 1, intStep: true }),
  mk('pulseWidth', 'Pulse Width', 'Ancho Pulso', 'oscillators', 0.05, 0.95, 0.5),

  // 3. MIXER
  mk('osc1Level', 'Osc 1 Vol', 'Vol Osc 1', 'mixer', 0, 1.5, 1.0),
  mk('osc2Level', 'Osc 2 Vol', 'Vol Osc 2', 'mixer', 0, 1.5, 0.85),
  mk('osc3Level', 'Osc 3 Vol', 'Vol Osc 3', 'mixer', 0, 1.5, 0.5),
  mk('noise', 'Noise Vol', 'Vol Ruido', 'mixer', 0, 1, 0.25),

  // 4. MODIFIERS (VCF + Envelopes)
  mk('cutoff', 'Cutoff', 'Corte VCF', 'modifiers', 30, 20000, 2400, { log: true, unit: 'Hz' }),
  mk('resonance', 'Emphasis', 'Resonancia', 'modifiers', 0, 1, 0.25),
  mk('envDepth', 'Contour', 'Contorno VCF', 'modifiers', 0, 1, 0.55),
  mk('keyTrack', 'Key Track', 'Seg. Teclado', 'modifiers', 0, 1, 0.5),
  mk('filterAttack', 'VCF Attack', 'Ataque VCF', 'modifiers', 0.001, 2, 0.002, { log: true, unit: 's' }),
  mk('filterDecay', 'VCF Decay', 'Decaim. VCF', 'modifiers', 0.001, 4, 0.42, { log: true, unit: 's' }),
  mk('filterSustain', 'VCF Sustain', 'Sostén VCF', 'modifiers', 0, 1, 0.35),
  mk('ampAttack', 'VCA Attack', 'Ataque VCA', 'modifiers', 0.001, 2, 0.004, { log: true, unit: 's' }),
  mk('ampDecay', 'VCA Decay', 'Decaim. VCA', 'modifiers', 0.001, 4, 0.35, { log: true, unit: 's' }),
  mk('ampSustain', 'VCA Sustain', 'Sostén VCA', 'modifiers', 0, 1, 0.72),
  mk('decay', 'Decay Switch', 'Conmut. Decay', 'modifiers', 0, 1, 0, { isSwitch: true }),

  // 5. OUTPUT
  mk('level', 'Master Volume', 'Volumen Principal', 'output', 0, 1.5, 0.8),
  mk('pan', 'Pan', 'Panorama', 'output', -1, 1, 0, { bipolar: true }),
]);
