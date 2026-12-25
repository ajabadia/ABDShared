/**
 * ABDShared — Components/UnitKit/unitKitControls.js
 * Declarative DRY control mounters & manifest section builder for Synths & FX.
 * Strictly < 200 lines.
 */

import { resolveUnitContext } from './unitKitRegistry.js';
import { createKitCard } from './unitKitCards.js';
import { mountKitFader, mountKitNumberBox, mountKitHardwareSwitch } from './unitKitExtendedControls.js';
import { mountKitRockerSwitch } from './unitKitRockerSwitch.js';
import { mountKitSelect, mountKitSegmented } from './unitKitDiscreteControls.js';
import { mountKitBitmask } from './unitKitBitmask.js';
import {
  mountKitAdsrCell, mountKitLcdCell, mountKitLed,
  mountKitModMatrixCell, mountKitStepStrip, mountKitVu, mountKitXyPadCell,
} from './unitKitVisualCells.js';
import {
  formatKitValue, getSpecDefault, kitNormToRaw, kitRoundSym,
  kitSpecToNorm, resolveSpecKey, resolveSpecLabel, safeSetBridgeParam,
} from './unitKitParamMath.js';

function createCell(host, spec, labelText, variantClass = '', blankLabel = false) {
  const key = resolveSpecKey(spec);
  const cell = document.createElement('div');
  cell.className = `abd-kit-cell${variantClass ? ` ${variantClass}` : ''}${spec.disabled ? ' is-disabled' : ''}`;
  if (key && cell.dataset) cell.dataset.paramId = key;
  if (spec.id && spec.id !== key && cell.dataset) cell.dataset.cddId = spec.id;
  if (spec.variant && cell.dataset) cell.dataset.kitVariant = spec.variant;
  if (spec.accent && cell.dataset) cell.dataset.kitAccent = spec.accent;
  if (spec.disabled) cell.setAttribute('aria-disabled', 'true');
  if (labelText || blankLabel) {
    const lbl = document.createElement('span');
    lbl.className = `abd-kit-label${labelText ? '' : ' abd-kit-label--blank'}`;
    if (labelText) { lbl.textContent = labelText; lbl.title = labelText; }
    else { lbl.textContent = '\u00A0'; lbl.setAttribute('aria-hidden', 'true'); }
    cell.appendChild(lbl);
  }
  if (host) host.appendChild(cell);
  return cell;
}

function createCtrlSlot(cell) {
  const slot = document.createElement('div');
  slot.className = 'abd-kit-ctrl-slot';
  cell.appendChild(slot);
  return slot;
}

function appendValSpacer(cell) {
  const sp = document.createElement('span');
  sp.className = 'abd-kit-val-spacer';
  sp.setAttribute('aria-hidden', 'true');
  sp.textContent = '\u00A0';
  cell.appendChild(sp);
}

export function mountKitKnob(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const key = resolveSpecKey(spec);
  const labelText = resolveSpecLabel(spec, locale, options.t);
  const cell = createCell(host, spec, labelText);
  const dialHost = createCtrlSlot(cell);

  const defRaw = getSpecDefault(spec);
  let valEl = null;
  if (options.showValue ?? spec.showValue ?? ctx.showKnobValue) {
    valEl = document.createElement('span');
    valEl.className = 'abd-kit-val';
    valEl.textContent = formatKitValue(spec, defRaw, locale);
    cell.appendChild(valEl);
  } else {
    appendValSpacer(cell);
  }

  const KnobCtor = ctx.resolveComponent('knob');
  const sizePx = ctx.resolveKnobSize(options.size ?? spec.size ?? (spec.big ? 'lg' : 'md'));
  const toEng = typeof spec.wireToEngine === 'function' ? spec.wireToEngine : (x) => x;
  const fromEng = typeof spec.engineToWire === 'function' ? spec.engineToWire : (x) => x;

  const knob = new KnobCtor(dialHost, {
    size: sizePx, skin: ctx.skin, bipolar: Boolean(spec.bipolar), disabled: Boolean(spec.disabled),
    ticks: options.ticks ?? spec.ticks ?? ctx.knobTicks ?? false,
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
  const topLabel = locale === 'es' ? (spec.topLabelEs || spec.topLabel || '') : (spec.topLabel || '');
  const cellClass = spec.iconOnly ? 'abd-kit-cell--icon' : 'abd-kit-cell--wide';
  const cell = createCell(host, spec, topLabel, cellClass, !topLabel);
  const ctrlSlot = createCtrlSlot(cell);
  const ToggleCtor = ctx.resolveComponent('toggle');
  const toEng = typeof spec.wireToEngine === 'function' ? spec.wireToEngine : (x) => x;
  const fromEng = typeof spec.engineToWire === 'function' ? spec.engineToWire : (x) => x;
  const label = resolveSpecLabel(spec, locale, options.t);
  const tog = new ToggleCtor(ctrlSlot, {
    label,
    ariaLabel: label,
    glyph: spec.glyph || '',
    iconOnly: Boolean(spec.iconOnly),
    skin: ctx.skin,
    value: getSpecDefault(spec) >= 0.5,
    onChange: (on) => {
      const wire = on ? 1 : 0;
      safeSetBridgeParam(bridge, key, toEng(wire));
      options.onParamInput?.(key, wire, spec);
    },
  });
  appendValSpacer(cell);
  scope?.register(key, tog, (v) => tog.setValue?.(fromEng(v) >= 0.5));
  return { cell, control: tog };
}
export { mountKitSelect, mountKitSegmented };

export function mountKitSlider(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const key = resolveSpecKey(spec);
  const cell = createCell(host, spec, resolveSpecLabel(spec, locale, options.t), 'abd-kit-cell--slider');
  const SliderCtor = ctx.resolveComponent('slider');
  const defRaw = getSpecDefault(spec);
  const sliderHost = createCtrlSlot(cell);
  const valEl = document.createElement('span');
  valEl.className = 'abd-kit-val'; valEl.textContent = formatKitValue(spec, defRaw, locale);
  cell.appendChild(valEl);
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
  const map = {
    toggle: mountKitToggle, switch: mountKitToggle, select: mountKitSelect, bitmask: mountKitBitmask,
    segmented: mountKitSegmented, wave: mountKitSegmented, range: mountKitSegmented, 'button-strip': mountKitSegmented,
    slider: mountKitSlider, fader: mountKitFader, numberbox: mountKitNumberBox,
    'hw-switch': mountKitHardwareSwitch, 'led-button': mountKitHardwareSwitch, rocker: mountKitRockerSwitch,
    'step-strip': mountKitStepStrip, led: mountKitLed, vu: mountKitVu, lcd: mountKitLcdCell,
    adsr: mountKitAdsrCell, 'xy-pad': mountKitXyPadCell, 'mod-matrix': mountKitModMatrixCell,
  };
  return (map[kind] || mountKitKnob)(host, scope, bridge, spec, options);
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
