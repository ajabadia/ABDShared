/**
 * ABDShared — Components/SynthEngines/AbyssMind/abyssMindFxCodec.js
 * Decodes DeepMind 12 FX slots (raw[165..222]) & JSON presets for MultiBusFxRack sync.
 * Strictly < 95 lines. 0 #hex/rgb literals. Zero emojis.
 */

import { findAlgorithmByFxId } from '../../MultiBusFxRack/multiBusFxRegistry.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function parseHex242(hex) {
  if (typeof hex !== 'string' || hex.length < 484) return null;
  const out = new Uint8Array(242);
  for (let i = 0; i < 242; i++) {
    const v = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (!Number.isFinite(v)) return null;
    out[i] = v;
  }
  return out;
}

function makeSlot(slotIndex, fxId, rawParams, outputGainRaw, fxMode) {
  const cleanId = clamp(Math.round(Number(fxId) || 0), 0, 127);
  const algo = cleanId > 0 ? findAlgorithmByFxId(cleanId) : null;
  const gainNorm = clamp((Number.isFinite(outputGainRaw) ? outputGainRaw : 100) / 150, 0, 1);
  const p1 = clamp((rawParams[0] ?? 128) / 255, 0, 1);
  const p2 = clamp((rawParams[1] ?? 128) / 255, 0, 1);
  const bypass = cleanId === 0 || fxMode === 2 || !algo;
  return {
    slotIndex,
    fxId: cleanId,
    algoId: algo?.id || '',
    rackEngine: algo?.rackEngine ?? algo?.fxId ?? 0,
    name: algo?.name || 'Bypass',
    bypass,
    outputGainNorm: +gainNorm.toFixed(3),
    p1: +p1.toFixed(3),
    p2: +p2.toFixed(3),
    mix: bypass ? 0 : +gainNorm.toFixed(3),
    rawParams,
  };
}

export function decodeDeepMindFxRaw242(raw) {
  if (!raw || raw.length < 223) return null;
  const routing = clamp(raw[165] ?? 0, 0, 9);
  const mode = clamp(raw[222] ?? 0, 0, 2);
  const slots = [];
  for (let i = 0; i < 4; i++) {
    const base = 166 + i * 13;
    const rawParams = Array.from({ length: 12 }, (_, k) => clamp(raw[base + 1 + k] ?? 0, 0, 255));
    slots.push(makeSlot(i, raw[base] ?? 0, rawParams, raw[218 + i] ?? 100, mode));
  }
  return { routing, mode, slots };
}

export function decodeDeepMindFxFromState(stateOrJson) {
  let obj = stateOrJson;
  if (typeof obj === 'string') {
    const trimmed = obj.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('{')) {
      try { obj = JSON.parse(trimmed); } catch { return null; }
    } else {
      return decodeDeepMindFxRaw242(parseHex242(trimmed));
    }
  }
  if (!obj || typeof obj !== 'object') return null;

  const hex = obj.dm12SyxHex || obj.syxHex;
  if (typeof hex === 'string' && hex.length >= 484) {
    return decodeDeepMindFxRaw242(parseHex242(hex));
  }
  if (obj.fx && Array.isArray(obj.fx.slots)) {
    const routing = clamp(Math.round(Number(obj.fx.routing) || 0), 0, 9);
    const mode = clamp(Math.round(Number(obj.fx.mode) || 0), 0, 2);
    return {
      routing,
      mode,
      slots: obj.fx.slots.slice(0, 4).map((s, i) => ({ ...makeSlot(i, s?.fxId ?? 0, s?.rawParams || [], (s?.outputGainNorm ?? 0.67) * 150, mode), ...s, slotIndex: i })),
    };
  }
  const p = obj.params && typeof obj.params === 'object' ? obj.params : null;
  if (!p || !['fx1_type', 'fx2_type', 'fx3_type', 'fx4_type'].some((k) => k in p)) return null;
  const routing = clamp(Math.round(Number(p.fx_routing) || 0), 0, 9);
  const mode = clamp(Math.round(Number(p.fx_mode) || 0), 0, 2);
  const slots = [1, 2, 3, 4].map((n, i) => {
    const gainNorm = Number.isFinite(p[`fx${n}_mix`]) ? clamp(p[`fx${n}_mix`], 0, 1) * 150
      : (Number.isFinite(p[`fx${n}_gain`]) ? clamp(p[`fx${n}_gain`], 0, 150) : 100);
    return makeSlot(i, p[`fx${n}_type`] ?? 0, [], gainNorm, mode);
  });
  return { routing, mode, slots };
}
