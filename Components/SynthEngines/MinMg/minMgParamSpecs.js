/**
 * ABDShared — Components/SynthEngines/MinMg/minMgParamSpecs.js
 * Parameter specifications & hardware legends for Minimoog Model D + modern extensions.
 * Strictly < 120 lines.
 */

const mk = (id, label, labelEs, section, min, max, def, opts = {}) => ({
  id, key: id, label, labelEs, section, min, max, defaultValue: def,
  step: opts.step ?? (opts.intStep ? 1 : 0.01),
  unit: opts.unit || '', log: Boolean(opts.log), bipolar: Boolean(opts.bipolar),
  kind: opts.kind || (opts.isSwitch ? 'rocker' : 'knob'),
  rockerColor: opts.rockerColor || 'ivory',
  row: opts.row ?? 0,
  big: Boolean(opts.big),
  choices: opts.choices || null,
  compact: Boolean(opts.compact),
});

export const MINMG_RANGES = Object.freeze([
  { value: -36, label: 'LO' },
  { value: -24, label: "32'" },
  { value: -12, label: "16'" },
  { value: 0,   label: "8'" },
  { value: 12,  label: "4'" },
  { value: 24,  label: "2'" },
]);

export const MINMG_WAVES = Object.freeze([
  { value: 0, label: 'Saw', glyph: '<svg viewBox="0 0 20 12" width="15" height="9" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 10 L18 2 V10"/></svg>' },
  { value: 1, label: 'Tri', glyph: '<svg viewBox="0 0 20 12" width="15" height="9" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 10 L10 2 L18 10"/></svg>' },
  { value: 2, label: 'Pulse', glyph: '<svg viewBox="0 0 20 12" width="15" height="9" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 10 V2 H10 V10 H18"/></svg>' },
]);

export const MINMG_PARAM_SPECS = Object.freeze([
  // 1. CONTROLLERS (Left)
  mk('osc1Fine', 'Tune', 'Afinación', 'controllers', -1, 1, 0, { bipolar: true, row: 0 }),
  mk('glide', 'Glide', 'Glide', 'controllers', 0, 1, 0, { unit: 's', row: 1 }),
  mk('modMix', 'Mod Mix', 'Mezcla Mod', 'controllers', 0, 1, 0, { row: 1 }),
  mk('glideEnabled', 'Glide', 'Glide', 'controllers', 0, 1, 0, { isSwitch: true, rockerColor: 'ivory', row: 2 }),

  // 2. OSCILLATOR BANK (3 rows: Osc 1, Osc 2, Osc 3)
  mk('osc1Coarse', 'Range', 'Rango', 'oscillators', -36, 24, 0, { step: 12, intStep: true, kind: 'range', choices: MINMG_RANGES, compact: true, row: 0 }),
  mk('pulseWidth', 'Pulse W', 'Pulso', 'oscillators', 0.05, 0.95, 0.5, { row: 0 }),
  mk('osc1Wave', 'Waveform', 'Onda', 'oscillators', 0, 2, 0, { step: 1, intStep: true, kind: 'wave', choices: MINMG_WAVES, compact: true, row: 0 }),

  mk('osc2Coarse', 'Range', 'Rango', 'oscillators', -36, 24, -12, { step: 12, intStep: true, kind: 'range', choices: MINMG_RANGES, compact: true, row: 1 }),
  mk('osc2Fine', 'Frequency', 'Frec. Osc2', 'oscillators', -1, 1, 0, { bipolar: true, big: true, row: 1 }),
  mk('osc2Wave', 'Waveform', 'Onda', 'oscillators', 0, 2, 1, { step: 1, intStep: true, kind: 'wave', choices: MINMG_WAVES, compact: true, row: 1 }),

  mk('osc3Coarse', 'Range', 'Rango', 'oscillators', -36, 24, -24, { step: 12, intStep: true, kind: 'range', choices: MINMG_RANGES, compact: true, row: 2 }),
  mk('osc3Fine', 'Frequency', 'Frec. Osc3', 'oscillators', -1, 1, 0, { bipolar: true, big: true, row: 2 }),
  mk('osc3Wave', 'Waveform', 'Onda', 'oscillators', 0, 2, 0, { step: 1, intStep: true, kind: 'wave', choices: MINMG_WAVES, compact: true, row: 2 }),

  // 3. MIXER (each channel has level knob + blue ON/OFF rocker switch)
  mk('osc1Level', 'Osc 1', 'Osc 1', 'mixer', 0, 1.5, 1.0, { kind: 'mix', row: 0 }),
  mk('osc2Level', 'Osc 2', 'Osc 2', 'mixer', 0, 1.5, 0.85, { kind: 'mix', row: 1 }),
  mk('osc3Level', 'Osc 3', 'Osc 3', 'mixer', 0, 1.5, 0.5, { kind: 'mix', row: 2 }),
  mk('noise', 'Noise', 'Ruido', 'mixer', 0, 1, 0.25, { kind: 'mix', row: 3 }),

  // 4. MODIFIERS (Row 0: Filter, Row 1: Filter Contour, Row 2: Loudness Contour + Decay Switch)
  mk('cutoff', 'Cutoff', 'Corte VCF', 'modifiers', 30, 20000, 2400, { log: true, unit: 'Hz', big: true, row: 0 }),
  mk('resonance', 'Emphasis', 'Resonancia', 'modifiers', 0, 1, 0.25, { row: 0 }),
  mk('envDepth', 'Contour', 'Contorno', 'modifiers', 0, 1, 0.55, { row: 0 }),

  mk('filterAttack', 'F. Attack', 'Ataq. VCF', 'modifiers', 0.001, 2, 0.002, { log: true, unit: 's', row: 1 }),
  mk('filterDecay', 'F. Decay', 'Dec. VCF', 'modifiers', 0.001, 4, 0.42, { log: true, unit: 's', row: 1 }),
  mk('filterSustain', 'F. Sustain', 'Sost. VCF', 'modifiers', 0, 1, 0.35, { row: 1 }),

  mk('ampAttack', 'L. Attack', 'Ataq. VCA', 'modifiers', 0.001, 2, 0.004, { log: true, unit: 's', row: 2 }),
  mk('ampDecay', 'L. Decay', 'Dec. VCA', 'modifiers', 0.001, 4, 0.35, { log: true, unit: 's', row: 2 }),
  mk('ampSustain', 'L. Sustain', 'Sost. VCA', 'modifiers', 0, 1, 0.72, { row: 2 }),
  mk('decay', 'Decay', 'Decay', 'modifiers', 0, 1, 0, { isSwitch: true, rockerColor: 'ivory', row: 2 }),

  // 5. OUTPUT
  mk('level', 'Volume', 'Volumen', 'output', 0, 1.5, 0.8, { big: true, row: 0 }),
  mk('pan', 'Pan', 'Panorama', 'output', -1, 1, 0, { bipolar: true, row: 1 }),

  // 6. EXTENDED MODERN STRIP (Controls beyond original 1971 front panel)
  mk('pitchBendRange', 'Bend Range', 'Rango Bend', 'extended', 0, 12, 8.07, { step: 1, unit: 'st', row: 0 }),
  mk('keyTrack', 'Key Track', 'Seg. Tecl', 'extended', 0, 1, 0.5, { row: 0 }),
  mk('filterRelease', 'F. Release', 'Rel. VCF', 'extended', 0.001, 4, 0.35, { log: true, unit: 's', row: 0 }),
  mk('ampRelease', 'L. Release', 'Rel. VCA', 'extended', 0.001, 4, 0.28, { log: true, unit: 's', row: 0 }),
]);
