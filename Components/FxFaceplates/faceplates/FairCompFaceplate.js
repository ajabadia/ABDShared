/**
 * ABDShared -- Components/FxFaceplates/faceplates/FairCompFaceplate.js
 * Bespoke Fairchild 670 Vintage Tube Limiter sobre UnitFxShell + UnitKit (`0` overrides, skin 'ms2000').
 * Strictly < 100 lines. 0 #hex/rgb.
 */

import { UnitFxShell } from '../../UnitKit/index.js';

const FAIR_MODES = [
  ['TC 1 (0.2s)', 0], ['TC 2 (0.5s)', 1], ['TC 3 (1.0s)', 2],
  ['TC 4 (2.0s)', 3], ['TC 5 (5.0s)', 4], ['TC 6 (AUTO)', 5],
];

const FAIR_PARAMS = [
  { key: 'thresh', label: 'THRESHOLD', defaultValue: 0.60, format: (v) => `${(-36 + v * 36).toFixed(1)} dB` },
  { key: 'dcBias', label: 'DC BIAS / RATIO', defaultValue: 0.50, format: (v) => `${(2 + v * 8).toFixed(1)}:1` },
  { key: 'makeup', label: 'MAKEUP GAIN', defaultValue: 0.40, format: (v) => `+${(v * 12).toFixed(1)} dB` },
  { key: 'sidechainHpf', label: 'SC HIGH-PASS', defaultValue: 0.30, format: (v) => `${Math.round(20 + v * 280)} Hz` },
  { key: 'mix', label: 'MIX (DRY/WET)', defaultValue: 1.00, format: (v) => `${Math.round(v * 100)}%` },
];

export class FairCompFaceplate {
  constructor(container, bridge, options = {}) {
    this.algoId = 'fair_comp';
    this.needle = null;

    const updateNeedle = (st = {}) => {
      const thresh = st.thresh ?? bridge?.getParam?.('thresh') ?? 0.6;
      const makeup = st.makeup ?? bridge?.getParam?.('makeup') ?? 0.4;
      const grNorm = Math.max(0, Math.min(1, (1.0 - thresh) * 0.7 + makeup * 0.3));
      const angleRad = Math.PI * (0.8 - grNorm * 0.6);
      if (this.needle) {
        this.needle.setAttribute('x2', (200 - Math.cos(angleRad) * 42).toFixed(1));
        this.needle.setAttribute('y2', (58 - Math.sin(angleRad) * 42).toFixed(1));
      }
    };

    this.shell = new UnitFxShell(container, bridge, {
      algoId: 'fair_comp',
      className: 'abd-fx-chassis-shell abd-fair-comp-faceplate',
      title: 'FAIRCHILD 670 DUAL TUBE LIMITER',
      subtitle: 'VARI-MU GAIN REDUCTION',
      modeKey: 'time',
      modeDefault: 3,
      modes: FAIR_MODES,
      knobSize: 'md',
      params: FAIR_PARAMS,
      mountVisual: (visHost) => {
        visHost.innerHTML = `<div class="abd-kit-lcd"><svg viewBox="0 0 400 70" width="100%" height="70" style="display:block"><rect x="130" y="8" width="140" height="54" rx="4" fill="var(--color-control-bg)" stroke="var(--color-border-subtle)"/><path d="M 145 48 A 50 50 0 0 1 255 48" fill="none" stroke="var(--color-border-strong)" stroke-width="2"/><line id="fair-comp-vu-needle" x1="200" y1="58" x2="175" y2="24" stroke="var(--color-danger)" stroke-width="2" stroke-linecap="round"/><circle cx="200" cy="58" r="4" fill="currentColor"/><text x="155" y="42" fill="currentColor" font-size="8" font-family="monospace">-20</text><text x="180" y="32" fill="currentColor" font-size="8" font-family="monospace">-10</text><text x="200" y="28" fill="currentColor" font-size="8" font-family="monospace">-5</text><text x="220" y="32" fill="currentColor" font-size="8" font-family="monospace">-2</text><text x="240" y="42" fill="var(--color-danger)" font-size="8" font-family="monospace">0</text><text x="200" y="52" fill="var(--abd-kit-accent)" font-size="8" font-weight="700" text-anchor="middle" font-family="monospace">VU GAIN REDUCTION</text></svg></div>`;
        this.needle = visHost.querySelector('#fair-comp-vu-needle');
      },
      onParamInput: () => updateNeedle(),
      onSync: (st) => updateNeedle(st),
    }, options);

    this.el = this.shell.el;
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  destroy() { this.needle = null; this.shell.destroy(); }
}

export function createFairCompFaceplate(container, bridge, options) {
  return new FairCompFaceplate(container, bridge, options);
}
