/**
 * ABDShared — Components/UnitKit/unitKitExtendedControls.js
 * Extended DRY control mounters for vertical faders, NumberBox and hardware switches/LED buttons.
 * Strictly < 200 lines.
 */

import { resolveUnitContext } from './unitKitRegistry.js';
import {
  formatKitValue, getSpecDefault, kitNormToRaw,
  kitSpecToNorm, resolveSpecKey, resolveSpecLabel, safeSetBridgeParam,
} from './unitKitParamMath.js';

function createExtCell(host, spec, labelText, variantClass = '') {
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

export function mountKitFader(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const key = resolveSpecKey(spec);
  const labelText = resolveSpecLabel(spec, locale, options.t);
  const cell = createExtCell(host, spec, labelText, 'abd-kit-cell--fader');
  const SliderCtor = ctx.resolveComponent('slider');
  const defRaw = getSpecDefault(spec);
  const defNorm = kitSpecToNorm(spec, defRaw);
  const showVal = options.showFaderValue ?? ctx.showFaderValue ?? true;

  const valEl = document.createElement('span');
  valEl.className = 'abd-kit-val';
  valEl.textContent = formatKitValue(spec, defRaw, locale);
  const sliderHost = document.createElement('div');
  sliderHost.className = 'abd-kit-fader-host';
  if (showVal) cell.append(sliderHost, valEl);
  else cell.append(sliderHost);

  const orientation = options.orientation || spec.orientation || 'vertical';
  const length = ctx.resolveFaderSize(options.size ?? spec.size ?? 'md');
  const toEng = typeof spec.wireToEngine === 'function' ? spec.wireToEngine : (x) => x;
  const fromEng = typeof spec.engineToWire === 'function' ? spec.engineToWire : (x) => x;

  const slider = new SliderCtor(sliderHost, {
    skin: ctx.skin,
    orientation,
    length,
    paramIndex: spec.paramIndex,
    showValue: showVal,
    defaultValue: defNorm,
    value: defNorm,
    onDragStart: () => { if (!spec.disabled) bridge?.beginGesture?.(key); },
    onDragEnd: () => { if (!spec.disabled) bridge?.endGesture?.(key); },
    onChange: (n) => {
      if (spec.disabled) return;
      const wire = kitNormToRaw(spec, n);
      const formatted = formatKitValue(spec, wire, locale);
      valEl.textContent = formatted;
      safeSetBridgeParam(bridge, key, toEng(wire));
      options.onParamInput?.(key, wire, spec);
      options.onParamTouch?.(labelText, formatted, key);
    },
  });

  scope?.register(key, slider, (ev) => {
    const wire = fromEng(ev);
    const norm = kitSpecToNorm(spec, wire);
    if (typeof slider.setValueSilent === 'function') slider.setValueSilent(norm);
    else slider.setValue?.(norm);
    valEl.textContent = formatKitValue(spec, wire, locale);
  });
  return { cell, control: slider, valEl: showVal ? valEl : null };
}

export function mountKitNumberBox(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const key = resolveSpecKey(spec);
  const labelText = resolveSpecLabel(spec, locale, options.t);
  const cell = createExtCell(host, spec, '', 'abd-kit-cell--wide');
  const NumberBoxCtor = ctx.resolveComponent('numberbox');
  const defRaw = getSpecDefault(spec);
  const toEng = typeof spec.wireToEngine === 'function' ? spec.wireToEngine : (x) => x;
  const fromEng = typeof spec.engineToWire === 'function' ? spec.engineToWire : (x) => x;
  const integer = Boolean(spec.intStep || (Number.isFinite(spec.step) && spec.step >= 1));

  const box = new NumberBoxCtor(cell, {
    id: spec.domId,
    label: labelText,
    value: defRaw,
    min: spec.min ?? 0,
    max: spec.max ?? 127,
    step: spec.step ?? 1,
    integer,
    unit: spec.unit || '',
    format: typeof spec.format === 'function' ? (n) => spec.format(n, locale) : null,
    disabled: Boolean(spec.disabled),
    skin: ctx.skin,
    onChange: (val) => {
      if (spec.disabled) return;
      safeSetBridgeParam(bridge, key, toEng(val));
      options.onParamInput?.(key, val, spec);
    },
  });

  scope?.register(key, box, (ev) => box.setValue?.(fromEng(ev)));
  return { cell, control: box };
}

export function mountKitHardwareSwitch(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const key = resolveSpecKey(spec);
  const labelText = resolveSpecLabel(spec, locale, options.t);
  const defRaw = getSpecDefault(spec);
  const toEng = typeof spec.wireToEngine === 'function' ? spec.wireToEngine : (x) => x;
  const fromEng = typeof spec.engineToWire === 'function' ? spec.engineToWire : (x) => x;
  const useLed = spec.kind === 'led-button' || options.variant === 'led-button' || spec.variant === 'led-button';
  const cell = createExtCell(host, spec, useLed ? labelText : '', 'abd-kit-cell--wide');

  const emitChange = (on) => {
    if (spec.disabled) return;
    const wire = on ? 1 : 0;
    safeSetBridgeParam(bridge, key, toEng(wire));
    options.onParamInput?.(key, wire, spec);
  };

  if (useLed) {
    const LedCtor = ctx.resolveComponent('ledButton');
    const led = new LedCtor(cell, {
      color: options.color || spec.color || 'orange',
      size: options.size || spec.size || 'normal',
      momentary: Boolean(spec.momentary),
      label: spec.buttonLabel || '',
      value: defRaw >= 0.5,
      onChange: emitChange,
    });
    // EffectLEDButton.setValue fires onChange, so use setValueSilent during bridge sync.
    scope?.register(key, led, (ev) => {
      const next = fromEng(ev) >= 0.5;
      if (typeof led.setValueSilent === 'function') led.setValueSilent(next);
      else led.setValue?.(next);
    });
    return { cell, control: led };
  }

  const SwitchCtor = ctx.resolveComponent('hwSwitch');
  const sizeVal = options.size ?? spec.size;
  const sw = new SwitchCtor(cell, {
    label: labelText,
    activeLabel: spec.activeLabel,
    inactiveLabel: spec.inactiveLabel,
    size: typeof sizeVal === 'number' && Number.isFinite(sizeVal) ? sizeVal : 48,
    value: defRaw >= 0.5,
    onChange: (on) => {
      emitChange(on);
      const valText = on ? (spec.activeLabel || 'ON') : (spec.inactiveLabel || 'OFF');
      options.onParamTouch?.(labelText, valText, key);
    },
  });
  scope?.register(key, sw, (ev) => {
    const next = fromEng(ev) >= 0.5;
    if (typeof sw.setValueSilent === 'function') sw.setValueSilent(next);
    else sw.setValue?.(next);
  });
  return { cell, control: sw };
}
