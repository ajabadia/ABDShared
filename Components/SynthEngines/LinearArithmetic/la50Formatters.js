/**
 * ABDShared — Components/SynthEngines/LinearArithmetic/la50Formatters.js
 * Hardware-authentic Roland D-50 / PG-1000 value formatters for UnitKit controls.
 * Strictly < 80 lines. 0 #hex/rgb literals.
 */

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const LOW_EQ_HZ = ['50Hz', '63Hz', '80Hz', '100Hz', '125Hz', '160Hz', '200Hz', '250Hz', '315Hz', '400Hz', '500Hz', '630Hz', '800Hz', '1kHz', '1.25k', '1.6k'];
const HIGH_EQ_HZ = ['250Hz', '315Hz', '400Hz', '500Hz', '630Hz', '800Hz', '1kHz', '1.25k', '1.6k', '2kHz', '2.5k', '3.15k', '4kHz', '5kHz', '6.3k', '8kHz', '9.5k', '10k', '12.5k', '14k', '16k', '18k'];
const HIGH_EQ_Q = ['0.3', '0.5', '0.7', '1.0', '1.4', '2.0', '3.0', '4.2', '6.0'];

export const formatD50Bipolar50 = (v) => {
  const n = Math.round(Number(v) || 0) - 50;
  return n > 0 ? `+${n}` : `${n}`;
};

export const formatD50Bipolar7 = (v) => {
  const n = Math.round(Number(v) || 0) - 7;
  return n > 0 ? `+${n}` : `${n}`;
};

export const formatD50BiasLevel12 = (v) => {
  const n = Math.round(Number(v) || 0) - 12;
  return `${n}`;
};

export const formatD50BiasPoint = (v) => {
  const raw = Math.max(0, Math.min(127, Math.round(Number(v) || 0)));
  const dir = raw >= 64 ? '>' : '<';
  const noteIdx = (raw & 0x3f) + 9; // A1 = 0 -> A1 (note 33)
  const midi = Math.min(108, Math.max(21, 24 + noteIdx));
  return `${dir}${NOTES[midi % 12]}${Math.floor(midi / 12) - 1}`;
};

export const formatD50Coarse = (v) => {
  const n = Math.max(0, Math.min(96, Math.round(Number(v) || 0)));
  const midi = n + 24;
  return `${NOTES[midi % 12]}${Math.floor(midi / 12) - 1}`;
};

export const formatD50LowEqFreq = (v) => LOW_EQ_HZ[Math.max(0, Math.min(15, Math.round(Number(v) || 0)))] || '125Hz';
export const formatD50HighEqFreq = (v) => HIGH_EQ_HZ[Math.max(0, Math.min(21, Math.round(Number(v) || 0)))] || '4kHz';
export const formatD50HighEqQ = (v) => HIGH_EQ_Q[Math.max(0, Math.min(8, Math.round(Number(v) || 0)))] || '0.7';
export const formatD50MidiNote = (v) => {
  const m = Math.max(0, Math.min(127, Math.round(Number(v) || 60)));
  return `${NOTES[m % 12]}${Math.floor(m / 12) - 1}`;
};
