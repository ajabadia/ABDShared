/**
 * ABDShared — MicroTuning/microTuningContract.js
 * 12-note micro-tuning contract & historical temperament presets (cents vs 12-TET).
 * Strictly < 90 lines.
 */

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const MICRO_TUNING_PRESETS = [
  { id: '12tet', label: '12-TET', cents: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'meantone', label: 'Quarter-Comma Meantone', cents: [0, -24.7, -7.7, 10.5, -13.2, 3.2, -21.7, -3.2, -27.7, -10.5, 7.7, -17.7] },
  { id: 'pythagorean', label: 'Pythagorean', cents: [0, -10.5, 4.2, -6.7, 8.2, -2.2, -12.7, 2.2, -8.2, 6.7, -4.2, 10.5] },
  { id: 'werckmeister', label: 'Werckmeister III', cents: [0, -10.5, -8.2, -6.7, -10.5, -2.2, -12.7, -4.2, -8.2, -12.7, -4.2, -8.2] },
  { id: 'just-c', label: 'Just Intonation (C)', cents: [0, 11.7, 3.9, 15.6, -13.7, -2.0, -9.8, 2.0, 13.7, -15.6, 17.6, -11.7] },
  { id: 'kirnberger', label: 'Kirnberger III', cents: [0, -10.0, -7.0, 3.9, -13.7, 3.4, -12.3, -3.4, -10.0, -7.0, -3.4, -10.3] },
  { id: 'vallotti', label: 'Vallotti', cents: [0, -5.9, -3.9, -2.0, -7.8, 2.0, -7.8, -2.0, -3.9, -5.9, 0, -9.8] },
];

export function normalizeCents12(input) {
  const src = Array.isArray(input) ? input : (Array.isArray(input?.cents) ? input.cents : []);
  const out = new Array(12);
  for (let i = 0; i < 12; i += 1) {
    const n = Number(src[i]);
    out[i] = Number.isFinite(n) ? Math.round(Math.max(-100, Math.min(100, n)) * 10) / 10 : 0;
  }
  return out;
}

export function matchTuningPreset(cents, tolerance = 0.25) {
  const c = normalizeCents12(cents);
  const hit = MICRO_TUNING_PRESETS.find((p) => p.cents.every((v, i) => Math.abs(v - c[i]) <= tolerance));
  return hit ? hit.id : null;
}

export function getTuningPreset(id) {
  return MICRO_TUNING_PRESETS.find((p) => p.id === id) || MICRO_TUNING_PRESETS[0];
}

export function formatCents(value) {
  const n = Number(value) || 0;
  const rounded = Math.round(n * 10) / 10;
  const sign = rounded > 0 ? '+' : '';
  const text = Number.isInteger(rounded) ? rounded.toFixed(1) : rounded.toFixed(1);
  return `${sign}${text} c`;
}
