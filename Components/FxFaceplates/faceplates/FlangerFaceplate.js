/**
 * ABDShared -- Components/FxFaceplates/faceplates/FlangerFaceplate.js
 * Bespoke Vintage Stereo Flanger & Comb Resonator Faceplate sobre UnitFxShell + UnitKit (`0` overrides).
 * Strictly < 100 lines. 0 #hex/rgb.
 */

import { UnitFxShell } from '../../UnitKit/index.js';

const FLANGER_MODES = [
  ['JET FLANGE', 0],
  ['THROUGH-ZERO', 1],
  ['METALLIC COMB', 2],
  ['BARBER POLE', 3],
];

const FLANGER_PARAMS = [
  { key: 'rate', label: 'LFO RATE', defaultValue: 0.35, format: (v) => `${(0.05 + v * 4.95).toFixed(2)} Hz` },
  { key: 'depth', label: 'SWEEP DEPTH', defaultValue: 0.75, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'fb', label: 'RESONANCE', defaultValue: 0.70, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'manual', label: 'MANUAL DELAY', defaultValue: 0.30, format: (v) => `${(0.5 + v * 9.5).toFixed(1)} ms` },
  { key: 'width', label: 'STEREO WIDTH', defaultValue: 0.80, format: (v) => `${Math.round(v * 100)}%` },
];

export class FlangerFaceplate {
  constructor(container, bridge, options = {}) {
    this.algoId = 'flanger';
    this.wave1 = null;
    this.wave2 = null;

    const updateWave = (st = {}) => {
      const depth = st.depth ?? bridge?.getParam?.('depth') ?? 0.75;
      const amp = Math.round(10 + depth * 20);
      this.wave1?.setAttribute('d', `M 20 35 Q 60 ${35 - amp}, 100 35 T 180 35 T 260 35 T 340 35 T 380 35`);
      this.wave2?.setAttribute('d', `M 20 35 Q 60 ${35 + amp}, 100 35 T 180 35 T 260 35 T 340 35 T 380 35`);
    };

    this.shell = new UnitFxShell(container, bridge, {
      algoId: 'flanger',
      className: 'abd-fx-chassis-shell abd-flanger-faceplate',
      title: 'STEREO BBD FLANGER // DUAL COMB FILTER',
      subtitle: 'TIME-VARYING DELAY MATRIX',
      modeKey: 'mode',
      modeDefault: 0,
      modes: FLANGER_MODES,
      knobSize: 'md',
      params: FLANGER_PARAMS,
      mountVisual: (visHost) => {
        visHost.innerHTML = `<div class="abd-kit-lcd"><svg viewBox="0 0 400 70" width="100%" height="70" style="display:block"><path id="flanger-wave-1" d="M 20 35 Q 60 10, 100 35 T 180 35 T 260 35 T 340 35 T 380 35" fill="none" stroke="var(--abd-kit-accent)" stroke-width="2" stroke-linecap="round"/><path id="flanger-wave-2" d="M 20 35 Q 60 60, 100 35 T 180 35 T 260 35 T 340 35 T 380 35" fill="none" stroke="color-mix(in srgb, var(--abd-kit-accent) 50%, transparent)" stroke-width="1.5" stroke-dasharray="3 2"/><text x="200" y="58" fill="currentColor" font-size="9" text-anchor="middle" font-family="monospace">BBD COMB RESONANCE // STEREO ANTI-PHASE SWEEP</text></svg></div>`;
        this.wave1 = visHost.querySelector('#flanger-wave-1');
        this.wave2 = visHost.querySelector('#flanger-wave-2');
      },
      onParamInput: () => updateWave(),
      onSync: (st) => updateWave(st),
    }, options);

    this.el = this.shell.el;
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  destroy() { this.wave1 = null; this.wave2 = null; this.shell.destroy(); }
}

export function createFlangerFaceplate(container, bridge, options) {
  return new FlangerFaceplate(container, bridge, options);
}
