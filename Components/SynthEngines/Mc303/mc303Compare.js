/**
 * ABDShared — Components/SynthEngines/Mc303/mc303Compare.js
 * Compare A/B snapshot controller for the MC-303 engine panel.
 */

import { safeSetBridgeParam } from '../../UnitKit/index.js';

export function createMc303Compare({ bridge, shell = null, displayBus, specs }) {
  let shellRef = shell;
  let base = null;
  let other = null;
  let presetName = null;
  let button = null;

  const snapshot = () => {
    const st = bridge?.getState?.() || {};
    const out = {};
    for (const sp of specs) {
      const v = st[sp.key] ?? bridge?.getParam?.(sp.key) ?? sp.defaultValue ?? 0;
      out[sp.key] = Number.isFinite(Number(v)) ? Number(v) : (sp.defaultValue ?? 0);
    }
    return out;
  };

  const apply = (patch = {}) => {
    for (const [k, v] of Object.entries(patch)) {
      if (!Number.isFinite(Number(v))) continue;
      safeSetBridgeParam(bridge, k, Number(v));
      shellRef?.setParamVisual(k, Number(v));
    }
    shellRef?.syncFromBridge();
  };

  return {
    setShell(sh) { shellRef = sh; },
    setButton(btn) { button = btn; },
    toggle() {
      if (!button) return;
      if (!base) base = snapshot();
      const active = button.getAttribute('aria-pressed') === 'true';
      if (!active) {
        other = snapshot();
        apply(base);
        button.setAttribute('aria-pressed', 'true');
        button.textContent = 'Compare: A';
        displayBus?.showClipboard('COMPARE', 'A (Orig)');
        return;
      }
      apply(other || base);
      button.setAttribute('aria-pressed', 'false');
      button.textContent = 'Compare: B';
      displayBus?.showClipboard('COMPARE', 'B (Edit)');
    },
    syncPreset(name) {
      if (!name || name === presetName) return;
      presetName = name;
      base = snapshot();
      other = null;
      if (button) {
        button.setAttribute('aria-pressed', 'false');
        button.textContent = 'Compare';
      }
    },
  };
}
