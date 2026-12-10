/**
 * ABDShared — Components/SynthEngines/MikroVius/mikroViusSysexCodec.js
 * Access Virus A/B/C SysEx (267B) & raw 256B/265B patch codec for ABDMikroVius.
 * Strictly < 180 lines.
 */

export const VIRUS_SYSEX_SINGLE_SIZE = 267;
export const VIRUS_PATCH_SIZE = 256;
export const VIRUS_SHIM_SIZE = 8;

const BYTE_TO_KEY = Object.freeze([
  [5, 'portamento'], [7, 'part_volume'], [10, 'pan'],
  [17, 'osc1_shape'], [18, 'osc1_pw'], [19, 'osc1_wave'], [20, 'osc1_semi'], [21, 'osc1_keyfollow'],
  [22, 'osc2_shape'], [23, 'osc2_pw'], [24, 'osc2_wave'], [25, 'osc2_semi'], [26, 'osc2_detune'],
  [27, 'osc2_fm'], [28, 'osc2_sync'], [31, 'osc2_keyfollow'],
  [33, 'osc_balance'], [34, 'sub_vol'], [35, 'sub_shape'], [36, 'osc_vol'], [37, 'noise_vol'],
  [38, 'ring_vol'], [39, 'noise_color'],
  [40, 'cutoff1'], [41, 'cutoff2'], [42, 'reso1'], [43, 'reso2'], [44, 'fenv1_amt'], [45, 'fenv2_amt'],
  [46, 'filter_kf1'], [47, 'filter_kf2'], [48, 'filter_balance'], [49, 'sat_type'],
  [51, 'filter1_mode'], [52, 'filter2_mode'], [53, 'filter_routing'],
  [54, 'fenv_attack'], [55, 'fenv_decay'], [56, 'fenv_sustain'], [57, 'fenv_slope'], [58, 'fenv_release'],
  [59, 'amp_attack'], [60, 'amp_decay'], [61, 'amp_sustain'], [62, 'amp_slope'], [63, 'amp_release'],
  [67, 'lfo1_rate'], [68, 'lfo1_shape'], [74, 'lfo1_osc1'], [75, 'lfo1_osc2'], [76, 'lfo1_pw'], [77, 'lfo1_reso'],
  [79, 'lfo2_rate'], [80, 'lfo2_shape'], [88, 'lfo2_cut1'], [89, 'lfo2_cut2'], [90, 'lfo2_pan'],
  [91, 'patch_volume'], [93, 'transpose'], [94, 'key_mode'],
  [97, 'unison'], [98, 'unison_detune'], [99, 'unison_spread'],
  [105, 'chorus_mix'], [106, 'chorus_rate'], [107, 'chorus_depth'], [108, 'chorus_delay'], [109, 'chorus_feedback'],
  [112, 'fx_mode'], [113, 'fx_send'], [114, 'delay_time'], [115, 'delay_feedback'],
  [116, 'reverb_decay'], [117, 'delay_depth'], [118, 'reverb_damping'], [119, 'delay_color'],
  [129, 'arp_mode'], [130, 'arp_pattern'], [131, 'arp_octaves'], [132, 'arp_hold'],
  [133, 'arp_length'], [134, 'arp_swing'],
  [135, 'lfo3_rate'], [136, 'lfo3_shape'], [139, 'lfo3_dest'], [140, 'lfo3_amount'],
  [145, 'arp_clock'], [148, 'delay_clock'], [164, 'punch'],
  [169, 'osc3_mode'], [170, 'osc3_vol'], [171, 'osc3_semi'], [172, 'osc3_detune'],
  [213, 'phaser_mix'], [214, 'phaser_rate'], [215, 'phaser_depth'], [216, 'phaser_freq'], [217, 'phaser_feedback'],
  [225, 'analog_boost'], [226, 'analog_boost_tune'],
  [228, 'dist_type'], [229, 'dist_intensity'], [230, 'vocoder_mode'],
]);

const SHIM_KEYS = Object.freeze([
  'shimmer_amount', 'shimmer_layers', 'shimmer_grain', 'shimmer_tone',
  'shimmer_mod', 'shimmer_width', 'shimmer_tail', 'shimmer_swell',
]);

export function bytesToHex(u8) {
  let out = '';
  for (let i = 0; i < u8.length; i++) out += (u8[i] & 0xff).toString(16).padStart(2, '0').toUpperCase();
  return out;
}

export function hexToBytes256(hex) {
  if (typeof hex !== 'string' || hex.length < VIRUS_PATCH_SIZE * 2) return null;
  const out = new Uint8Array(VIRUS_PATCH_SIZE);
  for (let i = 0; i < VIRUS_PATCH_SIZE; i++) {
    const v = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (!Number.isFinite(v)) return null;
    out[i] = v & 0x7f;
  }
  return out;
}

export function extractPatchName(bytes) {
  let s = '';
  for (let i = 240; i < 250; i++) {
    const b = bytes[i] & 0x7f;
    if (b === 0) break;
    if (b >= 32 && b <= 126) s += String.fromCharCode(b);
  }
  return s.trim() || 'Init Saw';
}

export function computeVirusChecksum(msg) {
  let sum = 0;
  for (let i = 5; i < 265; i++) sum += msg[i] & 0xff;
  return sum & 0x7f;
}

export function unpackMikroViusBytesToFlatParams(bytes, out = {}, shim = null) {
  for (let i = 0; i < VIRUS_PATCH_SIZE && i < bytes.length; i++) {
    out[`byte_${i}`] = bytes[i] & 0x7f;
  }
  for (const [idx, key] of BYTE_TO_KEY) {
    if (idx < bytes.length) out[key] = bytes[idx] & 0x7f;
  }
  if (Array.isArray(shim) || ArrayBuffer.isView(shim)) {
    for (let i = 0; i < VIRUS_SHIM_SIZE && i < shim.length; i++) {
      out[`shim_${i}`] = shim[i] & 0x7f;
      out[SHIM_KEYS[i]] = shim[i] & 0x7f;
    }
  }
  return out;
}

export function unpackMikroViusHexToFlatParams(hex, out = {}) {
  const bytes = hexToBytes256(hex);
  if (!bytes) return out;
  return unpackMikroViusBytesToFlatParams(bytes, out);
}

export function encodeMikroViusSingleSyx(name, stateOrBytes = {}, deviceId = 0x10, bank = 0, prog = 0) {
  const patchBytes = new Uint8Array(VIRUS_PATCH_SIZE);
  if (stateOrBytes instanceof Uint8Array && stateOrBytes.length >= VIRUS_PATCH_SIZE) {
    for (let i = 0; i < VIRUS_PATCH_SIZE; i++) patchBytes[i] = stateOrBytes[i] & 0x7f;
  } else if (stateOrBytes && typeof stateOrBytes === 'object') {
    patchBytes[0] = 7; patchBytes[7] = 127; patchBytes[10] = 64; patchBytes[17] = 64; patchBytes[21] = 96;
    patchBytes[22] = 64; patchBytes[26] = 32; patchBytes[31] = 96; patchBytes[36] = 64; patchBytes[40] = 127;
    patchBytes[59] = 0; patchBytes[60] = 127; patchBytes[61] = 127; patchBytes[63] = 12; patchBytes[91] = 100;
    for (let i = 0; i < VIRUS_PATCH_SIZE; i++) {
      const bv = stateOrBytes[`byte_${i}`];
      if (Number.isFinite(bv)) patchBytes[i] = Math.max(0, Math.min(127, Math.round(bv)));
    }
    for (const [idx, key] of BYTE_TO_KEY) {
      const kv = stateOrBytes[key];
      if (Number.isFinite(kv)) patchBytes[idx] = Math.max(0, Math.min(127, Math.round(kv)));
    }
  }
  if (typeof name === 'string' && name.length > 0) {
    const clean = name.slice(0, 10).padEnd(10, ' ');
    for (let i = 0; i < 10; i++) patchBytes[240 + i] = clean.charCodeAt(i) & 0x7f;
  }
  const msg = new Uint8Array(VIRUS_SYSEX_SINGLE_SIZE);
  msg[0] = 0xf0; msg[1] = 0x00; msg[2] = 0x20; msg[3] = 0x33; msg[4] = 0x01;
  msg[5] = deviceId & 0x7f; msg[6] = 0x10; msg[7] = bank & 0x7f; msg[8] = prog & 0x7f;
  msg.set(patchBytes, 9);
  msg[265] = computeVirusChecksum(msg);
  msg[266] = 0xf7;
  return msg;
}

export function parseMikroViusSyxBuffer(buffer) {
  const u8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer || 0);
  const patches = [];
  for (let i = 0; i + VIRUS_SYSEX_SINGLE_SIZE <= u8.length; i++) {
    if (u8[i] === 0xf0 && u8[i + 1] === 0x00 && u8[i + 2] === 0x20 && u8[i + 3] === 0x33
        && u8[i + 4] === 0x01 && u8[i + 6] === 0x10 && u8[i + 266] === 0xf7) {
      const raw = new Uint8Array(VIRUS_PATCH_SIZE);
      for (let k = 0; k < VIRUS_PATCH_SIZE; k++) raw[k] = u8[i + 9 + k] & 0x7f;
      const name = extractPatchName(raw);
      patches.push({
        name,
        syxHex: bytesToHex(raw),
        bytes: Array.from(raw),
        shim: [0, 0, 100, 64, 0, 0, 0, 57],
        params: unpackMikroViusBytesToFlatParams(raw),
      });
      i += VIRUS_SYSEX_SINGLE_SIZE - 1;
    }
  }
  if (!patches.length && (u8.length === VIRUS_PATCH_SIZE || u8.length === 265)) {
    const raw = u8.subarray(0, VIRUS_PATCH_SIZE).map((v) => v & 0x7f);
    const shim = u8.length === 265 ? Array.from(u8.subarray(256, 264), (v) => v & 0x7f) : [0, 0, 100, 64, 0, 0, 0, 57];
    patches.push({
      name: extractPatchName(raw),
      syxHex: bytesToHex(raw),
      bytes: Array.from(raw),
      shim,
      params: unpackMikroViusBytesToFlatParams(raw, {}, shim),
    });
  }
  return patches;
}
