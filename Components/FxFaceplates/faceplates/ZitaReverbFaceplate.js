/**
 * ABDShared -- Components/FxFaceplates/faceplates/ZitaReverbFaceplate.js
 * Bespoke Zita Reverb Studio 19'' Rack Faceplate sobre UnitFxShell + UnitKit (`0` overrides).
 * Strictly < 100 lines. 0 #hex/rgb.
 */

import { UnitFxShell } from '../../UnitKit/index.js';

const ZITA_PARAMS = [
  { key: 'decay', label: 'DECAY TIME', defaultValue: 0.65, format: (v) => `${(0.5 + v * 6.5).toFixed(1)}s` },
  { key: 'damp', label: 'HF DAMPING', defaultValue: 0.45, format: (v) => `${(1 + v * 15).toFixed(1)} kHz` },
  { key: 'size', label: 'ROOM SIZE', defaultValue: 0.70, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'preDelay', label: 'PRE-DELAY', defaultValue: 0.20, format: (v) => `${Math.round(v * 100)} ms` },
  { key: 'lowCut', label: 'LOW CUT', defaultValue: 0.15, format: (v) => `${Math.round(20 + v * 400)} Hz` },
];

export class ZitaReverbFaceplate {
  constructor(container, bridge, options = {}) {
    this.algoId = 'zita';
    this.curvePath = null;

    const updateCurve = (st = {}) => {
      const decay = st.decay ?? bridge?.getParam?.('decay') ?? 0.65;
      const size = st.size ?? bridge?.getParam?.('size') ?? 0.7;
      const peakY = Math.round(55 - decay * 40);
      const endX = Math.round(200 + size * 180);
      this.curvePath?.setAttribute('d', `M 20 60 Q 60 ${peakY}, 140 ${Math.round(peakY + 15)} T ${endX} 60 L ${endX} 65 L 20 65 Z`);
    };

    this.shell = new UnitFxShell(container, bridge, {
      algoId: 'zita',
      className: 'abd-fx-chassis-shell abd-zita-faceplate',
      title: 'ZITA HIGH-DENSITY DIGITAL REVERB',
      subtitle: 'DIFFUSE CONCERT HALL',
      knobSize: 'md',
      params: ZITA_PARAMS,
      mountVisual: (visHost) => {
        visHost.innerHTML = `<div class="abd-kit-lcd"><svg viewBox="0 0 400 70" width="100%" height="70" style="display:block"><path id="zita-curve-path" d="M 20 60 Q 50 15, 120 30 T 260 50 T 380 60 L 380 65 L 20 65 Z" fill="color-mix(in srgb, var(--abd-kit-accent) 25%, transparent)" stroke="var(--abd-kit-accent)" stroke-width="2"/><text x="200" y="38" fill="currentColor" font-size="9" text-anchor="middle" font-family="monospace">ZITA DIFFUSION MATRIX // STEREO DAMPING</text></svg></div>`;
        this.curvePath = visHost.querySelector('#zita-curve-path');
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

export function createZitaReverbFaceplate(container, bridge, options) {
  return new ZitaReverbFaceplate(container, bridge, options);
}
