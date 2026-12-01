/**
 * ABDShared — Components/UnitKit/unitKitParamMath.js
 * Canonical DRY parameter normalization, quantization, symmetric rounding, formatting
 * & finite-number bridge guard (prevents NaN/Infinity reaching C++/WASM DSP).
 * Strictly < 200 lines.
 */

import { SHARED_LOCALES } from '../I18n/index.js';

export function kitRoundSym(x) {
  if (!Number.isFinite(x)) return 0;
  return x < 0 ? -Math.round(-x) : Math.round(x);
}

export function getSpecDefault(spec) {
  if (Number.isFinite(spec.defaultValue)) return spec.defaultValue;
  if (Number.isFinite(spec.default)) return spec.default;
  const min = Number.isFinite(spec.min) ? spec.min : 0;
  const max = Number.isFinite(spec.max) ? spec.max : 1;
  return spec.bipolar ? (min + max) * 0.5 : min;
}

export function kitSpecToNorm(spec, raw) {
  if (typeof spec.toNorm === 'function') {
    const custom = spec.toNorm(raw);
    return Number.isFinite(custom) ? Math.max(0, Math.min(1, custom)) : 0;
  }
  const min = Number.isFinite(spec.min) ? spec.min : 0;
  const max = Number.isFinite(spec.max) ? spec.max : 1;
  const def = getSpecDefault(spec);
  const v = Math.max(min, Math.min(max, Number.isFinite(raw) ? raw : def));
  if (spec.log && min > 0 && max > min) {
    return Math.max(0, Math.min(1, Math.log(v / min) / Math.log(max / min)));
  }
  const span = Math.max(1e-9, max - min);
  return Math.max(0, Math.min(1, (v - min) / span));
}

export function kitNormToRaw(spec, norm) {
  const n = Math.max(0, Math.min(1, Number.isFinite(norm) ? norm : 0));
  if (typeof spec.toRaw === 'function') {
    const custom = spec.toRaw(n);
    return Number.isFinite(custom) ? custom : getSpecDefault(spec);
  }
  const min = Number.isFinite(spec.min) ? spec.min : 0;
  const max = Number.isFinite(spec.max) ? spec.max : 1;
  const raw = (spec.log && min > 0 && max > min)
    ? min * Math.pow(max / min, n)
    : min + n * (max - min);
  if (spec.intStep || (Number.isFinite(spec.step) && spec.step >= 1)) {
    const step = Number.isFinite(spec.step) && spec.step > 1 ? spec.step : 1;
    return Math.max(min, Math.min(max, kitRoundSym(raw / step) * step));
  }
  if (Number.isFinite(spec.step) && spec.step > 0) {
    const inv = 1 / spec.step;
    return Math.max(min, Math.min(max, kitRoundSym(raw * inv) / inv));
  }
  return raw;
}

export function formatKitValue(spec, raw, locale = 'en') {
  const val = Number.isFinite(raw) ? raw : getSpecDefault(spec);
  if (spec.disabled) return 'N/A';
  if (typeof spec.format === 'function') return String(spec.format(val, locale));
  if (spec.isSwitch || spec.kind === 'toggle' || spec.kind === 'switch') {
    return val >= 0.5 ? 'ON' : 'OFF';
  }
  if (Array.isArray(spec.choices) && spec.choices.length > 0) {
    const idx = Math.max(0, Math.min(spec.choices.length - 1, kitRoundSym(val)));
    const item = spec.choices[idx];
    return typeof item === 'object' ? String(locale === 'es' ? (item.labelEs || item.label) : item.label) : String(item);
  }
  const unit = spec.unit ? ` ${spec.unit}` : '';
  if (spec.unit === 'Hz' && Math.abs(val) >= 1000) return `${(val / 1000).toFixed(1)} kHz`;
  if (spec.log && !spec.unit && (spec.max ?? 1) >= 1000 && Math.abs(val) >= 1000) return `${(val / 1000).toFixed(1)}k`;
  const isInt = Boolean(spec.intStep || (Number.isFinite(spec.step) && spec.step >= 1));
  const numStr = (isInt || Math.abs(val) >= 100)
    ? String(kitRoundSym(val))
    : Number(val).toFixed(spec.decimals ?? (Number.isFinite(spec.step) && spec.step >= 0.1 ? 1 : 2));
  const prefix = spec.signed && val > 0 ? '+' : '';
  return `${prefix}${numStr}${unit}`;
}

function lookupSharedLocaleKey(key, locale) {
  let node = SHARED_LOCALES[locale === 'es' ? 'es' : 'en'];
  for (const part of String(key).split('.')) {
    if (!node || typeof node !== 'object') return '';
    node = node[part];
  }
  return typeof node === 'string' ? node : '';
}

export function resolveSpecLabel(spec, locale = 'en', t = null) {
  if (spec?.hideLabel === true || spec?.label === '') return '';
  if (spec.labelKey) {
    if (typeof t === 'function') {
      const tr = t(spec.labelKey);
      if (typeof tr === 'string' && tr && tr !== spec.labelKey) return tr;
    }
    const shared = lookupSharedLocaleKey(spec.labelKey, locale);
    if (shared) return shared;
  }
  if (locale === 'es') return spec.labelEs || spec.nameEs || spec.label || spec.name || spec.key || spec.id || '';
  return spec.label || spec.name || spec.key || spec.id || '';
}

export function resolveSpecKey(spec) {
  return spec.key || spec.id || '';
}

export function safeSetBridgeParam(bridge, key, value) {
  if (!key || !Number.isFinite(value)) return false;
  bridge?.setParam?.(key, value);
  return true;
}
