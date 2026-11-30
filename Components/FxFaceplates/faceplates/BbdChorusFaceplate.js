/**
 * ABDShared -- Components/FxFaceplates/faceplates/BbdChorusFaceplate.js
 * Bespoke Roland Juno BBD Chorus Faceplate sobre UnitFxShell + UnitKit (`0` overrides).
 * Strictly < 100 lines. 0 #hex/rgb.
 */

import { UnitFxShell } from '../../UnitKit/index.js';

const BBD_MODES = [
  ['OFF', 0],
  ['CHORUS I (SLOW / LUSH)', 1],
  ['CHORUS II (FAST / VIBRANT)', 2],
  ['CHORUS I + II (WARM ROTARY)', 3],
];

const BBD_PARAMS = [
  { key: 'rate', label: 'LFO RATE', defaultValue: 0.40, format: (v) => `${(0.1 + v * 4.9).toFixed(2)} Hz` },
  { key: 'depth', label: 'MOD DEPTH', defaultValue: 0.70, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'width', label: 'STEREO WIDTH', defaultValue: 0.85, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'noise', label: 'BBD NOISE', defaultValue: 0.10, format: (v) => `${Math.round(v * 100)}%` },
];

export class BbdChorusFaceplate {
  constructor(container, bridge, options = {}) {
    this.algoId = 'bbd_chorus';
    this.shell = new UnitFxShell(container, bridge, {
      algoId: 'bbd_chorus',
      className: 'abd-fx-chassis-shell abd-bbd-faceplate',
      title: 'ANALOG BBD STEREO CHORUS (MN3009 EMULATION)',
      subtitle: 'JAPANESE BUCKET BRIGADE',
      modeKey: 'mode',
      modeDefault: 3,
      modes: BBD_MODES,
      knobSize: 'md',
      params: BBD_PARAMS,
    }, options);

    this.el = this.shell.el;
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  destroy() { this.shell.destroy(); }
}

export function createBbdChorusFaceplate(container, bridge, options) {
  return new BbdChorusFaceplate(container, bridge, options);
}
