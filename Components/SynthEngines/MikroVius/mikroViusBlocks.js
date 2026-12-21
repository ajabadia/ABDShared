/**
 * ABDShared — Components/SynthEngines/MikroVius/mikroViusBlocks.js
 * UnitKit v2 Single Source of Truth (SSOT) for ABDMikroVius (mikrovius_synth).
 * 2-row compact Synthesis (3+3 blocks + standalone Master block) + FX tab (4 blocks) + Archetype randomizer. < 230 lines.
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

const FILTER1_CHOICES = ['LP', 'HP', 'BP', 'BS', 'A1P', 'A2P', 'A3P', 'A4P'];
const ROUTING_CHOICES = ['SER4', 'SER6', 'PAR', 'SPLT'];
// 12 hardware types. The DSP switch (MikroViusVoiceRenderSetup applySaturation) repeats
// Rate at 10, LP at 12 and HP at 14; those bytes stay in the patch and show as their twin.
const SAT_CHOICES = [
  { value: 0, label: 'Off' }, { value: 1, label: 'Light' }, { value: 2, label: 'Soft' },
  { value: 3, label: 'Mid' }, { value: 4, label: 'Hard' }, { value: 5, label: 'Digi' },
  { value: 6, label: 'Shpr' }, { value: 7, label: 'Rect' }, { value: 8, label: 'Bit' },
  { value: 9, label: 'Rate' }, { value: 11, label: 'LP' }, { value: 13, label: 'HP' },
];
const FILTER2_CHOICES = FILTER1_CHOICES.slice(0, 4); // DSP masks filter 2 mode with & 3 (LP/HP/BP/BS only)
// 5..7 are the pattern delays: the DSP picks ping-pong or cross from the parity and one
// of three L/R factor pairs from (mode - 5) % 3 (MikroViusFxSpace.cpp).
const FX_CHOICES = [
  'OFF', 'DLY', 'REV2', 'REV3', 'REV4',
  { value: 5, label: 'PAT 1' }, { value: 6, label: 'PAT 2' }, { value: 7, label: 'PAT 3' },
];
const ARP_CHOICES = ['OFF', 'UP', 'DN', 'UD', 'PLY', 'RND', 'CHD'];
const SUB_SHAPE_CHOICES = ['SQR', 'TRI'];
const ARP_OCT_CHOICES = ['1 Oct', '2 Oct', '3 Oct', '4 Oct'];
const ARP_PAT_CHOICES = Array.from({ length: 64 }, (_, i) => `ROM ${String(i + 1).padStart(2, '0')}`);
// Schwung reference: key_mode is Poly and Mono 1..4, bytes 0..4, with no alias. The
// engine treats 1..4 as mono and 2 and 4 as legato. Each byte has its own entry, so a
// patch keeps its 3 or 4 when the select shows it and writes it back.
const KEY_MODE_CHOICES = [
  { value: 0, label: 'Poly' }, { value: 1, label: 'Mono 1' }, { value: 2, label: 'Mono 2' },
  { value: 3, label: 'Mono 3' }, { value: 4, label: 'Mono 4' },
];
const OSC3_MODE_CHOICES = ['Off', 'Osc 1', 'Shape 64', 'Shape 127'];
const DIST_TYPE_CHOICES = ['Off', ...Array.from({ length: 14 }, (_, i) => `Dist ${i + 1}`)];
// Stages = clamp(byte, 0, 5) + 1, so byte 6 (Init Saw) sounds exactly like byte 5.
// Byte 6 is an alias of 5: the select shows '6 St' for both and never rewrites the
// byte, which is what the aliases of key_mode and sat_type already do.
const PHASER_MODE_CHOICES = ['1 St', '2 St', '3 St', '4 St', '5 St', '6 St'];
const DELAY_MODE_CHOICES = ['Stereo', 'Cross', 'Ping-Pong', 'Mono'];
const DELAY_MODE_KEY = 'reverb_damping'; // Byte 118 is the delay mode (param::kDelayShape); the key keeps its old name for SysEx compatibility.

const k = (key, label, labelEs, min, max, def, opts = {}) => ({
  id: key, key, role: 'continuous', label, labelEs, min, max, default: def, defaultValue: def,
  step: opts.step ?? 1, intStep: true, bipolar: Boolean(opts.bipolar), size: opts.big ? 'lg' : 'md',
});
// A select may carry `{ value, label }` choices: then min/max follow the values, not the
// position, and `aliases` maps a byte the DSP still accepts to the value it shows as.
const s = (key, label, labelEs, choices, def = 0, compact = false, opts = {}) => {
  const values = choices.map((c, i) => (typeof c === 'object' ? (c.value ?? i) : i));
  return {
    id: key, key, role: 'select', ...(compact ? {} : { kind: 'segmented' }), label, labelEs, min: Math.min(...values), max: Math.max(...values),
    default: def, defaultValue: def, step: 1, intStep: true, choices, compact,
    ...(opts.aliases ? { aliases: opts.aliases } : {}),
  };
};
const b = (key, label, labelEs, def = 0) => ({
  id: key, key, role: 'boolean', label, labelEs, min: 0, max: 1, default: def, defaultValue: def, step: 1, intStep: true,
});

// Shown in two blocks: one spec per key, shared by reference, so value and label cannot drift.
// owned() names the tab/block that MIKROVIUS_PARAM_SPECS reports for that key.
// Card-only size: the block draws it big, the drawer keeps the canonical size of the spec.
const bigInBlock = (spec) => ({ ...spec, cardSize: 'lg' }); // key, label, range and value stay shared
const owned = (spec, tab, block) => ({ ...spec, tab, block });
const SHARED_FX = Object.freeze({
  dist_type: owned(s('dist_type', 'Dist', 'Dist', DIST_TYPE_CHOICES, 0, false), 'fx', 'dist_cho'),
  chorus_mix: owned(k('chorus_mix', 'Chorus', 'Chorus', 0, 127, 0), 'fx', 'dist_cho'),
  fx_send: owned(k('fx_send', 'FX Send', 'Envío FX', 0, 127, 0), 'fx', 'space'),
  shimmer_amount: owned(k('shimmer_amount', 'Shimmer', 'Shimmer', 0, 127, 0), 'fx', 'space'),
});

export const MIKROVIUS_MASTER_SPECS = Object.freeze({
  balance: { ...k('pan', 'Balance', 'Balance', 0, 127, 64, { bipolar: true }), format: (v) => { const d = Math.round(Number(v) - 64); return d === 0 ? 'C' : (d < 0 ? `L${-d}` : `R${d}`); } },
  volume: k('patch_volume', 'Master Vol', 'Vol. Master', 0, 127, 100, { big: true }),
});

export const MIKROVIUS_BLOCK_ROWS = Object.freeze([
  {
    tab: 'synth', row: 'top',
    sections: [
      {
        id: 'osc', title: 'Oscillators 1 / 2', titleEs: 'Osciladores 1 / 2', graphicType: 'osc',
        sharedLabel: 'Shared / Mix', sharedLabelEs: 'Común / Mezcla',
        instances: [
          {
            id: 'osc1', label: 'OSC 1',
            basic: [k('osc1_shape', 'Shape', 'Forma', 0, 127, 64), k('osc1_wave', 'Wave', 'Onda WT', 0, 63, 0), k('osc1_semi', 'Semi', 'Semitono', 0, 127, 64, { bipolar: true })],
            expanded: [k('osc1_pw', 'Pulse W', 'Pulso', 0, 127, 0), k('osc1_keyfollow', 'Keyfoll.', 'Keyfoll.', 0, 127, 96, { bipolar: true })],
          },
          {
            id: 'osc2', label: 'OSC 2',
            basic: [k('osc2_shape', 'Shape', 'Forma', 0, 127, 64), k('osc2_detune', 'Detune', 'Desaf.', 0, 127, 32), k('osc2_fm', 'FM Amt', 'FM', 0, 127, 0)],
            expanded: [k('osc2_wave', 'Wave', 'Onda WT', 0, 63, 0), k('osc2_semi', 'Semi', 'Semitono', 0, 127, 64, { bipolar: true }), k('osc2_pw', 'Pulse W', 'Pulso', 0, 127, 0), b('osc2_sync', 'Sync', 'Sync', 0), k('osc2_keyfollow', 'Keyfoll.', 'Keyfoll.', 0, 127, 96, { bipolar: true }), k('osc2_fenv_pitch', 'FEnv Pitch', 'Env F→Tono', 0, 127, 64, { bipolar: true }), k('osc2_fenv_fm', 'FEnv FM', 'Env F→FM', 0, 127, 64, { bipolar: true }), k('vel_osc2_shape', 'Vel Shape', 'Vel Forma', 0, 127, 64, { bipolar: true })],
          },
        ],
        sharedBasic: [k('osc_balance', 'Osc Bal', 'Bal Osc', 0, 127, 0, { bipolar: true }), k('sub_vol', 'Sub', 'Sub Osc', 0, 127, 0), k('noise_vol', 'Noise', 'Ruido', 0, 127, 0)],
        sharedExpanded: [k('osc_vol', 'Osc Lvl', 'Nivel Osc', 0, 127, 64), s('sub_shape', 'Sub Wave', 'Onda Sub', SUB_SHAPE_CHOICES, 0, false), k('noise_color', 'Ns Color', 'Color Ruido', 0, 127, 64, { bipolar: true }), k('ring_vol', 'RingMod', 'RingMod', 0, 127, 0), s('osc3_mode', 'Osc3 Mode', 'Modo Osc3', OSC3_MODE_CHOICES, 0, false), k('osc3_vol', 'Osc3 Vol', 'Vol Osc3', 0, 127, 64), k('osc3_semi', 'Osc3 Semi', 'Semi Osc3', 0, 127, 64, { bipolar: true }), k('osc3_detune', 'Osc3 Det', 'Desaf Osc3', 0, 127, 40), k('vel_osc1_shape', 'Vel Shape 1', 'Vel Forma 1', 0, 127, 64, { bipolar: true }), k('vel_pw', 'Vel PW', 'Vel Pulso', 0, 127, 64, { bipolar: true }), k('vel_fm', 'Vel FM', 'Vel FM', 0, 127, 64, { bipolar: true }), k('init_phase', 'Init Phase', 'Fase Ini', 0, 127, 0)],
      },
      {
        id: 'filters', title: 'Dual Filter & Saturation', titleEs: 'Doble Filtro y Saturación', graphicType: 'filter',
        sharedLabel: 'Shared', sharedLabelEs: 'Común',
        instances: [
          {
            id: 'flt1', label: 'FILT 1',
            basic: [k('cutoff1', 'Cutoff 1', 'Cutoff 1', 0, 127, 127), k('reso1', 'Reso 1', 'Reso 1', 0, 127, 0), s('filter1_mode', 'F1 Mode', 'Modo F1', FILTER1_CHOICES, 0, false)],
            expanded: [k('fenv1_amt', 'FEnv 1', 'Env F1', 0, 127, 0), k('filter_kf1', 'Keyfoll 1', 'Keyfoll 1', 0, 127, 64, { bipolar: true }), b('fenv_pol1', 'FEnv1 Pol', 'Pol. Env F1', 1)],
          },
          {
            id: 'flt2', label: 'FILT 2',
            basic: [k('cutoff2', 'Cutoff 2', 'Cutoff 2', 0, 127, 64), k('reso2', 'Reso 2', 'Reso 2', 0, 127, 0), k('fenv2_amt', 'FEnv 2', 'Env F2', 0, 127, 0)],
            expanded: [s('filter2_mode', 'F2 Mode', 'Modo F2', FILTER2_CHOICES, 0, false), k('filter_kf2', 'Keyfoll 2', 'Keyfoll 2', 0, 127, 64, { bipolar: true }), b('fenv_pol2', 'FEnv2 Pol', 'Pol. Env F2', 1)],
          },
        ],
        sharedBasic: [k('filter_balance', 'Flt Bal', 'Bal Flt', 0, 127, 64, { bipolar: true })],
        sharedExpanded: [s('filter_routing', 'Routing', 'Ruta', ROUTING_CHOICES, 0, false), s('sat_type', 'Sat Type', 'Saturac.', SAT_CHOICES, 0, false, { aliases: { 10: 9, 12: 11, 14: 13 } }), b('cutoff_link', 'Cut Link', 'Cutoff Link', 1), k('kf_base_note', 'KF Base', 'Base Keyfoll', 0, 127, 36), k('fm_mode', 'FM Mode', 'Modo FM', 0, 3, 0), k('vel_reso1', 'Vel Reso 1', 'Vel Reso 1', 0, 127, 64, { bipolar: true }), k('vel_reso2', 'Vel Reso 2', 'Vel Reso 2', 0, 127, 64, { bipolar: true })],
      },
      {
        id: 'env', title: 'Envelopes (Filter / Amp)', titleEs: 'Envolventes (Filtro / Amp)', graphicType: 'env',
        instances: [
          {
            id: 'aenv', label: 'AMP',
            basic: [k('amp_attack', 'Attack', 'Ataque', 0, 127, 0), k('amp_decay', 'Decay', 'Decaim.', 0, 127, 127), k('amp_sustain', 'Sustain', 'Sostén', 0, 127, 127), k('amp_release', 'Release', 'Relajo', 0, 127, 12)],
            expanded: [k('amp_slope', 'Slope', 'Pendiente', 0, 127, 64), k('vel_amp', 'Vel Amp', 'Vel Amp', 0, 127, 64, { bipolar: true })],
          },
          {
            id: 'fenv', label: 'FILTER', labelEs: 'FILTRO',
            basic: [k('fenv_attack', 'Attack', 'Ataque', 0, 127, 0), k('fenv_decay', 'Decay', 'Decaim.', 0, 127, 46), k('fenv_sustain', 'Sustain', 'Sostén', 0, 127, 0), k('fenv_release', 'Release', 'Relajo', 0, 127, 127)],
            expanded: [k('fenv_slope', 'Slope', 'Pendiente', 0, 127, 64)],
          },
        ],
      },
      {
        id: 'lfo', title: 'LFO 1 / 2 / 3', titleEs: 'LFO 1 / 2 / 3', graphicType: 'lfo',
        instances: [
          {
            id: 'lfo1', label: 'LFO 1',
            basic: [k('lfo1_rate', 'Rate', 'Veloc.', 0, 127, 48), k('lfo1_shape', 'Shape', 'Forma', 0, 67, 1)],
            expanded: [k('lfo1_osc1', '-> Osc1', '-> Osc1', 0, 127, 64, { bipolar: true }), k('lfo1_osc2', '-> Osc2', '-> Osc2', 0, 127, 64, { bipolar: true }), k('lfo1_pw', '-> PW', '-> PW', 0, 127, 64, { bipolar: true }), k('lfo1_reso', '-> Reso', '-> Reso', 0, 127, 64, { bipolar: true }), k('lfo1_fgain', 'F.Gain', 'Gan. F', 0, 127, 64, { bipolar: true }), k('lfo1_keyfollow', 'Keyfoll.', 'Keyfoll.', 0, 127, 0), k('lfo1_sym', 'Symmetry', 'Simetría', 0, 127, 64, { bipolar: true }), b('lfo1_env_mode', 'Env Mode', 'Modo Env', 0), b('lfo1_trig', 'Trigger', 'Disparo', 0)],
          },
          {
            id: 'lfo2', label: 'LFO 2',
            basic: [k('lfo2_rate', 'Rate', 'Veloc.', 0, 127, 48), k('lfo2_shape', 'Shape', 'Forma', 0, 67, 1)],
            expanded: [k('lfo2_cut1', '-> Cut1', '-> Cut1', 0, 127, 64, { bipolar: true }), k('lfo2_cut2', '-> Cut2', '-> Cut2', 0, 127, 64, { bipolar: true }), k('lfo2_pan', '-> Pan', '-> Pan', 0, 127, 64, { bipolar: true }), k('lfo2_fm', '-> FM', '-> FM', 0, 127, 64, { bipolar: true }), k('lfo2_shape_amt', 'Shape Amt', 'Cant. Forma', 0, 127, 64, { bipolar: true }), k('lfo2_sym', 'Symmetry', 'Simetría', 0, 127, 64, { bipolar: true }), b('lfo2_env_mode', 'Env Mode', 'Modo Env', 0), b('lfo2_trig', 'Trigger', 'Disparo', 0)],
          },
          {
            id: 'lfo3', label: 'LFO 3',
            basic: [k('lfo3_rate', 'Rate', 'Veloc.', 0, 127, 92), k('lfo3_amount', 'Amount', 'Cant.', 0, 127, 0)],
            expanded: [k('lfo3_shape', 'Shape', 'Forma', 0, 67, 1), s('lfo3_dest', 'Dest', 'Destino', ['Osc 1', 'Both', 'Osc 2'], 1, false), k('lfo3_fade', 'Fade', 'Fade', 0, 127, 0)],
          },
        ],
      },
      {
        id: 'voice_arp', title: 'Voice & Arpeggiator', titleEs: 'Voces y Arpegiador',
        instances: [
          {
            id: 'voice', label: 'VOICE', labelEs: 'VOZ',
            basic: [k('unison', 'Unison', 'Unísono', 0, 16, 0), k('unison_detune', 'Uni Det', 'Desaf Uni', 0, 127, 48), k('portamento', 'Porta', 'Portam.', 0, 127, 0)],
            expanded: [k('unison_spread', 'Spread', 'Amplitud', 0, 127, 127), k('max_voices', 'Voices', 'Voces', 1, 32, 16), k('unison_lfo_phase', 'Uni Phase', 'Fase Uni', 0, 127, 64), k('transpose', 'Transpose', 'Transp.', 0, 127, 64, { bipolar: true }), k('bend_up', 'Bend +', 'Bend +', 0, 127, 66, { bipolar: true }), k('bend_down', 'Bend -', 'Bend -', 0, 127, 62, { bipolar: true }), k('part_volume', 'Part Vol', 'Vol. Parte', 0, 127, 127), k('punch', 'Punch', 'Punch', 0, 127, 64), s('key_mode', 'Key Mode', 'Modo Voz', KEY_MODE_CHOICES, 0, false)],
          },
          {
            id: 'arp', label: 'ARP 64',
            basic: [s('arp_mode', 'Arp Mode', 'Modo Arp', ARP_CHOICES, 0, false), s('arp_pattern', 'Pattern', 'Patrón', ARP_PAT_CHOICES, 0, true), s('arp_octaves', 'Octaves', 'Octavas', ARP_OCT_CHOICES, 0, false)],
            expanded: [b('arp_hold', 'Hold', 'Retener', 0), k('arp_length', 'Note Len', 'Duración', 0, 127, 64), k('arp_swing', 'Swing', 'Swing', 0, 127, 0), k('arp_clock', 'Clock', 'Reloj', 0, 15, 3)],
          },
        ],
      },
      {
        id: 'quick_fx', title: 'FX & Shimmer Send', titleEs: 'FX y Envío Shimmer',
        instances: [
          {
            id: 'sends', label: 'SENDS', labelEs: 'ENVÍOS',
            basic: [SHARED_FX.chorus_mix, SHARED_FX.fx_send, SHARED_FX.shimmer_amount],
          },
          {
            id: 'dist', label: 'DIST', labelEs: 'DIST',
            basic: [SHARED_FX.dist_type],
          },
        ],
      },
    ],
  },
  {
    tab: 'fx', row: 'fx',
    sections: [
      {
        id: 'dist_cho', title: 'Distortion, Boost & Chorus', titleEs: 'Distorsión, Realce y Chorus',
        basic: [k('dist_intensity', 'Dist Amt', 'Cant. Dist', 0, 127, 0), SHARED_FX.chorus_mix],
        expanded: [SHARED_FX.dist_type, k('analog_boost', 'Boost', 'Realce', 0, 127, 0), k('analog_boost_tune', 'Bst Tune', 'Frec Realce', 0, 127, 32), k('chorus_rate', 'Cho Rate', 'Vel Cho', 0, 127, 69), k('chorus_depth', 'Cho Dep', 'Prof Cho', 0, 127, 16), k('chorus_delay', 'Cho Delay', 'Retraso Cho', 0, 127, 127), k('chorus_feedback', 'Cho FB', 'FB Cho', 0, 127, 64), k('chorus_shape', 'Cho Shape', 'Forma Cho', 0, 127, 1)],
      },
      {
        id: 'phaser', title: 'Phaser & Vocoder', titleEs: 'Phaser y Vocoder',
        basic: [k('phaser_mix', 'Phs Mix', 'Mix Phs', 0, 127, 0), b('vocoder_mode', 'Vocoder', 'Vocoder', 0), s('phaser_mode', 'Phs Mode', 'Modo Phs', PHASER_MODE_CHOICES, 5, false, { aliases: { 6: 5 } })],
        expanded: [k('phaser_rate', 'Phs Rate', 'Vel Phs', 0, 127, 36), k('phaser_depth', 'Phs Dep', 'Prof Phs', 0, 127, 112), k('phaser_freq', 'Phs Freq', 'Frec Phs', 0, 127, 48), k('phaser_feedback', 'Phs FB', 'FB Phs', 0, 127, 64, { bipolar: true }), k('phaser_spread', 'Phs Spread', 'Disp. Phs', 0, 127, 127)],
      },
      {
        id: 'space', title: 'Delay / Reverb & Shimmer', titleEs: 'Delay / Reverb y Shimmer',
        basic: [SHARED_FX.fx_send, SHARED_FX.shimmer_amount, s('fx_mode', 'FX Mode', 'MODO FX', FX_CHOICES, 0, false)],
        expanded: [k('delay_time', 'Time', 'Tiempo', 0, 127, 64), k('delay_feedback', 'Feedback', 'Feedback', 0, 127, 0), s(DELAY_MODE_KEY, 'Delay Type', 'TIPO DLY', DELAY_MODE_CHOICES, 1, false), k('delay_clock', 'Dly Clock', 'Reloj Dly', 0, 19, 0), k('delay_depth', 'Mod/Room', 'Mod/Sala', 0, 127, 12), k('reverb_decay', 'Decay', 'Decaim.', 0, 127, 16), k('delay_color', 'Filter Damp', 'Amort. Filtro', 0, 127, 64), k('shimmer_mod', 'Shim Mod', 'Mod Shim', 0, 127, 0), b('shimmer_layers', 'Shim Layers', 'Capas Shim', 0)],
      },
      {
        id: 'eq', title: 'Output EQ', titleEs: 'EQ de Salida',
        basic: [k('eq_low_gain', 'Low', 'Graves', 0, 127, 64, { bipolar: true }), k('eq_mid_gain', 'Mid', 'Medios', 0, 127, 64, { bipolar: true }), k('eq_high_gain', 'High', 'Agudos', 0, 127, 64, { bipolar: true })],
        expanded: [k('eq_low_freq', 'Low Freq', 'Frec Graves', 0, 127, 43), k('eq_mid_freq', 'Mid Freq', 'Frec Medios', 0, 127, 71), k('eq_mid_q', 'Mid Q', 'Q Medios', 0, 127, 51), k('eq_high_freq', 'High Freq', 'Frec Agudos', 0, 127, 85)],
      },
    ],
  },
]);

const collectSectionSpecs = (sec, tab) => [
  ...(sec.basic || []), ...(sec.expanded || []), ...(sec.sharedBasic || []), ...(sec.sharedExpanded || []),
  ...((sec.instances || []).flatMap((inst) => [...(inst.basic || []), ...(inst.expanded || [])])),
].map((p) => ({ ...p, tab: p.tab ?? tab, block: p.block ?? sec.id }));

export const MIKROVIUS_BLOCKS = Object.freeze(MIKROVIUS_BLOCK_ROWS.flatMap((r) => r.sections));

// Flat list for the bridge and tests: first declaration of a key wins (quick_fx over space, etc.).
const specsByKey = new Map();
const addSpec = (p) => { if (!specsByKey.has(p.key)) specsByKey.set(p.key, p); };
MIKROVIUS_BLOCK_ROWS.forEach((r) => r.sections.forEach((sec) => collectSectionSpecs(sec, r.tab).forEach(addSpec)));
addSpec(owned(MIKROVIUS_MASTER_SPECS.balance, 'synth', 'master'));
addSpec(owned(MIKROVIUS_MASTER_SPECS.volume, 'synth', 'master'));
export const MIKROVIUS_PARAM_SPECS = Object.freeze([...specsByKey.values()]);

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
