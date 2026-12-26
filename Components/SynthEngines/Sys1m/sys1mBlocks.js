/**
 * ABDShared — Components/SynthEngines/Sys1m/sys1mBlocks.js
 * Semantic UnitKit v2/v3 block rows for all 71 Roland SYSTEM-1m parameters.
 * Strictly < 85 lines.
 */

import { SYS1M_PARAM_LOOKUP } from './sys1mParamSpecs.js';

const sp = (id, extra = {}) => {
  const p = SYS1M_PARAM_LOOKUP.get(id);
  if (!p) return { key: id, ...extra };
  const role = p.type === 'boolean'
    ? 'boolean'
    : (p.type === 'choice' ? (p.choices?.length <= 4 ? 'choice' : 'select') : 'continuous');
  return {
    key: p.id, label: p.shortName || p.name, role, min: p.min, max: p.max, defaultValue: p.default,
    unit: p.unit === 'enum' ? '' : (p.unit || ''), bipolar: p.type === 'bipolar',
    log: p.curve === 'Exp', choices: p.choices, intStep: p.type === 'integer', ...extra,
  };
};

export const SYS1M_BLOCK_ROWS = [
  {
    row: 'top',
    sections: [
      {
        id: 'lfo', title: 'LFO', titleEs: 'LFO',
        basic: [sp('lfo_wave'), sp('lfo_rate', { size: 'md' }), sp('lfo_fade_time'), sp('lfo_pitch_depth'), sp('lfo_filter_depth'), sp('lfo_amp_depth')],
        expanded: [sp('lfo_key_trig'), sp('jack_lfo_sync_in')],
      },
      {
        id: 'osc1', title: 'OSC 1', titleEs: 'OSC 1',
        basic: [sp('osc1_wave'), sp('osc1_variant'), sp('osc1_range'), sp('osc1_color', { size: 'md' }), sp('osc1_cross_mod'), sp('osc1_color_mod')],
        expanded: [sp('jack_osc1_sync_in')],
      },
      {
        id: 'osc2', title: 'OSC 2', titleEs: 'OSC 2',
        basic: [sp('osc2_wave'), sp('osc2_variant'), sp('osc2_range'), sp('osc2_color', { size: 'md' }), sp('osc2_fine'), sp('osc2_color_mod')],
        expanded: [sp('osc2_coarse'), sp('osc2_ring'), sp('osc2_sync'), sp('jack_ring_in')],
      },
      {
        id: 'mixer', title: 'MIXER', titleEs: 'MEZCLADOR',
        basic: [sp('mix_osc1'), sp('mix_osc2'), sp('mix_sub'), sp('mix_noise'), sp('sub_type'), sp('noise_type')],
        expanded: [sp('jack_ext_in')],
      },
    ],
  },
  {
    row: 'bottom',
    sections: [
      {
        id: 'pitchVoice', title: 'PITCH & VOICE', titleEs: 'PITCH Y VOZ',
        basic: [sp('pitch_env_depth'), sp('pitch_env_attack'), sp('pitch_env_decay'), sp('voice_mode'), sp('portamento'), sp('legato')],
        expanded: [sp('tempo_sync'), sp('bend_range'), sp('mod_assign'), sp('transpose_st'), sp('master_pan'), sp('master_volume')],
      },
      {
        id: 'filter', title: 'VCF & FILTER ENV', titleEs: 'FILTRO Y ENV',
        basic: [sp('lpf_cutoff', { size: 'lg' }), sp('lpf_res', { size: 'md' }), sp('hpf_cutoff'), sp('lpf_type'), sp('filter_env_depth'), sp('filter_key_follow')],
        expanded: [sp('filter_attack'), sp('filter_decay'), sp('filter_sustain'), sp('filter_release'), sp('jack_filter_lfo_in'), sp('jack_filter_env_in')],
      },
      {
        id: 'amp', title: 'AMP & TONE', titleEs: 'AMP Y TONO',
        basic: [sp('amp_attack'), sp('amp_decay'), sp('amp_sustain'), sp('amp_release'), sp('amp_tone'), sp('amp_crusher')],
        expanded: [sp('patch_level_db'), sp('jack_amp_env_in')],
      },
      {
        id: 'efx', title: 'DELAY & REVERB', titleEs: 'DELAY Y REVERB',
        basic: [sp('delay_level'), sp('delay_time'), sp('reverb_level')],
        expanded: [sp('delay_type'), sp('delay_lpf'), sp('reverb_type'), sp('reverb_predelay')],
      },
    ],
  },
];

export function buildSys1mBlocks() {
  return SYS1M_BLOCK_ROWS.flatMap((row) => row.sections);
}
