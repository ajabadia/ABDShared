/**
 * ABDShared -- Components/FxFaceplates/faceplates/GenericFxFaceplate.js
 * Universal Fallback Faceplate sobre UnitFxShell + UnitKit (`0` overrides, skin 'ms2000').
 * Strictly < 100 lines. 0 #hex/rgb.
 */

import { UnitFxShell } from '../../UnitKit/index.js';

const FALLBACK_PARAMS = [
  { key: 'p1', label: 'PARAM 1', defaultValue: 0.5 },
  { key: 'p2', label: 'PARAM 2', defaultValue: 0.5 },
  { key: 'mix', label: 'DRY / WET', defaultValue: 1.0 },
];

export class GenericFxFaceplate {
  constructor(container, bridge, options = {}) {
    const desc = bridge?.getDescriptor?.() || {};
    this.algoId = desc.algoId || 'generic_fx';
    const rawParams = desc.params?.length ? desc.params : FALLBACK_PARAMS;

    this.shell = new UnitFxShell(container, bridge, {
      algoId: this.algoId,
      className: 'abd-fx-chassis-shell abd-generic-fx-faceplate',
      title: `${(desc.name || this.algoId).toUpperCase()} RACK PROCESSOR`,
      subtitle: (desc.category || 'fx').toUpperCase(),
      knobSize: 'md',
      params: rawParams.map((p) => ({
        min: 0, max: 1, defaultValue: 0.5, size: 'md',
        format: (v) => `${Math.round(v * 100)}%`,
        ...p,
        label: (p.label || p.key || '').toUpperCase(),
      })),
    }, options);

    this.el = this.shell.el;
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  destroy() { this.shell.destroy(); }
}

export function createGenericFxFaceplate(container, bridge, options) {
  return new GenericFxFaceplate(container, bridge, options);
}
