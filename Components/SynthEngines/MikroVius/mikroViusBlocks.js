/**
 * ABDShared — Components/SynthEngines/MikroVius/mikroViusBlocks.js
 * UnitKit v2 Single Source of Truth (SSOT) for ABDMikroVius (mikrovius_synth).
 * 2-row compact Synthesis (3+3 blocks + standalone Master block) + FX tab + Archetype randomizer. < 195 lines.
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
const SAT_CHOICES = ['Off', 'Light', 'Soft', 'Mid', 'Hard', 'Digi', 'Shpr', 'Rect', 'Bit', 'Rate', 'LP', 'HP'];
const FX_CHOICES = ['OFF', 'DLY', 'REV2', 'REV3', 'REV4'];
const ARP_CHOICES = ['OFF', 'UP', 'DN', 'UD', 'PLY', 'RND', 'CHD'];
const SUB_SHAPE_CHOICES = ['SQR', 'TRI'];
const ARP_OCT_CHOICES = ['1 Oct', '2 Oct', '3 Oct', '4 Oct'];
const ARP_PAT_CHOICES = Array.from({ length: 64 }, (_, i) => `ROM ${String(i + 1).padStart(2, '0')}`);

const k = (key, label, labelEs, min, max, def, opts = {}) => ({
  id: key, key, role: 'continuous', label, labelEs, min, max, default: def, defaultValue: def,
  step: opts.step ?? 1, intStep: true, bipolar: Boolean(opts.bipolar), size: opts.big ? 'lg' : 'md',
});
const s = (key, label, labelEs, choices, def = 0, compact = false) => ({
  id: key, key, role: 'select', label, labelEs, min: 0, max: choices.length - 1,
  default: def, defaultValue: def, step: 1, intStep: true, choices, compact,
});
const b = (key, label, labelEs, def = 0) => ({
  id: key, key, role: 'boolean', label, labelEs, min: 0, max: 1, default: def, defaultValue: def, step: 1, intStep: true,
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
        id: 'lfo', title: 'LFO 1 / 2 / 3', titleEs: 'LFO 1 / 2 / 3', graphicType: 'lfo',
        instances: [
          {
            id: 'lfo1', label: 'LFO 1',
            basic: [k('lfo1_rate', 'Rate', 'Veloc.', 0, 127, 48, { big: true }), k('lfo1_shape', 'Shape', 'Forma', 0, 67, 1)],
            expanded: [k('lfo1_osc1', '-> Osc1', '-> Osc1', 0, 127, 64, { bipolar: true }), k('lfo1_osc2', '-> Osc2', '-> Osc2', 0, 127, 64, { bipolar: true }), k('lfo1_pw', '-> PW', '-> PW', 0, 127, 64, { bipolar: true }), k('lfo1_reso', '-> Reso', '-> Reso', 0, 127, 64, { bipolar: true })],
          },
          {
            id: 'lfo2', label: 'LFO 2',
            basic: [k('lfo2_rate', 'Rate', 'Veloc.', 0, 127, 48, { big: true }), k('lfo2_shape', 'Shape', 'Forma', 0, 67, 1)],
            expanded: [k('lfo2_cut1', '-> Cut1', '-> Cut1', 0, 127, 64, { bipolar: true }), k('lfo2_cut2', '-> Cut2', '-> Cut2', 0, 127, 64, { bipolar: true }), k('lfo2_pan', '-> Pan', '-> Pan', 0, 127, 64, { bipolar: true })],
          },
          {
            id: 'lfo3', label: 'LFO 3',
            basic: [k('lfo3_rate', 'Rate', 'Veloc.', 0, 127, 92), k('lfo3_amount', 'Amount', 'Cant.', 0, 127, 0)],
            expanded: [k('lfo3_shape', 'Shape', 'Forma', 0, 67, 1), k('lfo3_dest', 'Dest', 'Destino', 0, 2, 1)],
          },
        ],
      },
      {
        id: 'voice_arp', title: 'Voice & Arpeggiator', titleEs: 'Voces y Arpegiador',
        instances: [
          {
            id: 'voice', label: 'VOICE', labelEs: 'VOZ',
            basic: [k('unison', 'Unison', 'Unísono', 0, 16, 0), k('unison_detune', 'Uni Det', 'Desaf Uni', 0, 127, 48), k('portamento', 'Porta', 'Portam.', 0, 127, 0)],
            expanded: [k('unison_spread', 'Spread', 'Amplitud', 0, 127, 127), k('max_voices', 'Voices', 'Voces', 1, 32, 16), k('punch', 'Punch', 'Punch', 0, 127, 0)],
          },
          {
            id: 'arp', label: 'ARP 64',
            basic: [s('arp_mode', 'Arp Mode', 'Modo Arp', ARP_CHOICES, 0, true), s('arp_pattern', 'Pattern', 'Patrón', ARP_PAT_CHOICES, 0, true), s('arp_octaves', 'Octaves', 'Octavas', ARP_OCT_CHOICES, 0, true)],
            expanded: [b('arp_hold', 'Hold', 'Retener', 0), k('arp_length', 'Note Len', 'Duración', 0, 127, 64), k('arp_swing', 'Swing', 'Swing', 0, 127, 0), k('arp_clock', 'Clock', 'Reloj', 0, 15, 3)],
          },
        ],
      },
      {
        id: 'quick_fx', title: 'FX & Shimmer Send', titleEs: 'FX y Envío Shimmer',
        basic: [s('dist_type', 'Dist', 'Dist', SAT_CHOICES, 0, true), k('chorus_mix', 'Chorus', 'Chorus', 0, 127, 0), k('fx_send', 'FX Send', 'Envío FX', 0, 127, 0), k('shimmer_amount', 'Shimmer', 'Shimmer', 0, 127, 0)],
      },
    ],
  },
  {
    tab: 'synth', row: 'bottom',
    sections: [
      {
        id: 'osc', title: 'Oscillators 1 / 2', titleEs: 'Osciladores 1 / 2', graphicType: 'osc',
        sharedLabel: 'Shared / Mix', sharedLabelEs: 'Común / Mezcla',
        instances: [
          {
            id: 'osc1', label: 'OSC 1',
            basic: [k('osc1_shape', 'Shape', 'Forma', 0, 127, 64, { big: true }), k('osc1_wave', 'Wave', 'Onda WT', 0, 63, 0), k('osc1_semi', 'Semi', 'Semitono', 0, 127, 64, { bipolar: true })],
            expanded: [k('osc1_pw', 'Pulse W', 'Pulso', 0, 127, 0), k('osc1_keyfollow', 'Keyfoll.', 'Keyfoll.', 0, 127, 96, { bipolar: true })],
          },
          {
            id: 'osc2', label: 'OSC 2',
            basic: [k('osc2_shape', 'Shape', 'Forma', 0, 127, 64, { big: true }), k('osc2_detune', 'Detune', 'Desaf.', 0, 127, 32), k('osc2_fm', 'FM Amt', 'FM', 0, 127, 0)],
            expanded: [k('osc2_wave', 'Wave', 'Onda WT', 0, 63, 0), k('osc2_semi', 'Semi', 'Semitono', 0, 127, 64, { bipolar: true }), k('osc2_pw', 'Pulse W', 'Pulso', 0, 127, 0), b('osc2_sync', 'Sync', 'Sync', 0), k('osc2_keyfollow', 'Keyfoll.', 'Keyfoll.', 0, 127, 96, { bipolar: true })],
          },
        ],
        sharedBasic: [k('osc_balance', 'Osc Bal', 'Bal Osc', 0, 127, 0, { bipolar: true }), k('sub_vol', 'Sub', 'Sub Osc', 0, 127, 0), k('noise_vol', 'Noise', 'Ruido', 0, 127, 0)],
        sharedExpanded: [k('osc_vol', 'Osc Lvl', 'Nivel Osc', 0, 127, 64), s('sub_shape', 'Sub Wave', 'Onda Sub', SUB_SHAPE_CHOICES, 0, true), k('noise_color', 'Ns Color', 'Color Ruido', 0, 127, 64, { bipolar: true }), k('ring_vol', 'RingMod', 'RingMod', 0, 127, 0), k('osc3_vol', 'Osc3 Vol', 'Vol Osc3', 0, 127, 64), k('osc3_semi', 'Osc3 Semi', 'Semi Osc3', 0, 127, 64, { bipolar: true })],
      },
      {
        id: 'filters', title: 'Dual Filter & Saturation', titleEs: 'Doble Filtro y Saturación', graphicType: 'filter',
        sharedLabel: 'Shared', sharedLabelEs: 'Común',
        instances: [
          {
            id: 'flt1', label: 'FILT 1',
            basic: [k('cutoff1', 'Cutoff 1', 'Corte 1', 0, 127, 127, { big: true }), k('reso1', 'Reso 1', 'Reso 1', 0, 127, 0, { big: true }), s('filter1_mode', 'F1 Mode', 'Modo F1', FILTER1_CHOICES, 0, true)],
            expanded: [k('fenv1_amt', 'FEnv 1', 'Env F1', 0, 127, 0)],
          },
          {
            id: 'flt2', label: 'FILT 2',
            basic: [k('cutoff2', 'Cutoff 2', 'Corte 2', 0, 127, 64, { big: true }), k('reso2', 'Reso 2', 'Reso 2', 0, 127, 0, { big: true }), k('fenv2_amt', 'FEnv 2', 'Env F2', 0, 127, 0)],
            expanded: [],
          },
        ],
        sharedBasic: [k('filter_balance', 'Flt Bal', 'Bal Flt', 0, 127, 64, { bipolar: true })],
        sharedExpanded: [s('filter_routing', 'Routing', 'Ruta', ROUTING_CHOICES, 0, true), s('sat_type', 'Sat Type', 'Saturac.', SAT_CHOICES, 0, true)],
      },
      {
        id: 'env', title: 'Envelopes (Filter / Amp)', titleEs: 'Envolventes (Filtro / Amp)', graphicType: 'env',
        instances: [
          {
            id: 'aenv', label: 'AMP',
            basic: [k('amp_attack', 'Attack', 'Ataque', 0, 127, 0), k('amp_decay', 'Decay', 'Decaim.', 0, 127, 127), k('amp_sustain', 'Sustain', 'Sostén', 0, 127, 127), k('amp_release', 'Release', 'Relajo', 0, 127, 12)],
          },
          {
            id: 'fenv', label: 'FILTER', labelEs: 'FILTRO',
            basic: [k('fenv_attack', 'Attack', 'Ataque', 0, 127, 0), k('fenv_decay', 'Decay', 'Decaim.', 0, 127, 46), k('fenv_sustain', 'Sustain', 'Sostén', 0, 127, 0), k('fenv_release', 'Release', 'Relajo', 0, 127, 127)],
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
        basic: [s('dist_type', 'Dist Type', 'Tipo Dist', SAT_CHOICES, 0, true), k('dist_intensity', 'Dist Amt', 'Cant. Dist', 0, 127, 0), k('chorus_mix', 'Cho Mix', 'Mix Cho', 0, 127, 0)],
        expanded: [k('analog_boost', 'Boost', 'Realce', 0, 127, 0), k('analog_boost_tune', 'Bst Tune', 'Frec Realce', 0, 127, 32), k('chorus_rate', 'Cho Rate', 'Vel Cho', 0, 127, 69), k('chorus_depth', 'Cho Dep', 'Prof Cho', 0, 127, 16)],
      },
      {
        id: 'phaser', title: 'Phaser & Vocoder', titleEs: 'Phaser y Vocoder',
        basic: [k('phaser_mix', 'Phs Mix', 'Mix Phs', 0, 127, 0), b('vocoder_mode', 'Vocoder', 'Vocoder', 0)],
        expanded: [k('phaser_rate', 'Phs Rate', 'Vel Phs', 0, 127, 36), k('phaser_depth', 'Phs Dep', 'Prof Phs', 0, 127, 112), k('phaser_feedback', 'Phs FB', 'FB Phs', 0, 127, 64, { bipolar: true })],
      },
      {
        id: 'space', title: 'Delay / Reverb & Shimmer', titleEs: 'Delay / Reverb y Shimmer',
        basic: [s('fx_mode', 'Mode', 'Modo', FX_CHOICES, 0, true), k('fx_send', 'Send', 'Envío', 0, 127, 0, { big: true }), k('shimmer_amount', 'Shimmer', 'Shimmer', 0, 127, 0, { big: true })],
        expanded: [k('delay_time', 'Time', 'Tiempo', 0, 127, 64), k('delay_feedback', 'Feedback', 'Feedback', 0, 127, 0), k('delay_depth', 'Mod/Room', 'Mod/Sala', 0, 127, 0), k('reverb_decay', 'Decay', 'Decaim.', 0, 127, 16), k('shimmer_mod', 'Shim Mod', 'Mod Shim', 0, 127, 0)],
      },
    ],
  },
]);

const collectSectionSpecs = (sec, tab) => [
  ...(sec.basic || []), ...(sec.expanded || []), ...(sec.sharedBasic || []), ...(sec.sharedExpanded || []),
  ...((sec.instances || []).flatMap((inst) => [...(inst.basic || []), ...(inst.expanded || [])])),
].map((p) => ({ ...p, tab, block: sec.id }));

export const MIKROVIUS_BLOCKS = Object.freeze(MIKROVIUS_BLOCK_ROWS.flatMap((r) => r.sections));

const seenSpecKeys = new Set();
export const MIKROVIUS_PARAM_SPECS = Object.freeze([
  ...MIKROVIUS_BLOCK_ROWS.flatMap((r) => r.sections.flatMap((sec) => collectSectionSpecs(sec, r.tab))),
  { ...MIKROVIUS_MASTER_SPECS.balance, tab: 'synth', block: 'master' },
  { ...MIKROVIUS_MASTER_SPECS.volume, tab: 'synth', block: 'master' },
].filter((p) => !seenSpecKeys.has(p.key) && seenSpecKeys.add(p.key)));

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
