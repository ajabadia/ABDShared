/**
 * ABDShared — Arpeggiator/grooveArpeggiatorContract.js
 * Canonical motifs, sync divisions, 64 patterns, 32-step gate & latch modes.
 * Strictly < 100 lines.
 */

export const ARP_MOTIFS = [
  { id: 0, code: 'UP', name: 'Up', desc: 'Ascendente', descEn: 'Ascending' },
  { id: 1, code: 'DOWN', name: 'Down', desc: 'Descendente', descEn: 'Descending' },
  { id: 2, code: 'ALT1', name: 'Up / Down (Inc)', desc: 'Arriba y Abajo con extremos', descEn: 'Up & Down (inclusive)' },
  { id: 3, code: 'ALT2', name: 'Up / Down (Exc)', desc: 'Arriba y Abajo sin extremos', descEn: 'Up & Down (exclusive)' },
  { id: 4, code: 'RANDOM', name: 'Random', desc: 'Aleatorio', descEn: 'Random order' },
  { id: 5, code: 'CHORD', name: 'Chord', desc: 'Acorde Rítmico', descEn: 'Rhythmic Chord' },
  { id: 6, code: 'ORDER', name: 'As Played', desc: 'En orden de pulsación', descEn: 'As played order' },
  { id: 7, code: 'INVERT', name: 'Up / Down Inv', desc: 'Invertido', descEn: 'Inverted' },
  { id: 8, code: 'BASS_CHORD', name: 'Bass + Chord', desc: 'Bajo más Acorde', descEn: 'Bass + Chord' },
  { id: 9, code: 'OCT_JUMP', name: 'Octave Jump', desc: 'Salto de Octava', descEn: 'Octave Jump' },
  { id: 10, code: 'STRUM_UP', name: 'Strum Up', desc: 'Rasgueo Arriba', descEn: 'Strum Up' },
  { id: 11, code: 'STRUM_DN', name: 'Strum Down', desc: 'Rasgueo Abajo', descEn: 'Strum Down' },
];

export const ARP_RATES = [
  { id: '1/4', label: '1/4', stepsPerBeat: 1.0 },
  { id: '1/8', label: '1/8', stepsPerBeat: 2.0 },
  { id: '1/8T', label: '1/8 T', stepsPerBeat: 3.0 },
  { id: '1/16', label: '1/16', stepsPerBeat: 4.0 },
  { id: '1/16T', label: '1/16 T', stepsPerBeat: 6.0 },
  { id: '1/32', label: '1/32', stepsPerBeat: 8.0 },
];

export const ARP_CLOCK_DIVIDERS = [
  '1/2', '3/8', '1/3', '1/4', '3/16', '1/6', '1/8', '3/32', '1/12', '1/16', '1/24', '1/32', '1/48',
].map((label, id) => ({ id, label }));

export const ARP_SYNC_RATES_16 = [
  '1/48', '1/32', '1/24', '1/16', '1/12', '1/8', '1/6', '1/4',
  '1/4.', '1/2', '1/2.', '1/1', '3/2', '2/1', '3/1', '4/1',
].map((label, clockIdx) => ({ id: label, label, clockIdx }));

export const ARP_VEL_GATE_MODES = [
  { id: 0, label: 'Gate' },
  { id: 1, label: 'Velocity' },
  { id: 2, label: 'Seq' },
];

export const ARP_PATTERNS = [
  { id: 0, label: 'None', kind: 'none' },
  ...Array.from({ length: 32 }, (_, i) => ({ id: i + 1, label: `Preset ${i + 1}`, kind: 'factory' })),
  ...Array.from({ length: 32 }, (_, i) => ({ id: i + 33, label: `User ${i + 1}`, kind: 'user' })),
];

export const ARP_VIRUS_PATTERNS = Array.from({ length: 64 }, (_, id) => ({
  id,
  label: `ROM ${String(id + 1).padStart(2, '0')}`,
  kind: 'rom',
}));

export const ARP_LATCH_MODES = [
  { id: 0, code: 'OFF', label: 'Off' },
  { id: 1, code: 'HOLD', label: 'Hold' },
  { id: 2, code: 'LATCH', label: 'Latch' },
];

export const createDefaultArpSteps = (count = 32) => Array.from({ length: count }, () => 1);

export const DEFAULT_ARP_STATE = {
  enabled: false,
  keySync: false,
  velGate: 0,
  motif: 0,
  pattern: 0,
  rate: '1/16',
  octaves: 1,
  gate: 80,
  swing: 50,
  latch: 0,
  activeStep: -1,
  steps: createDefaultArpSteps(32),
};
