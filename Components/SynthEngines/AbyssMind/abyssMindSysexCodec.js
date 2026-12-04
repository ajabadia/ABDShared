/**
 * ABDShared — Components/SynthEngines/AbyssMind/abyssMindSysexCodec.js
 * Behringer DeepMind 12 SysEx (.syx 291/242 bytes) & .abdbank JSON encoder/decoder.
 * Strictly < 165 lines. Zero emojis.
 */

import { decodeDeepMindFxRaw242 } from './abyssMindFxCodec.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const expMap = (n, lo, hi) => lo * Math.pow(hi / lo, clamp(n, 0, 1));
const expUnmap = (v, lo, hi) => clamp(Math.log(Math.max(v, lo) / lo) / Math.log(hi / lo), 0, 1);

export function unpackDeepMind7Bit(bytes, offset, length) {
  const out = new Uint8Array(242);
  let r = offset, w = 0;
  const end = Math.min(bytes.length, offset + length);
  while (r < end && w < 242) {
    const msb = bytes[r++];
    for (let k = 0; k < 7 && r < end && w < 242; k++) {
      let v = bytes[r++] & 0x7f;
      if (msb & (1 << k)) v |= 0x80;
      out[w++] = v;
    }
  }
  return out;
}

export function packDeepMind7Bit(raw242) {
  const out = [];
  for (let r = 0; r < 242;) {
    let msb = 0;
    const chunk = [];
    for (let k = 0; k < 7 && r < 242; k++) {
      const v = raw242[r++] & 0xff;
      if (v & 0x80) msb |= (1 << k);
      chunk.push(v & 0x7f);
    }
    out.push(msb, ...chunk);
  }
  return Uint8Array.from(out);
}

export function bytesToHex(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i++) s += (u8[i] & 0xff).toString(16).padStart(2, '0');
  return s;
}

export function hexToBytes242(hex) {
  if (typeof hex !== 'string' || hex.length < 484) return null;
  const out = new Uint8Array(242);
  for (let i = 0; i < 242; i++) { const v = parseInt(hex.slice(i * 2, i * 2 + 2), 16); if (!Number.isFinite(v)) return null; out[i] = v; }
  return out;
}

export function decodeDeepMindRaw242(raw) {
  const n = (i) => (raw[i] ?? 0) / 255;
  const b = (i) => ((raw[i] ?? 0) >= 1 ? 1 : 0);
  const c = (i, mx) => clamp(raw[i] ?? 0, 0, mx);
  let name = '';
  for (let i = 0; i < 16; i++) {
    const ch = raw[223 + i] ?? 32;
    name += ch >= 32 && ch <= 126 ? String.fromCharCode(ch) : ' ';
  }
  name = name.trim() || 'DeepMind SysEx';

  const params = {
    lfoRate: +(0.05 + n(0) * 19.95).toFixed(3), lfo1Shape: c(2, 6), lfo1ArpSync: b(4),
    lfo2Rate: +(0.05 + n(7) * 19.95).toFixed(3), lfo2Shape: c(9, 6), lfo2ArpSync: b(11),
    osc1Range: c(14, 2), osc2Range: c(15, 2), osc1PwmSource: c(16, 5), osc2TpmSource: c(17, 5),
    osc1Pulse: b(18), osc1Saw: b(19), oscSync: b(20), osc1PitchMod: +n(21).toFixed(3),
    osc1PmSource: c(22, 6), pulseWidth: +(0.05 + n(25) * 0.9).toFixed(3), osc2Level: +n(26).toFixed(3),
    osc2Pitch: +(n(27) * 24 - 12).toFixed(2), osc2ToneMod: +n(28).toFixed(3), osc2PitchMod: +n(29).toFixed(3),
    osc2PmSource: c(32, 6), noiseLevel: +n(33).toFixed(3), portaTime: +(n(34) * 2000).toFixed(1),
    portaMode: c(35, 9), pitchBendUp: Math.round(n(36) * 24), pitchBendDown: Math.round(n(37) * 24),
    osc1PmMode: c(38, 1), cutoffHz: +clamp(20 * Math.pow(2, n(39) * 10), 20, 20000).toFixed(1),
    hpfCutoff: +expMap(n(40), 38.6, 2383.1).toFixed(1), resonance: +n(41).toFixed(3),
    filterEnvOct: +(n(42) * 4 * (raw[50] === 0 ? -1 : 1)).toFixed(3), vcfEnvVel: +n(43).toFixed(3),
    vcfPitchBend: +n(44).toFixed(3), lfoDepth: +n(45).toFixed(3), vcfLfoSelect: c(46, 1),
    vcfKeyTrack: +n(49).toFixed(3), vcfPoleMode: b(51), hpfBassBoost: b(52),
    attack: +expMap(n(53), 0.001, 5).toFixed(4), decay: +expMap(n(54), 0.005, 5).toFixed(4),
    sustain: +n(55).toFixed(3), release: +expMap(n(56), 0.01, 8).toFixed(4), env1TriggerMode: c(57, 4),
    env2Attack: +expMap(n(62), 0.001, 5).toFixed(4), env2Decay: +expMap(n(63), 0.005, 5).toFixed(4),
    env2Sustain: +n(64).toFixed(3), env2Release: +expMap(n(65), 0.01, 8).toFixed(4), env2TriggerMode: c(66, 4),
    env3Attack: +expMap(n(71), 0.001, 5).toFixed(4), env3Decay: +expMap(n(72), 0.005, 5).toFixed(4),
    env3Sustain: +n(73).toFixed(3), env3Release: +expMap(n(74), 0.01, 8).toFixed(4), env3TriggerMode: c(75, 4),
    level: raw[80] <= 1 ? -60 : +clamp(20 * Math.log10(n(80)), -60, 0).toFixed(2),
    vcaEnvDepth: +n(81).toFixed(3), vcaVelSens: +n(82).toFixed(3), pan: +(n(83) * 2 - 1).toFixed(3),
    triggerMode: c(86, 3), voiceDrift: +n(88).toFixed(3), paramDrift: +n(89).toFixed(3),
    driftRate: +n(90).toFixed(3), portaOscBal: clamp((raw[91] ?? 128) - 128, -128, 127),
    oscKeyReset: b(92),
  };
  const modSlots = [];
  for (let i = 0; i < 8; i++) {
    const base = 93 + i * 3;
    modSlots.push({ source: raw[base] ?? 0, destination: raw[base + 1] ?? 0, depth: (raw[base + 2] ?? 128) - 128 });
  }
  const controlSeq = {
    enabled: b(117) === 1, clock: c(118, 15), length: clamp((raw[119] ?? 15) + 1, 1, 32), swing: 50 + clamp(raw[120] ?? 0, 0, 25),
    keyLoop: c(121, 2), slewRate: raw[122] ?? 0, steps: Array.from({ length: 32 }, (_, i) => (raw[123 + i] ?? 128) - 128),
  };
  const arp = {
    enabled: b(155) === 1, mode: c(156, 10), clockDiv: c(158, 12),
    gatePct: Math.round((clamp(raw[160] ?? 128, 12, 255) / 255) * 100), hold: b(161) === 1,
    swingPct: 50 + clamp(raw[163] ?? 0, 0, 25), octaves: clamp(raw[164] ?? 0, 0, 3) + 1,
  };
  return { name, syxHex: bytesToHex(raw), params, modSlots, fx: decodeDeepMindFxRaw242(raw), controlSeq, arp };
}

export function unpackAbyssMindHexToFlatParams(hex, out = {}) {
  const raw = hexToBytes242(hex);
  if (!raw) return out;
  const d = decodeDeepMindRaw242(raw);
  Object.assign(out, d.params);
  d.modSlots.forEach((s, i) => { out[`mod.${i}.source`] = s.source; out[`mod.${i}.destination`] = s.destination; out[`mod.${i}.depth`] = s.depth; });
  if (d.fx) { out['fx.routing'] = d.fx.routing; out['fx.mode'] = d.fx.mode; d.fx.slots.forEach((s, i) => { out[`fx.${i}.type`] = s.fxId; out[`fx.${i}.bypass`] = s.bypass ? 1 : 0; out[`fx.${i}.p1`] = s.p1; out[`fx.${i}.p2`] = s.p2; out[`fx.${i}.mix`] = s.mix; }); }
  const q = d.controlSeq;
  Object.assign(out, { seqEnabled: q.enabled ? 1 : 0, seqClockDiv: q.clock, seqLength: q.length, seqSwing: q.swing, seqKeySync: q.keyLoop, seqSlew: q.slewRate });
  q.steps.forEach((v, i) => { out[`seqStep${i}`] = v; });
  return out;
}

export function encodeDeepMindSingleSyx(name = 'AbyssMind Patch', params = {}, modSlots = []) {
  const raw = new Uint8Array(242);
  const putN = (i, v) => { raw[i] = clamp(Math.round(v * 255), 0, 255); };
  raw.fill(128, 91, 92);
  putN(0, ((params.lfoRate ?? 2) - 0.05) / 19.95); raw[2] = cByte(params.lfo1Shape, 6); raw[4] = params.lfo1ArpSync ? 1 : 0;
  putN(7, ((params.lfo2Rate ?? 1.2) - 0.05) / 19.95); raw[9] = cByte(params.lfo2Shape, 6); raw[11] = params.lfo2ArpSync ? 1 : 0;
  raw[14] = cByte(params.osc1Range ?? 1, 2); raw[15] = cByte(params.osc2Range ?? 1, 2);
  raw[16] = cByte(params.osc1PwmSource, 5); raw[17] = cByte(params.osc2TpmSource, 5);
  raw[18] = params.osc1Pulse >= 0.5 ? 1 : 0; raw[19] = (params.osc1Saw ?? 1) >= 0.5 ? 1 : 0; raw[20] = params.oscSync >= 0.5 ? 1 : 0;
  putN(21, params.osc1PitchMod ?? 0); raw[22] = cByte(params.osc1PmSource, 6);
  putN(25, ((params.pulseWidth ?? 0.5) - 0.05) / 0.9); putN(26, params.osc2Level ?? 0.45);
  putN(27, ((params.osc2Pitch ?? 0) + 12) / 24); putN(28, params.osc2ToneMod ?? 0); putN(29, params.osc2PitchMod ?? 0);
  raw[32] = cByte(params.osc2PmSource, 6); putN(33, params.noiseLevel ?? 0);
  putN(34, (params.portaTime ?? 0) / 2000); raw[35] = cByte(params.portaMode, 9);
  putN(36, (params.pitchBendUp ?? 2) / 24); putN(37, (params.pitchBendDown ?? 2) / 24); raw[38] = cByte(params.osc1PmMode, 1);
  putN(39, Math.log2(clamp(params.cutoffHz ?? 8000, 20, 20000) / 20) / 10);
  putN(40, expUnmap(params.hpfCutoff ?? 38.6, 38.6, 2383.1)); putN(41, params.resonance ?? 0.2);
  putN(42, Math.abs(params.filterEnvOct ?? 1.5) / 4); raw[50] = (params.filterEnvOct ?? 1.5) >= 0 ? 1 : 0;
  putN(43, params.vcfEnvVel ?? 0); putN(44, params.vcfPitchBend ?? 0); putN(45, params.lfoDepth ?? 0.1);
  raw[46] = cByte(params.vcfLfoSelect, 1); putN(49, params.vcfKeyTrack ?? 0.25);
  raw[51] = (params.vcfPoleMode ?? 1) >= 0.5 ? 1 : 0; raw[52] = params.hpfBassBoost >= 0.5 ? 1 : 0;
  putN(53, expUnmap(params.attack ?? 0.01, 0.001, 5)); putN(54, expUnmap(params.decay ?? 0.3, 0.005, 5));
  putN(55, params.sustain ?? 0.7); putN(56, expUnmap(params.release ?? 0.35, 0.01, 8)); raw[57] = cByte(params.env1TriggerMode, 4);
  putN(62, expUnmap(params.env2Attack ?? 0.01, 0.001, 5)); putN(63, expUnmap(params.env2Decay ?? 0.35, 0.005, 5));
  putN(64, params.env2Sustain ?? 0.35); putN(65, expUnmap(params.env2Release ?? 0.4, 0.01, 8)); raw[66] = cByte(params.env2TriggerMode, 4);
  putN(71, expUnmap(params.env3Attack ?? 0.01, 0.001, 5)); putN(72, expUnmap(params.env3Decay ?? 0.35, 0.005, 5));
  putN(73, params.env3Sustain ?? 0.5); putN(74, expUnmap(params.env3Release ?? 0.4, 0.01, 8)); raw[75] = cByte(params.env3TriggerMode, 4);
  const db = params.level ?? -6; putN(80, db <= -59.5 ? 0 : Math.pow(10, clamp(db, -60, 0) / 20));
  putN(81, params.vcaEnvDepth ?? 1); putN(82, params.vcaVelSens ?? 0); putN(83, ((params.pan ?? 0) + 1) * 0.5);
  raw[86] = cByte(params.triggerMode, 3); putN(88, params.voiceDrift ?? 0.08); putN(89, params.paramDrift ?? 0.05);
  putN(90, params.driftRate ?? 0.25); raw[91] = clamp(Math.round((params.portaOscBal ?? 0) + 128), 0, 255);
  raw[92] = params.oscKeyReset >= 0.5 ? 1 : 0;
  for (let i = 0; i < 8; i++) {
    const s = modSlots[i] || {}, b = 93 + i * 3;
    raw[b] = clamp(s.source || 0, 0, 255); raw[b + 1] = clamp(s.destination || 0, 0, 255);
    raw[b + 2] = clamp(Math.round((s.depth || 0) + 128), 0, 255);
  }
  const cleanName = String(name || 'AbyssMind').padEnd(16, ' ').slice(0, 16);
  for (let i = 0; i < 16; i++) raw[223 + i] = cleanName.charCodeAt(i) & 0x7f;
  const packed = packDeepMind7Bit(raw), syx = new Uint8Array(291);
  syx.set([0xf0, 0x00, 0x20, 0x32, 0x20, 0x00, 0x02, 0x00, 0x00, 0x00], 0);
  syx.set(packed, 10); syx[290] = 0xf7;
  return syx;
}

const cByte = (v, mx) => clamp(Math.round(v ?? 0), 0, mx);

export function parseDeepMindSyxBuffer(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input || 0);
  if (bytes.length === 0) return [];
  if (bytes[0] === 0x7b) {
    try {
      const json = JSON.parse(new TextDecoder().decode(bytes));
      const list = Array.isArray(json?.patches) ? json.patches : (Array.isArray(json) ? json : []);
      return list.filter((p) => p && typeof p.params === 'object').map((p) => ({
        name: String(p.name || 'Bank Patch'), params: p.params, modSlots: Array.isArray(p.modSlots) ? p.modSlots : [],
      }));
    } catch { return []; }
  }
  if (bytes.length === 242 && bytes[0] !== 0xf0) return [decodeDeepMindRaw242(bytes)];
  const out = [];
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] !== 0xf0) continue;
    const end = bytes.indexOf(0xf7, i + 1);
    if (end < 0) break;
    const msg = bytes.subarray(i, end + 1);
    i = end;
    if (msg.length >= 288 && msg[1] === 0x00 && msg[2] === 0x20 && msg[3] === 0x32 && msg[4] === 0x20) {
      const off = msg[6] === 0x02 ? 10 : (msg[6] === 0x04 ? 8 : 0);
      if (off > 0 && off + 277 <= msg.length - 1) out.push(decodeDeepMindRaw242(unpackDeepMind7Bit(msg, off, msg.length - 1 - off)));
    }
  }
  return out;
}
