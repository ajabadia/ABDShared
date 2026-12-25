/**
 * ABDShared — Components/SynthEngines/Pro008/pro008SysexCodec.js
 * Behringer Pro-800 SysEx v109/v110/v111 parser & builder (7->8 bit Korg-style).
 * Strictly < 200 lines.
 */

const PRO800_HEADER = [0x00, 0x20, 0x32, 0x00, 0x01, 0x24, 0x00];
const STORAGE_CODE = [0xa5, 0x16, 0x61, 0x00];
const CMD_PATCH = 0x78;

const U16_MAP = [
  ['oscAFreq', 5], ['oscALevel', 7], ['oscAPulseWidth', 9], ['oscBFreq', 11], ['oscBLevel', 13],
  ['oscBPulseWidth', 15], ['oscBFineFreq', 17], ['filterCutoff', 19], ['filterResonance', 21],
  ['filterEnvAmount', 23], ['filterRelease', 25], ['filterSustain', 27], ['filterDecay', 29],
  ['filterAttack', 31], ['ampRelease', 33], ['ampSustain', 35], ['ampDecay', 37], ['ampAttack', 39],
  ['polyModFilterEnv', 41], ['polyModOscB', 43], ['lfoFreq', 45], ['lfoAmount', 47],
  ['glideAmount', 49], ['ampVelocity', 51], ['filterVelocity', 53], ['modDelay', 76],
  ['vibratoSpeed', 78], ['vibratoAmount', 80], ['unisonDetune', 82], ['noiseAmount', 142],
  ['vcaAftertouch', 144], ['vcfAftertouch', 146],
];

const BOOL_MAP = [
  ['oscASaw', 55], ['oscATri', 56], ['oscARect', 57], ['oscBSaw', 58], ['oscBTri', 59],
  ['oscBRect', 60], ['oscASync', 61], ['polyModDestFreqA', 62], ['polyModDestFilter', 63],
  ['lfoRange', 65], ['filterEnvShape', 68], ['filterEnvSpeed', 69], ['ampEnvShape', 70],
  ['unison', 71], ['ampEnvSpeed', 148],
];

export function unpack7to8(packed) {
  const out = [];
  let src = 0;
  while (src < packed.length) {
    const col = packed[src++];
    for (let i = 0; i < 7 && src < packed.length; i += 1) {
      out.push((packed[src++] & 0x7f) | (((col >> i) & 1) << 7));
    }
  }
  return new Uint8Array(out);
}

export function pack8to7(raw) {
  const out = [];
  let src = 0;
  while (src < raw.length) {
    const colIdx = out.length;
    out.push(0);
    let col = 0;
    for (let i = 0; i < 7 && src < raw.length; i += 1) {
      const b = raw[src++];
      if (b & 0x80) col |= 1 << i;
      out.push(b & 0x7f);
    }
    out[colIdx] = col;
  }
  return new Uint8Array(out);
}

function decodeBlob(d) {
  if (!d || d.length < 150) return null;
  const ver = d[4];
  const params = {};
  for (const [key, off] of U16_MAP) params[key] = ((d[off] | (d[off + 1] << 8)) * 127) / 65535;
  for (const [key, off] of BOOL_MAP) params[key] = d[off] ? 1 : 0;
  params.lfoShape = Math.min(5, d[64]);
  const lfoMask = d[66] & 0x7f;
  params.lfoDest = lfoMask;
  params.lfoOscTarget = (lfoMask & 24) === 8 ? 1 : ((lfoMask & 24) === 16 ? 2 : 0);
  params.filterKeyTrack = Math.min(2, d[67]);
  params.bendTarget = Math.min(3, d[72] ?? 1);
  params.modWheelAmount = Math.min(3, d[73] ?? 0);
  params.oscAFreqMode = (d[74] ?? 0) <= 2 ? d[74] : 0;
  params.oscBFreqMode = (d[75] ?? 0) <= 2 ? d[75] : 0;
  params.modWheelTarget = d[84] ? 1 : 0;
  params.chordNotes = [];
  for (let i = 0; i < 8; i += 1) { const v = d[86 + i]; params.chordNotes.push(v <= 127 ? v : 255); }
  params.tunePerNoteCents = [];
  const dview = new DataView(d.buffer, d.byteOffset, d.byteLength);
  for (let i = 0; i < 12; i += 1) {
    const v = dview.getFloat32(94 + i * 4, true);
    params.tunePerNoteCents.push(Number.isFinite(v) ? Math.round(Math.max(-100, Math.min(100, v * 100)) * 100) / 100 : 0);
  }
  params.arpMode = Math.min(6, d[149]);
  if (ver >= 0x6e && d.length >= 168) params.lfoAftertouch = ((d[166] | (d[167] << 8)) * 127) / 65535;
  if (ver >= 0x6f && d.length >= 173) {
    params.voiceSpread = d[168] ? 1 : 0;
    params.filterKeyTrackRef = Math.min(5, d[169] ?? 3);
    params.glideMode = d[170] ? 1 : 0;
    params.pitchbendRange = Math.min(127, ((d[171] | (d[172] << 8)) * 127) / 24576);
  }
  let name = '';
  for (let i = 0; i < 16 && 150 + i < d.length; i += 1) {
    const c = d[150 + i];
    if (c === 0x00 || c === 0x7f || c === 0x80) break;
    if (c >= 0x20 && c <= 0x7e) name += String.fromCharCode(c);
  }
  return { name: name.trim() || 'SysEx Patch', params };
}

export function parsePro008Syx(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const out = [];
  for (let pos = 0; pos < data.length; pos += 1) {
    if (data[pos] !== 0xf0) continue;
    let end = pos + 1;
    while (end < data.length && data[end] !== 0xf7) end += 1;
    if (end >= data.length) break;
    const len = end - pos + 1;
    const hdrOk = len > 12 && PRO800_HEADER.every((b, i) => data[pos + 1 + i] === b) && data[pos + 8] === CMD_PATCH;
    if (hdrOk) {
      const slot = (data[pos + 9] & 0x7f) + (data[pos + 10] & 0x7f) * 128;
      const decoded = decodeBlob(unpack7to8(data.subarray(pos + 11, end)));
      if (decoded) out.push({ slot, ...decoded });
    }
    pos = end;
  }
  return out;
}

export function buildPro008Syx(params = {}, name = 'Init Saw', slot = 0) {
  const raw = new Uint8Array(173);
  STORAGE_CODE.forEach((b, i) => { raw[i] = b; });
  raw[4] = 0x6f;
  for (const [key, off] of U16_MAP) {
    const u = Math.max(0, Math.min(1, Number(params[key] ?? 0) / 127));
    const v16 = Math.round(u * 65535);
    raw[off] = v16 & 0xff;
    raw[off + 1] = (v16 >> 8) & 0xff;
  }
  for (const [key, off] of BOOL_MAP) raw[off] = (params[key] ?? 0) >= 0.5 ? 1 : 0;
  raw[64] = Math.max(0, Math.min(5, Math.round(params.lfoShape ?? 1)));
  let lfoMask = Math.max(0, Math.min(127, Math.round(Number(params.lfoDest ?? 0))));
  const oscT = Math.max(0, Math.min(2, Math.round(Number(params.lfoOscTarget ?? 0))));
  if ((lfoMask & 24) === 0 && oscT !== 0) lfoMask |= oscT === 1 ? 8 : 16;
  raw[66] = lfoMask;
  raw[67] = Math.max(0, Math.min(2, Math.round(params.filterKeyTrack ?? 1)));
  raw[72] = Math.max(0, Math.min(3, Math.round(params.bendTarget ?? 1)));
  raw[73] = Math.max(0, Math.min(3, Math.round(params.modWheelAmount ?? 0)));
  raw[74] = Math.max(0, Math.min(2, Math.round(params.oscAFreqMode ?? 0)));
  raw[75] = Math.max(0, Math.min(2, Math.round(params.oscBFreqMode ?? 0)));
  raw[84] = (params.modWheelTarget ?? 0) >= 0.5 ? 1 : 0;
  const chord = Array.isArray(params.chordNotes) ? params.chordNotes : [];
  for (let i = 0; i < 8; i += 1) {
    const n = Number(chord[i]);
    raw[86 + i] = Number.isFinite(n) && n >= 0 && n <= 127 ? Math.round(n) : (i === 0 && chord.length === 0 ? 0 : 255);
  }
  raw[149] = Math.max(0, Math.min(6, Math.round(params.arpMode ?? 0)));
  const tuneView = new DataView(raw.buffer);
  const tune = Array.isArray(params.tunePerNoteCents) ? params.tunePerNoteCents : [];
  for (let i = 0; i < 12; i += 1) {
    const c = Number(tune[i]);
    tuneView.setFloat32(94 + i * 4, Number.isFinite(c) ? Math.max(-100, Math.min(100, c)) / 100 : 0, true);
  }
  const clean = String(name || 'Init Saw').slice(0, 16);
  for (let i = 0; i < clean.length; i += 1) raw[150 + i] = clean.charCodeAt(i) & 0x7f;
  const lat = Math.round(Math.max(0, Math.min(1, Number(params.lfoAftertouch ?? 0) / 127)) * 65535);
  raw[166] = lat & 0xff; raw[167] = (lat >> 8) & 0xff;
  raw[168] = (params.voiceSpread ?? 1) >= 0.5 ? 1 : 0;
  raw[169] = Math.max(0, Math.min(5, Math.round(params.filterKeyTrackRef ?? 3)));
  raw[170] = (params.glideMode ?? 0) >= 0.5 ? 1 : 0;
  const pbr = Math.round(Math.max(0, Math.min(1, Number(params.pitchbendRange ?? 24) / 127)) * 24576);
  raw[171] = pbr & 0xff; raw[172] = (pbr >> 8) & 0xff;

  const packed = pack8to7(raw);
  const s = Math.max(0, Math.min(399, Number(slot) || 0));
  const msg = new Uint8Array(12 + packed.length);
  msg[0] = 0xf0;
  PRO800_HEADER.forEach((b, i) => { msg[1 + i] = b; });
  msg[8] = CMD_PATCH;
  msg[9] = s % 128;
  msg[10] = Math.floor(s / 128);
  msg.set(packed, 11);
  msg[msg.length - 1] = 0xf7;
  return msg;
}
