/**
 * ABDShared — Components/UnitKit/unitKeyboardMasterStrip.js
 * Reusable compact Master strip to the right of @abdsynths/midi-keyb:
 * top row (Tune + Pan small knobs) + bottom row (large RotaryLedKnob Master Volume).
 * Strictly < 120 lines. Zero hardcoded colors.
 */

import { RotaryLedKnob } from '../rotaryLedKnob.js';
import { UnitBindingScope } from './unitBindingScope.js';
import { mountKitKnob } from './unitKitControls.js';
import {
  getSpecDefault,
  kitNormToRaw,
  kitSpecToNorm,
  resolveSpecKey,
  resolveSpecLabel,
  safeSetBridgeParam,
} from './unitKitParamMath.js';

export function mountKeyboardMasterStrip(container, opts = {}) {
  if (!container) return null;
  const { bridge, scope, tuneSpec, panSpec, volumeSpec, getLocale, unitId, size = 52, numLeds = 15 } = opts;
  const activeScope = scope || new UnitBindingScope();
  const ownsScope = !scope;
  let locale = (typeof getLocale === 'function' ? getLocale() : opts.locale) || 'es';

  const strip = document.createElement('div');
  strip.className = 'abd-kbd-master-strip kbd-side-tray';
  const topRow = document.createElement('div');
  topRow.className = 'abd-kbd-master-top';
  const volRow = document.createElement('div');
  volRow.className = 'abd-kbd-master-vol';
  strip.append(topRow, volRow);
  container.appendChild(strip);

  const volKey = volumeSpec ? resolveSpecKey(volumeSpec) : '';
  let volKnob = null;

  const renderStrip = () => {
    topRow.innerHTML = '';
    volRow.innerHTML = '';
    const loc = locale === 'es' ? 'es' : 'en';
    const showVal = opts.showValue ?? false;
    if (tuneSpec) mountKitKnob(topRow, activeScope, bridge, tuneSpec, { locale: loc, size: 'sm', showValue: showVal, unitId });
    if (panSpec) mountKitKnob(topRow, activeScope, bridge, panSpec, { locale: loc, size: 'sm', showValue: showVal, unitId });
    if (volumeSpec && volKey) {
      const volLabel = resolveSpecLabel(volumeSpec, loc);
      const raw = bridge?.getParam?.(volKey) ?? getSpecDefault(volumeSpec);
      volKnob = new RotaryLedKnob(volRow, {
        size,
        numLeds,
        bipolar: false,
        step: 1 / 127,
        value: kitSpecToNorm(volumeSpec, raw),
        label: volLabel,
        ariaLabel: volLabel,
        format: (v) => String(Math.round(kitNormToRaw(volumeSpec, v))),
        showValue: showVal,
        onDragStart: () => bridge?.beginGesture?.(volKey),
        onDragEnd: () => bridge?.endGesture?.(volKey),
        onChange: (v) => safeSetBridgeParam(bridge, volKey, kitNormToRaw(volumeSpec, v)),
      });
      activeScope.register(volKey, volKnob, (r) => volKnob.setValue(kitSpecToNorm(volumeSpec, r), false));
    }
  };

  renderStrip();

  return {
    el: strip,
    sync(st) { activeScope.sync(st, bridge); },
    setLocale(nextLoc) {
      locale = nextLoc === 'es' ? 'es' : 'en';
      if (ownsScope) activeScope.destroy();
      renderStrip();
      activeScope.sync(bridge?.getState?.() || {}, bridge);
    },
    destroy() {
      if (ownsScope) activeScope.destroy();
      else volKnob?.destroy?.();
      strip.remove();
    },
  };
}
