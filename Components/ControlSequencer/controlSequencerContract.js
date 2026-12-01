/**
 * ABDShared — ControlSequencer/controlSequencerContract.js
 * Canonical 32-step bipolar (-128..127) control sequencer constants, presets & state.
 * Strictly < 80 lines.
 */

export const SEQ_CLOCK_DIVIDERS = [
  '4', '3', '2', '1', '1/2', '3/8', '1/3', '1/4',
  '3/16', '1/6', '1/8', '3/32', '1/12', '1/16', '3/64', '1/24',
].map((label, id) => ({ id, label }));

export const SEQ_KEY_LOOP_MODES = [
  { id: 0, label: 'Loop On' },
  { id: 1, label: 'Key Sync On' },
  { id: 2, label: 'Key & Loop On' },
];

export const SEQ_FACTORY_PRESETS = [
  {
    id: 0,
    name: 'Staircase',
    steps: Array.from({ length: 32 }, (_, i) => Math.round(((i % 8) / 7) * 200 - 100)),
  },
  {
    id: 1,
    name: 'Triangle Wave',
    steps: Array.from({ length: 32 }, (_, i) => {
      const p = i % 16;
      return Math.round(((p <= 8 ? p : 16 - p) / 8) * 200 - 100);
    }),
  },
  {
    id: 2,
    name: 'Saw Up',
    steps: Array.from({ length: 32 }, (_, i) => Math.round((i / 31) * 240 - 120)),
  },
  {
    id: 3,
    name: 'Pulse Oct',
    steps: Array.from({ length: 32 }, (_, i) => (i % 4 < 2 ? 96 : -96)),
  },
];

export const createEmptySeqSteps = (maxSteps = 32) => Array.from({ length: maxSteps }, () => 0);

export const DEFAULT_SEQ_STATE = {
  enabled: false,
  clock: 13,
  length: 16,
  keyLoop: 0,
  swing: 50,
  slewRate: 0,
  selectedPreset: 0,
  activeTrack: 0,
  activeStep: -1,
  viewMode: 'dom',
  steps: createEmptySeqSteps(32),
};
