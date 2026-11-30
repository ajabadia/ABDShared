/**
 * ABDShared -- Components/FxFaceplates/faceplates/StereoDelayFaceplate.js
 * Bespoke Stereo / Ping-Pong Delay 19'' Rack Faceplate sobre UnitFxShell + UnitKit (`0` overrides).
 * Strictly < 100 lines. 0 #hex/rgb.
 */

import { UnitFxShell, mountKitToggle } from '../../UnitKit/index.js';

const DELAY_PARAMS = [
  { key: 'time', label: 'DELAY TIME', defaultValue: 0.50, format: (v) => `${Math.round(20 + v * 980)} ms` },
  { key: 'fb', label: 'FEEDBACK', defaultValue: 0.45, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'damp', label: 'HF DAMPING', defaultValue: 0.30, format: (v) => `${(1 + (1 - v) * 15).toFixed(1)} kHz` },
  { key: 'spread', label: 'STEREO SPREAD', defaultValue: 0.80, format: (v) => `${Math.round(v * 100)}%` },
];

export class StereoDelayFaceplate {
  constructor(container, bridge, options = {}) {
    this.algoId = 'stereo_delay';
    this.shell = new UnitFxShell(container, bridge, {
      algoId: 'stereo_delay',
      className: 'abd-fx-chassis-shell abd-delay-faceplate',
      title: 'SYNCHRONIZED STEREO DIGITAL DELAY',
      subtitle: 'DUAL TAPS & PING-PONG',
      knobSize: 'md',
      params: DELAY_PARAMS,
      mountVisual: (visHost, sh) => {
        const row = document.createElement('div');
        row.className = 'abd-kit-row';
        visHost.appendChild(row);
        const copts = { locale: sh.locale, context: sh.context };
        mountKitToggle(row, sh.scope, bridge, { key: 'sync', label: 'BPM SYNC', defaultValue: 1 }, copts);
        mountKitToggle(row, sh.scope, bridge, { key: 'pingPong', label: 'PING-PONG', defaultValue: 1 }, copts);
      },
    }, options);

    this.el = this.shell.el;
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  destroy() { this.shell.destroy(); }
}

export function createStereoDelayFaceplate(container, bridge, options) {
  return new StereoDelayFaceplate(container, bridge, options);
}
