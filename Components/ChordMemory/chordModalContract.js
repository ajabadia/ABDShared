/**
 * ABDShared — ChordMemory/chordModalContract.js
 * Canonical 12 root keys, 12 chord types & Poly Chord per-key mapping contract.
 * Strictly < 70 lines.
 */

export const CHORD_ROOT_KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const CHORD_TYPES = [
  { id: 0, label: 'Memory', short: 'Mem', intervals: [0] },
  { id: 1, label: 'Major', short: 'Maj', intervals: [0, 4, 7] },
  { id: 2, label: 'Minor', short: 'Min', intervals: [0, 3, 7] },
  { id: 3, label: 'Major 7th', short: 'Maj7', intervals: [0, 4, 7, 11] },
  { id: 4, label: 'Minor 7th', short: 'Min7', intervals: [0, 3, 7, 10] },
  { id: 5, label: 'Dom 7th', short: 'Dom7', intervals: [0, 4, 7, 10] },
  { id: 6, label: 'Susp 4th', short: 'Sus4', intervals: [0, 5, 7] },
  { id: 7, label: 'Power Chd', short: 'Pwr', intervals: [0, 7] },
  { id: 8, label: 'Aug', short: 'Aug', intervals: [0, 4, 8] },
  { id: 9, label: 'Dim', short: 'Dim', intervals: [0, 3, 6] },
  { id: 10, label: 'Sus2', short: 'Sus2', intervals: [0, 2, 7] },
  { id: 11, label: '7th', short: '7th', intervals: [0, 4, 7, 10] },
];

export const createDefaultPolyMap = () =>
  CHORD_ROOT_KEYS.map((_, i) => ({ root: i, type: i % 2 === 0 ? 1 : 2 }));

export const EMPTY_INTERVAL = 255;
export const MAX_CHORD_INTERVALS = 8;
export const createEmptyIntervals = () => Array.from({ length: MAX_CHORD_INTERVALS }, () => EMPTY_INTERVAL);

export function normalizeIntervals(input) {
  const src = Array.isArray(input) ? input : [];
  const out = createEmptyIntervals();
  for (let i = 0; i < out.length && i < src.length; i += 1) {
    const n = Number(src[i]);
    out[i] = Number.isFinite(n) && n >= 0 && n <= 127 ? Math.round(n) : EMPTY_INTERVAL;
  }
  return out;
}

export function intervalsForChord(typeId) {
  const t = CHORD_TYPES.find((c) => c.id === Number(typeId)) || CHORD_TYPES[1];
  return normalizeIntervals(t.intervals);
}

export function captureIntervalNote(notes, midiNote) {
  const n = Math.max(0, Math.min(127, Math.round(Number(midiNote) || 0)));
  const next = Array.from(new Set([...(Array.isArray(notes) ? notes : []), n])).sort((a, b) => a - b).slice(0, MAX_CHORD_INTERVALS);
  const base = next.length ? next[0] : n;
  return { notes: next, intervals: normalizeIntervals(next.map((x) => x - base)) };
}

export const DEFAULT_CHORD_STATE = {
  mode: 'chord',
  chordEnabled: false,
  chordRoot: 0,
  chordType: 1,
  intervals: normalizeIntervals([0]),
  learnMode: false,
  polyEnabled: false,
  selectedPolyKey: 0,
  polyMap: createDefaultPolyMap(),
};
