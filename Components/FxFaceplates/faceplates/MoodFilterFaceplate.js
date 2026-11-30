/**
 * ABDShared -- Components/FxFaceplates/faceplates/MoodFilterFaceplate.js
 * Bespoke Transistor Ladder Low-Pass Filter sobre UnitFxShell + UnitKit (`0` overrides, skin 'ms2000').
 * Strictly < 100 lines. 0 #hex/rgb.
 */

import { UnitFxShell } from '../../UnitKit/index.js';

const MOOD_MODES = [
  ['6 dB (1-POLE)', 0],
  ['12 dB (2-POLE)', 1],
  ['18 dB (3-POLE)', 2],
  ['24 dB (4-POLE LADDER)', 3],
];

const MOOD_PARAMS = [
  { key: 'cutoff', label: 'CUTOFF FREQ', defaultValue: 0.55, format: (v) => `${Math.round(20 * Math.pow(1000, v))} Hz` },
  { key: 'reso', label: 'RESONANCE', defaultValue: 0.65, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'drive', label: 'PREAMP DRIVE', defaultValue: 0.35, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'envAmt', label: 'ENV MOD DEPTH', defaultValue: 0.50, format: (v) => `${Math.round((v - 0.5) * 200)}%` },
  { key: 'lfoRate', label: 'LFO RATE', defaultValue: 0.25, format: (v) => `${(0.1 + v * 9.9).toFixed(1)} Hz` },
];

export class MoodFilterFaceplate {
  constructor(container, bridge, options = {}) {
    this.algoId = 'mood_filter';
    this.curveEls = {};

    const updateCurve = (st = {}) => {
      const cut = st.cutoff ?? bridge?.getParam?.('cutoff') ?? 0.55;
      const reso = st.reso ?? bridge?.getParam?.('reso') ?? 0.65;
      const cutX = Math.round(60 + cut * 280);
      const peakY = Math.round(25 - reso * 18);
      this.curveEls.path?.setAttribute('d', `M 20 25 L ${Math.max(25, cutX - 35)} 25 Q ${cutX - 10} ${peakY}, ${cutX} ${peakY + 6} Q ${cutX + 18} 55, ${Math.min(380, cutX + 70)} 65 L 380 65`);
      if (this.curveEls.line) { this.curveEls.line.setAttribute('x1', String(cutX)); this.curveEls.line.setAttribute('x2', String(cutX)); }
      if (this.curveEls.dot) { this.curveEls.dot.setAttribute('cx', String(cutX)); this.curveEls.dot.setAttribute('cy', String(peakY + 6)); }
    };

    this.shell = new UnitFxShell(container, bridge, {
      algoId: 'mood_filter',
      className: 'abd-fx-chassis-shell abd-mood-filter-faceplate',
      title: 'MOOD LADDER FILTER // VOLTAGE CONTROLLED LPF',
      subtitle: 'TRANSISTOR SATURATION',
      modeKey: 'mode',
      modeDefault: 3,
      modes: MOOD_MODES,
      knobSize: 'md',
      params: MOOD_PARAMS,
      mountVisual: (visHost) => {
        visHost.innerHTML = `<div class="abd-kit-lcd"><svg viewBox="0 0 400 70" width="100%" height="70" style="display:block"><path id="mood-curve-path" d="M 20 25 L 180 25 Q 210 10, 220 20 Q 235 55, 300 65 L 380 65" fill="none" stroke="var(--abd-kit-accent)" stroke-width="2.5" stroke-linecap="round"/><line id="mood-curve-line" x1="220" y1="15" x2="220" y2="65" stroke="currentColor" stroke-opacity="0.3" stroke-dasharray="2 2"/><circle id="mood-curve-dot" cx="220" cy="20" r="4" fill="var(--abd-kit-accent)"/><text x="200" y="58" fill="currentColor" font-size="9" text-anchor="middle" font-family="monospace">24dB/OCT TRANSISTOR SLOPE // SELF-OSCILLATING RESONANCE</text></svg></div>`;
        this.curveEls = {
          path: visHost.querySelector('#mood-curve-path'),
          line: visHost.querySelector('#mood-curve-line'),
          dot: visHost.querySelector('#mood-curve-dot'),
        };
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
  destroy() { this.curveEls = {}; this.shell.destroy(); }
}

export function createMoodFilterFaceplate(container, bridge, options) {
  return new MoodFilterFaceplate(container, bridge, options);
}
