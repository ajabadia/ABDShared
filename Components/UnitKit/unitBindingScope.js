/**
 * ABDShared — Components/UnitKit/unitBindingScope.js
 * Lifecycle-safe parameter binding registry & UI error boundary helper for UnitKit.
 * Prevents listener leaks and isolates faulty unit/plugin callbacks. Strictly < 200 lines.
 */

export class UnitBindingScope {
  constructor() {
    this.controls = [];
    this.keyMap = new Map();
  }

  register(key, ctrl, setter, modSetter = null) {
    if (ctrl) this.controls.push(ctrl);
    if (key) {
      if (!this.keyMap.has(key)) this.keyMap.set(key, []);
      this.keyMap.get(key).push({ ctrl, setter, modSetter });
    }
    return ctrl;
  }

  sync(state = {}, bridge = null) {
    for (const [key, entries] of this.keyMap.entries()) {
      const raw = (state && Object.prototype.hasOwnProperty.call(state, key))
        ? state[key]
        : bridge?.getParam?.(key);
      if (Number.isFinite(raw)) {
        for (const e of entries) e.setter?.(raw);
      }
    }
  }

  syncAll(state = {}, bridge = null) {
    this.sync(state, bridge);
  }

  setParamVisual(key, rawValue) {
    if (!Number.isFinite(rawValue)) return;
    const entries = this.keyMap.get(key);
    if (entries) for (const e of entries) e.setter?.(rawValue);
  }

  setModulation(key, normDelta) {
    if (!Number.isFinite(normDelta)) return;
    const entries = this.keyMap.get(key);
    if (entries) for (const e of entries) e.modSetter?.(normDelta);
  }

  destroy() {
    for (const c of this.controls) c?.destroy?.();
    this.controls = [];
    this.keyMap.clear();
  }
}

export function runUnitBoundary(hostEl, unitId, phase, fn) {
  if (typeof fn !== 'function') return null;
  try {
    return fn();
  } catch (err) {
    if (hostEl) {
      const box = document.createElement('div');
      box.className = 'abd-kit-error';
      box.setAttribute('role', 'alert');
      box.textContent = `[${unitId || 'unit'}:${phase}] ${err?.message || String(err)}`;
      hostEl.appendChild(box);
    }
    return null;
  }
}
