/**
 * ABDShared — Components/SynthEngines/LinearArithmetic/la50Pg1000Specs.js
 * Zero-dropdown button-strip choices, two-state toggle glyphs, and PG-1000 SVG diagrams for LA-50 / D-50.
 * Strictly < 145 lines. 0 #hex/rgb literals.
 */

import { WAVEFORM_GLYPHS } from '../../waveforms.js';
import { LA50_REVERB_TYPES } from './la50ParamSpecs.js';

const svg24 = (inner) => `<svg viewBox="0 0 24 16" width="24" height="16" aria-hidden="true" focusable="false">${inner}</svg>`;
const svg20 = (inner) => `<svg viewBox="0 0 20 13" width="20" height="13" aria-hidden="true" focusable="false">${inner}</svg>`;

export const PARTIAL_ON_GLYPH = svg20('<circle cx="6.5" cy="6.5" r="3.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 3.5l5 3-5 3z" fill="currentColor"/>');
export const PORTA_GLIDE_GLYPH = svg20('<path d="M2 10.5L7.5 10.5 13 3.5 18 3.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>');

export const LA50_VA_WAVE_CHOICES = [
  { value: 0, label: 'SQR', glyph: WAVEFORM_GLYPHS[4], note: 'Square / Pulse' },
  { value: 1, label: 'SAW', glyph: WAVEFORM_GLYPHS[2], note: 'Sawtooth' },
];

export const LA50_LFO_WAVE_CHOICES = [
  { value: 0, label: 'TRI', glyph: WAVEFORM_GLYPHS[1], note: 'Triangle' },
  { value: 1, label: 'SAW', glyph: WAVEFORM_GLYPHS[2], note: 'Sawtooth' },
  { value: 2, label: 'SQR', glyph: WAVEFORM_GLYPHS[4], note: 'Square' },
  { value: 3, label: 'S&H', glyph: WAVEFORM_GLYPHS[5], note: 'Random S&H' },
];

export const LA50_LFO_SYNC_CHOICES = ['OFF', 'ON', 'KEY'];
export const LA50_WG_PENV_CHOICES = ['OFF', '+', '-'];
export const LA50_WG_LFO_CHOICES = ['OFF', '+', '-', 'A&L'];
export const LA50_WG_BEND_CHOICES = ['OFF', 'KF', 'NORM'];
export const LA50_MOD_LFO_SRC_CHOICES = ['L1+', 'L1-', 'L2+', 'L2-', 'L3+', 'L3-'];
export const LA50_PENV_VELO_CHOICES = ['OFF', 'V1', 'V2', 'V3'];
export const LA50_KF_5_CHOICES = ['0', '1/4', '1/2', '3/4', '1'];
export const LA50_PORTA_HOLD_CHOICES = ['UPPER', 'LOWER', 'U+L'];
export const LA50_KEY_MODE_RAW_CHOICES = ['WHL', 'DUAL', 'SPL', 'SEP', 'WHL-S', 'DUL-S', 'SPL-U', 'SPL-L', 'SEP-S'];
export const LA50_ALL_STRUCTURES = Array.from({ length: 13 }, (_, i) => ({ value: i, label: `S${i + 1}`, note: `LA32 Structure ${i + 1}` }));

const mkStructSvg = (p1, p2, ring) => {
  const b1 = `<rect x="1.5" y="2" width="7" height="11" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.2"/><text x="5" y="9.8" text-anchor="middle" font-size="6.5" font-weight="700" fill="currentColor">${p1}</text>`;
  const b2 = `<rect x="15.5" y="2" width="7" height="11" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.2"/><text x="19" y="9.8" text-anchor="middle" font-size="6.5" font-weight="700" fill="currentColor">${p2}</text>`;
  const mid = ring
    ? '<circle cx="12" cy="7.5" r="2.3" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M10.8 6.3l2.4 2.4M13.2 6.3l-2.4 2.4" stroke="currentColor" stroke-width="1"/>'
    : '<path d="M10 7.5h4M12 5.5v4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>';
  return svg24(`${b1}${mid}${b2}`);
};

export const LA50_D50_STRUCTURES = [
  { value: 0, label: 'S1', glyph: mkStructSvg('S', 'S', false), note: 'S1: Synth + Synth' },
  { value: 1, label: 'S2', glyph: mkStructSvg('S', 'S', true), note: 'S2: Synth + Synth (Ring)' },
  { value: 2, label: 'S3', glyph: mkStructSvg('P', 'S', false), note: 'S3: PCM + Synth' },
  { value: 3, label: 'S4', glyph: mkStructSvg('P', 'S', true), note: 'S4: PCM + Synth (Ring)' },
  { value: 4, label: 'S5', glyph: mkStructSvg('S', 'P', true), note: 'S5: Synth + PCM (Ring)' },
  { value: 5, label: 'S6', glyph: mkStructSvg('P', 'P', false), note: 'S6: PCM + PCM' },
  { value: 6, label: 'S7', glyph: mkStructSvg('P', 'P', true), note: 'S7: PCM + PCM (Ring)' },
];

export const LA50_KEY_MODE_CHOICES = [
  { value: 0, label: 'WHOLE', glyph: svg24('<rect x="2" y="3" width="20" height="10" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="4" y="5" width="16" height="6" rx="0.6" fill="currentColor" opacity="0.45"/>'), note: 'Whole (Upper only)' },
  { value: 1, label: 'DUAL', glyph: svg24('<rect x="2" y="3" width="20" height="10" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="4" y="4.8" width="16" height="2.4" fill="currentColor" opacity="0.8"/><rect x="4" y="8.6" width="16" height="2.4" fill="currentColor" opacity="0.45"/>'), note: 'Dual (Upper + Lower layered)' },
  { value: 2, label: 'SPLIT', glyph: svg24('<rect x="2" y="3" width="20" height="10" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="4" y="5" width="7" height="6" fill="currentColor" opacity="0.45"/><line x1="12" y1="3" x2="12" y2="13" stroke="currentColor" stroke-width="1.3"/><rect x="13" y="5" width="7" height="6" fill="currentColor" opacity="0.8"/>'), note: 'Split (Lower | Upper)' },
];

export const LA50_CHORUS_MODE_CHOICES = [
  { value: 0, label: 'CHR1', note: '0: Chorus 1' },
  { value: 1, label: 'CHR2', note: '1: Chorus 2' },
  { value: 2, label: 'FLG1', note: '2: Flanger 1' },
  { value: 3, label: 'FLG2', note: '3: Flanger 2' },
  { value: 4, label: 'FB-C', note: '4: Feedback Chorus' },
  { value: 5, label: 'TREM', note: '5: Tremolo' },
  { value: 6, label: 'C-TR', note: '6: Chorus Tremolo' },
  { value: 7, label: 'DIM', note: '7: Dimension' },
];

export const LA50_OUTPUT_MODE_CHOICES = [
  { value: 0, label: '1:STR', glyph: svg24('<path d="M3 5h8l4 3h6M3 11h8l4-3h6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>'), note: '1: STEREO MIX (U+L)' },
  { value: 1, label: '2:SPL', glyph: svg24('<path d="M3 5h18M3 11h18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>'), note: '2: SPLIT L/R + REV' },
  { value: 2, label: '3:U-R', glyph: svg24('<path d="M3 5h11l4 3h3M3 11h18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>'), note: '3: SPLIT (UPPER REV)' },
  { value: 3, label: '4:L-R', glyph: svg24('<path d="M3 5h18M3 11h11l4-3h3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>'), note: '4: SPLIT (LOWER REV)' },
];

export const LA50_PROFILE_CHOICES = [
  { value: 0, label: 'D-50', note: 'Roland D-50 / D-550' },
  { value: 1, label: 'CM32L', note: 'Roland CM-32L' },
  { value: 2, label: 'MT-O', note: 'MT-32 Old' },
  { value: 3, label: 'MT-17', note: 'MT-32 1.07' },
  { value: 4, label: 'CM-LN', note: 'CM-32LN' },
  { value: 5, label: 'RA-50', note: 'Roland RA-50' },
  { value: 6, label: 'D-110', note: 'Roland D-110' },
  { value: 7, label: 'D-10', note: 'Roland D-10 / D-20' },
  { value: 8, label: 'GR-50', note: 'Roland GR-50' },
];

export const LA50_CHASE_MODE_CHOICES = ['U-L', 'U-L-L', 'U-L-U'];

const REV_SHORT_TAGS = [
  'S-HL', 'M-HL', 'L-HL', 'CHPL', 'BOX', 'M-RM', 'S-RM', 'MD-R',
  'ML-R', 'L-RM', 'DL102', 'XD180', 'XD224', 'XD148', 'GT200', 'GT480',
  'BR-H', 'CAVE', 'STLP', 'DL248', 'DL338', 'XD157', 'XD252', 'XD274',
  'GT300', 'RG360', 'RG480', 'SL80', 'SL160', 'SL240', 'TWST', 'SPC',
];

export const LA50_REVERB_BUTTON_CHOICES = LA50_REVERB_TYPES.map((full, i) => ({
  value: i,
  label: `${String(i + 1).padStart(2, '0')} ${REV_SHORT_TAGS[i] || ''}`.trim(),
  note: full,
}));

export const LA50_REVERB_QUICK_CHOICES = [
  { value: 2, label: '03 HALL', note: '03: Large Hall' },
  { value: 3, label: '04 CHPL', note: '04: Chapel' },
  { value: 7, label: '08 ROOM', note: '08: Medium Room' },
  { value: 16, label: '17 BR-H', note: '17: Bright Hall' },
  { value: 25, label: '26 R-GT', note: '26: Reverse Gate 360ms' },
  { value: 31, label: '32 SPC', note: '32: Space' },
];
