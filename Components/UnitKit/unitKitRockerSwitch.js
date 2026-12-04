/**
 * ABDShared — Components/UnitKit/unitKitRockerSwitch.js
 * Canonical bicolor hardware rocker switch (OFF / ON) for UnitKit analog panels.
 * Strictly < 80 lines. 100% token-driven.
 */

import { resolveUnitContext } from './unitKitRegistry.js';
import { getSpecDefault, resolveSpecKey, resolveSpecLabel, safeSetBridgeParam } from './unitKitParamMath.js';

export function mountKitRockerSwitch(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const key = resolveSpecKey(spec);
  const compact = Boolean(options.compact ?? spec.compact);
  const color = options.color || spec.rockerColor || spec.color || 'ivory';
  const labelText = compact && !options.showLabel ? '' : resolveSpecLabel(spec, locale, options.t);
  const defOn = getSpecDefault(spec) >= 0.5;
  const toEng = typeof spec.wireToEngine === 'function' ? spec.wireToEngine : (x) => x;
  const fromEng = typeof spec.engineToWire === 'function' ? spec.engineToWire : (x) => x;

  const cell = document.createElement('div');
  cell.className = `abd-kit-cell${compact ? ' abd-kit-cell--inline' : ''}${spec.disabled ? ' is-disabled' : ''}`;
  if (key && cell.dataset) cell.dataset.paramId = key;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `abd-kit-rocker abd-kit-rocker--${color}${compact ? ' is-compact' : ''}`;
  btn.setAttribute('role', 'switch');
  btn.setAttribute('aria-checked', String(defOn));
  if (labelText || spec.label) btn.setAttribute('aria-label', labelText || spec.label);
  btn.innerHTML = `<span class="abd-kit-rocker-off">${spec.inactiveLabel || 'OFF'}</span><span class="abd-kit-rocker-on">${spec.activeLabel || 'ON'}</span>`;
  cell.appendChild(btn);

  if (labelText) {
    const lbl = document.createElement('span');
    lbl.className = 'abd-kit-label';
    lbl.textContent = labelText;
    lbl.title = labelText;
    cell.appendChild(lbl);
  }
  if (host) host.appendChild(cell);

  const setChecked = (on) => btn.setAttribute('aria-checked', String(Boolean(on)));

  btn.addEventListener('click', () => {
    if (spec.disabled) return;
    const next = btn.getAttribute('aria-checked') === 'true' ? 0 : 1;
    setChecked(next >= 0.5);
    if (typeof options.onToggle === 'function') options.onToggle(next);
    else if (bridge && key) safeSetBridgeParam(bridge, key, toEng(next));
    options.onParamInput?.(key, next, spec);
  });

  if (scope && key && !options.skipScope) {
    scope.register(key, btn, (ev) => setChecked(fromEng(ev) >= 0.5));
  }
  return { cell, control: btn, setChecked, context: ctx };
}
