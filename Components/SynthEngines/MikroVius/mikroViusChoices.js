/**
 * ABDShared — Components/SynthEngines/MikroVius/mikroViusChoices.js
 * Manifest, archetypes, discrete choice tables, and archetype randomizer for ABDMikroVius.
 */

export const MIKROVIUS_MANIFEST = Object.freeze({
  typeId: 'mikrovius_synth',
  engineTypeId: 'mikrovius_synth',
  displayName: 'ABDMikroVius VA',
  defaultPresetName: 'Init Saw',
  defaultCategoryId: 1,
  factoryPresets: Object.freeze([
    'Init Saw', 'HyperSaw Lead', 'Trance Pluck', 'Reese Bass',
    'Dark Wavetable Pad', 'Acid FM Stab', 'Shimmer Atmos', 'Sync Brass',
  ]),
});

export const MIKROVIUS_ARCHETYPES = Object.freeze(['any', 'lead', 'pad', 'bass', 'pluck', 'acid']);

export const FILTER1_CHOICES = ['LP', 'HP', 'BP', 'BS', 'A1P', 'A2P', 'A3P', 'A4P'];
export const ROUTING_CHOICES = ['SER4', 'SER6', 'PAR', 'SPLT'];
// 12 hardware types. The DSP switch (MikroViusVoiceRenderSetup applySaturation) repeats
// Rate at 10, LP at 12 and HP at 14; those bytes stay in the patch and show as their twin.
export const SAT_CHOICES = [
  { value: 0, label: 'Off' }, { value: 1, label: 'Light' }, { value: 2, label: 'Soft' },
  { value: 3, label: 'Mid' }, { value: 4, label: 'Hard' }, { value: 5, label: 'Digi' },
  { value: 6, label: 'Shpr' }, { value: 7, label: 'Rect' }, { value: 8, label: 'Bit' },
  { value: 9, label: 'Rate' }, { value: 11, label: 'LP' }, { value: 13, label: 'HP' },
];
export const FILTER2_CHOICES = FILTER1_CHOICES.slice(0, 4); // DSP masks filter 2 mode with & 3 (LP/HP/BP/BS only)
// 5..7 are the pattern delays: the DSP picks ping-pong or cross from the parity and one
// of three L/R factor pairs from (mode - 5) % 3 (MikroViusFxSpace.cpp).
export const FX_CHOICES = [
  'OFF', 'DLY', 'REV2', 'REV3', 'REV4',
  { value: 5, label: 'PAT 1' }, { value: 6, label: 'PAT 2' }, { value: 7, label: 'PAT 3' },
];
export const ARP_CHOICES = ['OFF', 'UP', 'DN', 'UD', 'PLY', 'RND', 'CHD'];
export const SUB_SHAPE_CHOICES = ['SQR', 'TRI'];
export const ARP_OCT_CHOICES = ['1 Oct', '2 Oct', '3 Oct', '4 Oct'];
export const ARP_PAT_CHOICES = Array.from({ length: 64 }, (_, i) => `ROM ${String(i + 1).padStart(2, '0')}`);
// Schwung reference: key_mode is Poly and Mono 1..4, bytes 0..4, with no alias.
export const KEY_MODE_CHOICES = [
  { value: 0, label: 'Poly' }, { value: 1, label: 'Mono 1' }, { value: 2, label: 'Mono 2' },
  { value: 3, label: 'Mono 3' }, { value: 4, label: 'Mono 4' },
];
export const OSC3_MODE_CHOICES = ['Off', 'Osc 1', 'Shape 64', 'Shape 127'];
export const DIST_TYPE_CHOICES = ['Off', ...Array.from({ length: 14 }, (_, i) => `Dist ${i + 1}`)];
// Stages = clamp(byte, 0, 5) + 1; byte 6 is an alias of 5.
export const PHASER_MODE_CHOICES = ['1 St', '2 St', '3 St', '4 St', '5 St', '6 St'];
export const DELAY_MODE_CHOICES = ['Stereo', 'Cross', 'Ping-Pong', 'Mono'];
export const DELAY_MODE_KEY = 'reverb_damping'; // Byte 118 is the delay mode (param::kDelayShape).

const ri = (a, b2) => Math.floor(a + Math.random() * (b2 - a + 1));
export function randomizeMikroViusPatch(archetype = 'any') {
  const arc = archetype === 'any' ? ['lead', 'pad', 'bass', 'pluck', 'acid'][ri(0, 4)] : archetype;
  return {
    osc1_shape: arc === 'pad' ? ri(48, 86) : ri(16, 108), osc1_wave: arc === 'pad' ? ri(0, 63) : 0,
    osc2_shape: ri(24, 96), osc2_detune: arc === 'acid' ? ri(0, 14) : ri(16, 48), osc2_fm: arc === 'acid' ? ri(12, 64) : ri(0, 24),
    osc_balance: arc === 'bass' ? ri(0, 48) : ri(24, 96), sub_vol: arc === 'bass' ? ri(48, 110) : ri(0, 52),
    unison: arc === 'lead' || arc === 'pad' ? ri(2, 6) : (arc === 'pluck' ? ri(2, 4) : 0),
    unison_detune: ri(24, 68), cutoff1: arc === 'pad' ? ri(48, 84) : (arc === 'acid' ? ri(32, 68) : ri(72, 122)),
    reso1: arc === 'acid' ? ri(64, 110) : ri(8, 48), filter1_mode: arc === 'acid' ? 7 : 0, sat_type: arc === 'acid' ? ri(2, 4) : ri(0, 2),
    fenv1_amt: arc === 'pluck' || arc === 'acid' ? ri(68, 115) : ri(24, 72),
    amp_attack: arc === 'pad' ? ri(42, 82) : 0, amp_decay: arc === 'pluck' ? ri(28, 56) : ri(72, 127),
    amp_sustain: arc === 'pluck' ? ri(0, 32) : (arc === 'pad' ? ri(92, 127) : ri(48, 118)), amp_release: arc === 'pad' ? ri(68, 110) : ri(14, 48),
    fenv_attack: arc === 'pad' ? ri(38, 80) : 0, fenv_decay: arc === 'pluck' || arc === 'acid' ? ri(24, 58) : ri(48, 96),
    chorus_mix: arc === 'pad' || arc === 'lead' ? ri(48, 96) : ri(0, 32), fx_mode: arc === 'pad' ? 4 : ri(1, 3),
    fx_send: arc === 'bass' ? ri(0, 24) : ri(36, 92), shimmer_amount: arc === 'pad' ? ri(40, 88) : 0,
  };
}
