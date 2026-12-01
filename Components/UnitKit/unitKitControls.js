/**
 * ABDShared — Components/UnitKit/unitKitControls.js
 * Declarative DRY control mounters & manifest section builder for Synths & FX.
 * Strictly < 200 lines.
 */

import { resolveUnitContext } from './unitKitRegistry.js';
import { createKitCard } from './unitKitCards.js';
import { mountKitFader, mountKitNumberBox, mountKitHardwareSwitch } from './unitKitExtendedControls.js';
import {
  formatKitValue, getSpecDefault, kitNormToRaw, kitRoundSym,
  kitSpecToNorm, resolveSpecKey, resolveSpecLabel, safeSetBridgeParam,
} from './unitKitParamMath.js';

function createCell(host, spec, labelText, variantClass = '') {
  const key = resolveSpecKey(spec);
  const cell = document.createElement('div');
  cell.className = `abd-kit-cell${variantClass ? ` ${variantClass}` : ''}${spec.disabled ? ' is-disabled' : ''}`;
  if (key && cell.dataset) cell.dataset.paramId = key;
  if (spec.id && spec.id !== key && cell.dataset) cell.dataset.cddId = spec.id;
  if (spec.disabled) cell.setAttribute('aria-disabled', 'true');
  if (labelText) {
    const lbl = document.createElement('span');
    lbl.className = 'abd-kit-label';
    lbl.textContent = labelText;
    lbl.title = labelText;
    cell.appendChild(lbl);
  }
  if (host) host.appendChild(cell);
  return cell;
}

export function mountKitKnob(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const key = resolveSpecKey(spec);
  const labelText = resolveSpecLabel(spec, locale, options.t);
  const cell = createCell(host, spec, labelText);
  const dialHost = document.createElement('div');
  cell.appendChild(dialHost);

  const defRaw = getSpecDefault(spec);
  let valEl = null;
  if (options.showValue ?? spec.showValue ?? ctx.showKnobValue) {
    valEl = document.createElement('span');
    valEl.className = 'abd-kit-val';
    valEl.textContent = formatKitValue(spec, defRaw, locale);
    cell.appendChild(valEl);
  }

  const KnobCtor = ctx.resolveComponent('knob');
  const sizePx = ctx.resolveKnobSize(options.size ?? spec.size ?? (spec.big ? 'lg' : 'md'));
  const toEng = typeof spec.wireToEngine === 'function' ? spec.wireToEngine : (x) => x;
  const fromEng = typeof spec.engineToWire === 'function' ? spec.engineToWire : (x) => x;

  const knob = new KnobCtor(dialHost, {
    size: sizePx, skin: ctx.skin, bipolar: Boolean(spec.bipolar), disabled: Boolean(spec.disabled),
    paramIndex: spec.paramIndex, label: '', ariaLabel: labelText, value: kitSpecToNorm(spec, defRaw),
    format: (n) => formatKitValue(spec, kitNormToRaw(spec, n), locale),
    onDragStart: () => { if (!spec.disabled) bridge?.beginGesture?.(key); },
    onDragEnd: () => { if (!spec.disabled) bridge?.endGesture?.(key); },
    onChange: (n) => {
      if (spec.disabled) return;
      const wire = kitNormToRaw(spec, n);
      if (valEl) valEl.textContent = formatKitValue(spec, wire, locale);
      safeSetBridgeParam(bridge, key, toEng(wire));
      options.onParamInput?.(key, wire, spec);
    },
  });

  scope?.register(key, knob, (ev) => {
    const wire = fromEng(ev);
    knob.setValue?.(kitSpecToNorm(spec, wire));
    if (valEl) valEl.textContent = formatKitValue(spec, wire, locale);
  }, (delta) => knob.setModulation?.(delta));
  return { cell, knob, valEl };
}
export function mountKitToggle(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const key = resolveSpecKey(spec);
  const cell = createCell(host, spec, '', 'abd-kit-cell--wide');
  const ToggleCtor = ctx.resolveComponent('toggle');
  const toEng = typeof spec.wireToEngine === 'function' ? spec.wireToEngine : (x) => x;
  const fromEng = typeof spec.engineToWire === 'function' ? spec.engineToWire : (x) => x;
  const tog = new ToggleCtor(cell, {
    label: resolveSpecLabel(spec, locale, options.t), skin: ctx.skin, value: getSpecDefault(spec) >= 0.5,
    onChange: (on) => {
      const wire = on ? 1 : 0;
      safeSetBridgeParam(bridge, key, toEng(wire));
      options.onParamInput?.(key, wire, spec);
    },
  });
  scope?.register(key, tog, (v) => tog.setValue?.(fromEng(v) >= 0.5));
  return { cell, control: tog };
}
export function mountKitSelect(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const key = resolveSpecKey(spec);
  const cell = createCell(host, spec, '', 'abd-kit-cell--wide');
  const SelectCtor = ctx.resolveComponent('select');
  const optsList = (spec.choices || spec.options || []).map((c, idx) => (
    typeof c === 'object' ? { value: c.value ?? idx, label: locale === 'es' ? (c.labelEs || c.label) : c.label, note: c.note } : { value: idx, label: String(c) }
  ));
  const sel = new SelectCtor(cell, {
    id: spec.domId, label: resolveSpecLabel(spec, locale, options.t), skin: ctx.skin, options: optsList.map((o) => (o.note ? { label: o.label, note: o.note } : o.label)),
    value: Math.max(0, optsList.findIndex((o) => o.value === kitRoundSym(getSpecDefault(spec)))),
    onChange: (idx) => {
      const val = optsList[idx]?.value ?? idx;
      safeSetBridgeParam(bridge, key, val);
      options.onParamInput?.(key, val, spec);
    },
  });
  scope?.register(key, sel, (raw) => {
    const idx = optsList.findIndex((o) => Math.abs(Number(o.value) - raw) < 0.01);
    sel.setValue?.(idx >= 0 ? idx : Math.max(0, Math.min(optsList.length - 1, kitRoundSym(raw))));
  });
  return { cell, control: sel };
}

export function mountKitSegmented(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const key = resolveSpecKey(spec);
  const cell = createCell(host, spec, '', 'abd-kit-cell--wide');
  const SegCtor = ctx.resolveComponent('segmented');
  const items = (spec.choices || spec.options || []).map((c, idx) => (
    typeof c === 'object' ? { value: c.value ?? idx, label: locale === 'es' ? (c.labelEs || c.label) : c.label, glyph: c.glyph || c.svg, disabled: c.disabled, note: c.note } : { value: idx, label: String(c) }
  ));
  const seg = new SegCtor(cell, {
    id: spec.domId, label: resolveSpecLabel(spec, locale, options.t), skin: ctx.skin, variant: options.variant || spec.variant,
    options: items.map((it) => (it.glyph || it.disabled || it.note ? { label: it.label, glyph: it.glyph, disabled: it.disabled, note: it.note } : it.label)),
    value: Math.max(0, items.findIndex((it) => Math.abs(Number(it.value) - getSpecDefault(spec)) < 0.06)),
    onChange: (idx) => {
      const val = items[idx]?.value ?? idx;
      safeSetBridgeParam(bridge, key, val);
      options.onParamInput?.(key, val, spec);
    },
  });
  scope?.register(key, seg, (raw) => {
    let bestIdx = 0; let bestDist = Infinity;
    items.forEach((it, i) => { const d = Math.abs(Number(it.value) - raw); if (d < bestDist) { bestDist = d; bestIdx = i; } });
    seg.setValue?.(bestIdx);
  });
  return { cell, control: seg };
}

export function mountKitSlider(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const key = resolveSpecKey(spec);
  const cell = createCell(host, spec, resolveSpecLabel(spec, locale, options.t), 'abd-kit-cell--slider');
  const SliderCtor = ctx.resolveComponent('slider');
  const defRaw = getSpecDefault(spec);
  const valEl = document.createElement('span');
  valEl.className = 'abd-kit-val'; valEl.textContent = formatKitValue(spec, defRaw, locale);
  const sliderHost = document.createElement('div');
  cell.append(sliderHost, valEl);
  const slider = new SliderCtor(sliderHost, {
    skin: ctx.skin, orientation: options.orientation || 'horizontal', length: options.length || 110,
    paramIndex: spec.paramIndex, value: kitSpecToNorm(spec, defRaw),
    onDragStart: () => bridge?.beginGesture?.(key), onDragEnd: () => bridge?.endGesture?.(key),
    onChange: (n) => {
      const wire = kitNormToRaw(spec, n);
      valEl.textContent = formatKitValue(spec, wire, locale);
      safeSetBridgeParam(bridge, key, wire); options.onParamInput?.(key, wire, spec);
    },
  });
  scope?.register(key, slider, (raw) => { slider.setValue?.(kitSpecToNorm(spec, raw)); valEl.textContent = formatKitValue(spec, raw, locale); });
  return { cell, control: slider, valEl };
}

export function mountKitSpecCell(host, scope, bridge, spec, options = {}) {
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const kind = ctx.resolveControlKind ? ctx.resolveControlKind(spec, options.zone) : (spec.kind || 'knob');
  if (kind === 'toggle' || kind === 'switch') return mountKitToggle(host, scope, bridge, spec, options);
  if (kind === 'select') return mountKitSelect(host, scope, bridge, spec, options);
  if (kind === 'segmented' || kind === 'wave' || kind === 'range') return mountKitSegmented(host, scope, bridge, spec, options);
  if (kind === 'slider') return mountKitSlider(host, scope, bridge, spec, options);
  if (kind === 'fader') return mountKitFader(host, scope, bridge, spec, options);
  if (kind === 'numberbox') return mountKitNumberBox(host, scope, bridge, spec, options);
  if (kind === 'hw-switch' || kind === 'led-button') return mountKitHardwareSwitch(host, scope, bridge, spec, options);
  return mountKitKnob(host, scope, bridge, spec, options);
}

export function mountKitManifestSections(host, scope, bridge, sections = [], options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const grid = document.createElement('div');
  grid.className = options.gridClass || 'abd-kit-grid';
  for (const sec of sections) {
    const card = createKitCard(grid, { id: sec.id, title: locale === 'es' ? (sec.titleEs || sec.title) : sec.title });
    for (const p of sec.params || []) mountKitSpecCell(card.bodyEl, scope, bridge, p, options);
  }
  if (host) host.appendChild(grid);
  return grid;
}
