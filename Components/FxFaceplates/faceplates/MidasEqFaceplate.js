/**
 * ABDShared -- Components/FxFaceplates/faceplates/MidasEqFaceplate.js
 * Bespoke British Console 4-Band Parametric EQ sobre UnitFxShell + UnitKit (`0` overrides, faders verticales).
 * Strictly < 100 lines. 0 #hex/rgb.
 */

import { UnitFxShell } from '../../UnitKit/index.js';

const MIDAS_MODES = [['BRITISH WARMTH', 0], ['SURGICAL CLEAN', 1], ['VINTAGE INDUCTOR', 2]];
const fmtDb = (v) => `${(-12 + v * 24).toFixed(1)} dB`;
const fmtQ = (v) => (0.3 + v * 4.7).toFixed(1);
const MIDAS_PARAMS = [
  { key: 'lowGain', label: 'LOW GAIN', kind: 'fader', size: 'sm', bipolar: true, defaultValue: 0.50, format: fmtDb },
  { key: 'lowFreq', label: 'LOW FREQ', size: 'sm', defaultValue: 0.25, format: (v) => `${Math.round(30 + v * 420)} Hz` },
  { key: 'midGain', label: 'LO-MID GAIN', kind: 'fader', size: 'sm', bipolar: true, defaultValue: 0.55, format: fmtDb },
  { key: 'midFreq', label: 'LO-MID FREQ', size: 'sm', defaultValue: 0.35, format: (v) => `${Math.round(150 + v * 1850)} Hz` },
  { key: 'midQ', label: 'LO-MID Q', size: 'sm', defaultValue: 0.40, format: fmtQ },
  { key: 'hiMidGain', label: 'HI-MID GAIN', kind: 'fader', size: 'sm', bipolar: true, defaultValue: 0.50, format: fmtDb },
  { key: 'hiMidFreq', label: 'HI-MID FREQ', size: 'sm', defaultValue: 0.55, format: (v) => `${(0.8 + v * 7.2).toFixed(1)} kHz` },
  { key: 'hiMidQ', label: 'HI-MID Q', size: 'sm', defaultValue: 0.40, format: fmtQ },
  { key: 'hiGain', label: 'HIGH GAIN', kind: 'fader', size: 'sm', bipolar: true, defaultValue: 0.50, format: fmtDb },
  { key: 'hiFreq', label: 'HIGH FREQ', size: 'sm', defaultValue: 0.65, format: (v) => `${(2.0 + v * 14.0).toFixed(1)} kHz` },
];

export class MidasEqFaceplate {
  constructor(container, bridge, options = {}) {
    this.algoId = 'midas_eq';
    this.curvePath = null;
    const updateCurve = (st = {}) => {
      const g = (k, def) => (st[k] ?? bridge?.getParam?.(k) ?? def) - 0.5;
      const yLo = Math.round(35 - g('lowGain', 0.5) * 36);
      const yLmf = Math.round(35 - g('midGain', 0.55) * 38);
      const yHmf = Math.round(35 - g('hiMidGain', 0.5) * 38);
      const yHi = Math.round(35 - g('hiGain', 0.5) * 36);
      this.curvePath?.setAttribute('d', `M 20 ${yLo} C 70 ${yLo}, 110 ${yLmf}, 160 ${yLmf} C 210 ${yLmf}, 250 ${yHmf}, 300 ${yHmf} C 340 ${yHmf}, 360 ${yHi}, 380 ${yHi}`);
    };

    this.shell = new UnitFxShell(container, bridge, {
      algoId: 'midas_eq',
      className: 'abd-fx-chassis-shell abd-midas-eq-faceplate',
      title: 'MIDAS HERITAGE 4-BAND SWEPT EQUALIZER',
      subtitle: 'FULL PARAMETRIC CONSOLE STRIP',
      modeKey: 'mode',
      modes: MIDAS_MODES,
      params: MIDAS_PARAMS,
      mountVisual: (visHost) => {
        visHost.innerHTML = `<div class="abd-kit-lcd"><svg viewBox="0 0 400 70" width="100%" height="70" style="display:block"><line x1="20" y1="35" x2="380" y2="35" stroke="currentColor" stroke-opacity="0.25" stroke-width="1" stroke-dasharray="2 2"/><path id="midas-curve-path" d="M 20 35 C 70 20, 110 20, 150 35 C 190 50, 230 15, 270 35 C 310 45, 340 45, 380 45" fill="none" stroke="var(--abd-kit-accent)" stroke-width="2.2" stroke-linecap="round"/><text x="200" y="60" fill="currentColor" font-size="9" text-anchor="middle" font-family="monospace">LOW SHELF // LO-MID PEAK // HI-MID PEAK // HIGH SHELF</text></svg></div>`;
        this.curvePath = visHost.querySelector('#midas-curve-path');
      },
      onParamInput: () => updateCurve(),
      onSync: (st) => updateCurve(st),
    }, options);

    this.el = this.shell.el;
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  destroy() { this.curvePath = null; this.shell.destroy(); }
}

export function createMidasEqFaceplate(container, bridge, options) {
  return new MidasEqFaceplate(container, bridge, options);
}
