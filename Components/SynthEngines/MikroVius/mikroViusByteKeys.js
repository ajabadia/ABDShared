/**
 * ABDShared — Components/SynthEngines/MikroVius/mikroViusByteKeys.js
 * Byte -> patch key and shimmer key tables. They mirror kParamMap in
 * MikroViusPatch.cpp; Tests/mikroViusSysExRoundTrip.test.js keeps them in step
 * by packing a patch to SysEx and comparing every mapped byte.
 */

// [byte, key] for the 142 patch bytes the engine maps.
export const BYTE_TO_KEY = Object.freeze([
  [5, 'portamento'], [7, 'part_volume'], [10, 'pan'], [17, 'osc1_shape'], [18, 'osc1_pw'], [19, 'osc1_wave'],
  [20, 'osc1_semi'], [21, 'osc1_keyfollow'], [22, 'osc2_shape'], [23, 'osc2_pw'], [24, 'osc2_wave'],
  [25, 'osc2_semi'], [26, 'osc2_detune'], [27, 'osc2_fm'], [28, 'osc2_sync'], [29, 'osc2_fenv_pitch'],
  [30, 'osc2_fenv_fm'], [31, 'osc2_keyfollow'], [33, 'osc_balance'], [34, 'sub_vol'], [35, 'sub_shape'],
  [36, 'osc_vol'], [37, 'noise_vol'], [38, 'ring_vol'], [39, 'noise_color'], [40, 'cutoff1'], [41, 'cutoff2'],
  [42, 'reso1'], [43, 'reso2'], [44, 'fenv1_amt'], [45, 'fenv2_amt'], [46, 'filter_kf1'], [47, 'filter_kf2'],
  [48, 'filter_balance'], [49, 'sat_type'], [51, 'filter1_mode'], [52, 'filter2_mode'], [53, 'filter_routing'],
  [54, 'fenv_attack'], [55, 'fenv_decay'], [56, 'fenv_sustain'], [57, 'fenv_slope'], [58, 'fenv_release'],
  [59, 'amp_attack'], [60, 'amp_decay'], [61, 'amp_sustain'], [62, 'amp_slope'], [63, 'amp_release'],
  [67, 'lfo1_rate'], [68, 'lfo1_shape'], [69, 'lfo1_env_mode'], [71, 'lfo1_sym'], [72, 'lfo1_keyfollow'],
  [73, 'lfo1_trig'], [74, 'lfo1_osc1'], [75, 'lfo1_osc2'], [76, 'lfo1_pw'], [77, 'lfo1_reso'],
  [78, 'lfo1_fgain'], [79, 'lfo2_rate'], [80, 'lfo2_shape'], [81, 'lfo2_env_mode'], [83, 'lfo2_sym'],
  [85, 'lfo2_trig'], [86, 'lfo2_shape_amt'], [87, 'lfo2_fm'], [88, 'lfo2_cut1'], [89, 'lfo2_cut2'],
  [90, 'lfo2_pan'], [91, 'patch_volume'], [93, 'transpose'], [94, 'key_mode'], [97, 'unison'],
  [98, 'unison_detune'], [99, 'unison_spread'], [100, 'unison_lfo_phase'], [105, 'chorus_mix'],
  [106, 'chorus_rate'], [107, 'chorus_depth'], [108, 'chorus_delay'], [109, 'chorus_feedback'],
  [110, 'chorus_shape'], [112, 'fx_mode'], [113, 'fx_send'], [114, 'delay_time'], [115, 'delay_feedback'],
  [116, 'reverb_decay'], [117, 'delay_depth'], [118, 'reverb_damping'], [119, 'delay_color'],
  [129, 'arp_mode'], [130, 'arp_pattern'], [131, 'arp_octaves'], [132, 'arp_hold'], [133, 'arp_length'],
  [134, 'arp_swing'], [135, 'lfo3_rate'], [136, 'lfo3_shape'], [139, 'lfo3_dest'], [140, 'lfo3_amount'],
  [141, 'lfo3_fade'], [145, 'arp_clock'], [148, 'delay_clock'], [154, 'bend_up'], [155, 'bend_down'],
  [158, 'fenv_pol1'], [159, 'fenv_pol2'], [160, 'cutoff_link'], [161, 'kf_base_note'], [162, 'fm_mode'],
  [163, 'init_phase'], [164, 'punch'], [167, 'vocoder_mode'], [169, 'osc3_mode'], [170, 'osc3_vol'],
  [171, 'osc3_semi'], [172, 'osc3_detune'], [173, 'eq_low_freq'], [174, 'eq_high_freq'],
  [175, 'vel_osc1_shape'], [176, 'vel_osc2_shape'], [177, 'vel_pw'], [178, 'vel_fm'], [184, 'vel_reso1'],
  [185, 'vel_reso2'], [188, 'vel_amp'], [212, 'phaser_mode'], [213, 'phaser_mix'], [214, 'phaser_rate'],
  [215, 'phaser_depth'], [216, 'phaser_freq'], [217, 'phaser_feedback'], [218, 'phaser_spread'],
  [220, 'eq_mid_gain'], [221, 'eq_mid_freq'], [222, 'eq_mid_q'], [223, 'eq_low_gain'], [224, 'eq_high_gain'],
  [225, 'analog_boost'], [226, 'analog_boost_tune'], [228, 'dist_type'], [229, 'dist_intensity'],
]);

// shimmer::kAmount..kSwell in MikroViusPatch.h.
export const SHIM_KEYS = Object.freeze([
  'shimmer_amount', 'shimmer_layers', 'shimmer_grain', 'shimmer_tone',
  'shimmer_mod', 'shimmer_width', 'shimmer_tail', 'shimmer_swell',
]);
