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

export const DEFAULT_CHORD_STATE = {
  mode: 'chord',
  chordEnabled: false,
  chordRoot: 0,
  chordType: 1,
  polyEnabled: false,
  selectedPolyKey: 0,
  polyMap: createDefaultPolyMap(),
};
