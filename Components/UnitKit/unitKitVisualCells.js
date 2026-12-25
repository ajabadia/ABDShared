/**
 * ABDShared — Components/UnitKit/unitKitVisualCells.js
 * Unified UnitKit v3 mounters for visual & extended Controls/ widgets.
 * Strictly < 200 lines. 0 #hex/rgb literals.
 */

import { StepButtonStrip } from '../Controls/stepButtonStrip.js';
import { PeakLED } from '../Controls/PeakLED.js';
import { CompactStereoVu } from '../Controls/compactStereoVu.js';
import { XYPad } from '../Controls/XYPad.js';
import { EnvelopePad } from '../envelopePad.js';
import { ModMatrix } from '../ModMatrix/ModMatrix.js';
import { createKitLcdStrip } from './unitKitCards.js';
import {
  getSpecDefault, kitNormToRaw, kitSpecToNorm,
  resolveSpecKey, resolveSpecLabel, safeSetBridgeParam,
} from './unitKitParamMath.js';

function makeVisualCell(host, spec, labelText, extraClass = '') {
  const key = resolveSpecKey(spec);
  const cell = document.createElement('div');
  cell.className = `abd-kit-cell abd-kit-cell--visual${extraClass ? ` ${extraClass}` : ''}`;
  if (key) cell.dataset.paramId = key;
  if (spec.variant) cell.dataset.kitVariant = spec.variant;
  if (spec.accent) cell.dataset.kitAccent = spec.accent;
  if (labelText) {
    const lbl = document.createElement('span');
    lbl.className = 'abd-kit-label';
    lbl.textContent = labelText;
    lbl.title = labelText;
    cell.appendChild(lbl);
  }
  const slot = document.createElement('div');
  slot.className = 'abd-kit-ctrl-slot';
  cell.appendChild(slot);
  if (host) host.appendChild(cell);
  return { cell, slot, key };
}

export function mountKitStepStrip(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const { cell, slot, key } = makeVisualCell(host, spec, resolveSpecLabel(spec, locale, options.t), 'abd-kit-cell--wide');
  const strip = new StepButtonStrip(slot, {
    steps: spec.steps || 16,
    value: Number(getSpecDefault(spec)) || 0,
    label: resolveSpecLabel(spec, locale, options.t),
    onChange: (val) => {
      safeSetBridgeParam(bridge, key, val);
      options.onParamInput?.(key, val, spec);
    },
  });
  scope?.register(key, strip, (v) => strip.setValue?.(v));
  return { cell, control: strip };
}

export function mountKitLed(host, scope, _bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const { cell, slot, key } = makeVisualCell(host, spec, resolveSpecLabel(spec, locale, options.t));
  const led = new PeakLED(slot, {
    color: spec.accent || spec.color || 'accent',
    size: spec.size === 'lg' ? 14 : 10,
    threshold: spec.threshold ?? 0.5,
    ariaLabel: resolveSpecLabel(spec, locale, options.t),
  });
  scope?.register(key, led, (v) => led.setLevel?.(Number(v) || 0));
  return { cell, control: led };
}

export function mountKitVu(host, scope, _bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const { cell, slot, key } = makeVisualCell(host, spec, resolveSpecLabel(spec, locale, options.t));
  const vu = new CompactStereoVu(slot, {
    showModal: false,
    title: resolveSpecLabel(spec, locale, options.t) || 'VU',
  });
  scope?.register(key, vu, (v) => vu.setLevels?.(Number(v) || 0, Number(v) || 0));
  return { cell, control: vu };
}

export function mountKitLcdCell(host, scope, _bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const { cell, slot, key } = makeVisualCell(host, spec, resolveSpecLabel(spec, locale, options.t), 'abd-kit-cell--wide');
  const lcd = createKitLcdStrip(slot, { lines: spec.lines || [resolveSpecLabel(spec, locale, options.t) || 'LCD', String(getSpecDefault(spec))] });
  scope?.register(key, lcd, (v) => lcd.setLine?.(1, String(v)));
  return { cell, control: lcd };
}

export function mountKitAdsrCell(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const { cell, slot, key } = makeVisualCell(host, spec, resolveSpecLabel(spec, locale, options.t), 'abd-kit-cell--wide');
  const env = new EnvelopePad(slot, {
    width: spec.width || 168,
    height: spec.height || 88,
    attack: spec.attack ?? 0.15,
    decay: spec.decay ?? 0.35,
    sustain: spec.sustain ?? 0.65,
    release: spec.release ?? 0.3,
    onChange: (vals) => {
      if (spec.keys?.attack) safeSetBridgeParam(bridge, spec.keys.attack, vals.attack);
      if (spec.keys?.decay) safeSetBridgeParam(bridge, spec.keys.decay, vals.decay);
      if (spec.keys?.sustain) safeSetBridgeParam(bridge, spec.keys.sustain, vals.sustain);
      if (spec.keys?.release) safeSetBridgeParam(bridge, spec.keys.release, vals.release);
      options.onParamInput?.(key, vals, spec);
    },
  });
  scope?.register(key, env, (v) => { if (v && typeof v === 'object') env.setValues?.(v); });
  return { cell, control: env };
}

export function mountKitXyPadCell(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const { cell, slot, key } = makeVisualCell(host, spec, resolveSpecLabel(spec, locale, options.t), 'abd-kit-cell--wide');
  const xKey = spec.xKey || `${key}_x`;
  const yKey = spec.yKey || `${key}_y`;
  const xy = new XYPad(slot, {
    size: spec.width || 110,
    x: kitSpecToNorm(spec, getSpecDefault(spec)),
    y: 0.5,
    onChange: (pt) => {
      const rx = kitNormToRaw(spec, pt.x);
      const ry = kitNormToRaw(spec, pt.y);
      safeSetBridgeParam(bridge, xKey, rx);
      safeSetBridgeParam(bridge, yKey, ry);
      options.onParamInput?.(key, { x: rx, y: ry }, spec);
    },
  });
  scope?.register(key, xy, (v) => { if (v && typeof v === 'object') xy.setValue?.(v.x ?? 0.5, v.y ?? 0.5); });
  return { cell, control: xy };
}

export function mountKitModMatrixCell(host, _scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const { cell, slot } = makeVisualCell(host, spec, resolveSpecLabel(spec, locale, options.t), 'abd-kit-cell--wide');
  const matrix = new ModMatrix(slot, {
    slots: spec.slots || 8,
    sources: spec.sources || ['LFO 1', 'ENV 1', 'VEL'],
    destinations: spec.destinations || ['Cutoff', 'Pitch', 'Level'],
    locale,
    onRouteChange: (idx, route) => bridge?.setModMatrixSlot?.(idx, route),
  });
  return { cell, control: matrix };
}
