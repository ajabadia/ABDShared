/**
 * ABDShared — Components/SynthEngines/MikroVius/mikroViusSysexCodec.js
 * Access Virus A/B/C SysEx (267B) & raw 256B/265B patch codec for ABDMikroVius.
 * Strictly < 180 lines.
 */

export const VIRUS_SYSEX_SINGLE_SIZE = 267;
export const VIRUS_PATCH_SIZE = 256;
export const VIRUS_SHIM_SIZE = 8;

import { BYTE_TO_KEY, SHIM_KEYS } from './mikroViusByteKeys.js';

// The tables live in mikroViusByteKeys.js and mirror kParamMap in the engine.
export { SHIM_KEYS };

// Keys that left kParamMap (docs/SYSEX_AND_PARAMS.md 3.2). Old JSON presets and
// state dumps still carry them; SysEx keeps the bytes, so only names must move.
// A live control key receives the value. `byte_N` keeps it in the raw patch byte
// when that byte has no control: lfo1_mode (70) and lfo2_mode (82) are not read by
// the DSP, so no control holds them, but the byte travels in the patch unchanged.
export const MIKROVIUS_RETIRED_KEYS = Object.freeze({
  cutoff: 'cutoff1', resonance: 'reso1', volume: 'patch_volume',
  attack: 'amp_attack', decay: 'amp_decay', sustain: 'amp_sustain', release: 'amp_release',
  lfo1_mode: 'byte_70', lfo2_mode: 'byte_82',
});

export function migrateMikroViusParams(params = {}) {
  const out = { ...params };
  for (const [oldKey, newKey] of Object.entries(MIKROVIUS_RETIRED_KEYS)) {
    if (!(oldKey in out)) continue;
    if (!(newKey in out)) out[newKey] = out[oldKey];
    delete out[oldKey];
  }
  return out;
}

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
