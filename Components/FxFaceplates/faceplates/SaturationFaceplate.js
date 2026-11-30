/**
 * ABDShared -- Components/FxFaceplates/faceplates/SaturationFaceplate.js
 * Bespoke Analog Tape / Tube Saturation 19'' Rack Faceplate sobre UnitFxShell + UnitKit (`0` overrides).
 * Strictly < 100 lines. 0 #hex/rgb.
 */

import { UnitFxShell } from '../../UnitKit/index.js';

const SAT_CURVES = [
  ['WARM TAPE', 0],
  ['TRIODE TUBE', 1],
  ['GERMANIUM DIODE', 2],
  ['HARD OVERDRIVE', 3],
];

const SAT_PARAMS = [
  { key: 'drive', label: 'DRIVE', defaultValue: 0.40, format: (v) => `+${(v * 24).toFixed(1)} dB` },
  { key: 'tone', label: 'WARMTH / TONE', defaultValue: 0.50, format: (v) => `${(-6 + v * 12).toFixed(1)} dB` },
  { key: 'bias', label: 'BIAS SYMMETRY', defaultValue: 0.30, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'level', label: 'OUTPUT LEVEL', defaultValue: 0.80, format: (v) => `${(-18 + v * 18).toFixed(1)} dB` },
];

export class SaturationFaceplate {
  constructor(container, bridge, options = {}) {
    this.algoId = 'saturation';
    this.shell = new UnitFxShell(container, bridge, {
      algoId: 'saturation',
      className: 'abd-fx-chassis-shell abd-sat-faceplate',
      title: 'DISCRETE TAPE & PREAMP SATURATION',
      subtitle: 'EVEN/ODD HARMONICS',
      modeKey: 'curve',
      modeDefault: 0,
      modes: SAT_CURVES,
      knobSize: 'md',
      params: SAT_PARAMS,
    }, options);

    this.el = this.shell.el;
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  destroy() { this.shell.destroy(); }
}

export function createSaturationFaceplate(container, bridge, options) {
  return new SaturationFaceplate(container, bridge, options);
}
