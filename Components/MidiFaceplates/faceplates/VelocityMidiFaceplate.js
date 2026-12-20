/**
 * ABDShared -- Components/MidiFaceplates/faceplates/VelocityMidiFaceplate.js
 * Universal UnitKit v2 PG-1000 Faceplate for Velocity Curve & Window Shaper.
 * Strictly < 100 lines. 0 <select>, 0 <input type="range">, 0 #hex/rgb.
 */

import {
  UnitBindingScope, createKitCard, mountKitFader, mountKitSegmented, mountKitToggle, resolveUnitContext,
} from '../../UnitKit/index.js';

const PRESETS = [
  { velSwitch: 0, velCurve: 0, velMin: 1, velMax: 127, velFixed: 100 },
  { velSwitch: 1, velCurve: 1, velMin: 30, velMax: 118, velFixed: 100 },
  { velSwitch: 1, velCurve: 3, velMin: 20, velMax: 127, velFixed: 100 },
  { velSwitch: 1, velCurve: 4, velMin: 1, velMax: 127, velFixed: 110 },
];

export class VelocityMidiFaceplate {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge;
    this.locale = options.locale === 'en' ? 'en' : 'es';
    this.context = resolveUnitContext('la50_synth', {
      skin: 'pg1000',
      controlMap: { continuous: 'fader', choice: 'segmented', discrete: 'segmented', select: 'segmented' },
      faderSizes: { sm: 54, md: 64, lg: 86 },
      ...options,
    });
    this.scope = new UnitBindingScope();
    this.el = document.createElement('div');
    this.el.className = 'abd-kit-surface abd-midi-velocity-faceplate';
    this.el.dataset.kitSkin = 'pg1000';
    this.render();
    if (this.container) this.container.appendChild(this.el);
    this.syncFromBridge();
  }

  render() {
    this.scope.destroy();
    this.el.replaceChildren();
    const card = createKitCard(this.el, { id: 'vel-midi', title: 'VELOCITY SHAPER · CURVE & RANGE' });
    const opts = { locale: this.locale, context: this.context };
    const topRow = document.createElement('div');
    topRow.className = 'abd-kit-row';
    const faderRow = document.createElement('div');
    faderRow.className = 'abd-kit-controls';
    card.bodyEl.append(topRow, faderRow);

    mountKitToggle(topRow, this.scope, this.bridge, {
      key: 'velSwitch', label: 'Active', labelEs: 'Activo', defaultValue: 0,
    }, opts);
    mountKitSegmented(topRow, this.scope, this.bridge, {
      key: 'velCurve', label: 'Curve', labelEs: 'Curva', variant: 'led', defaultValue: 0,
      choices: [
        { label: 'LIN', value: 0 }, { label: 'SOFT', value: 1 }, { label: 'HARD', value: 2 },
        { label: 'S-CRV', value: 3 }, { label: 'FIXED', value: 4 },
      ],
    }, opts);
    mountKitFader(faderRow, this.scope, this.bridge, {
      key: 'velMin', label: 'Min Vel', labelEs: 'Vel Mín', min: 1, max: 127, intStep: true, defaultValue: 1,
      format: (v) => `${Math.round(Number(v))}`,
    }, opts);
    mountKitFader(faderRow, this.scope, this.bridge, {
      key: 'velMax', label: 'Max Vel', labelEs: 'Vel Máx', min: 1, max: 127, intStep: true, defaultValue: 127,
      format: (v) => `${Math.round(Number(v))}`,
    }, opts);
    mountKitFader(faderRow, this.scope, this.bridge, {
      key: 'velFixed', label: 'Fixed', labelEs: 'Fija', min: 1, max: 127, intStep: true, defaultValue: 100,
      format: (v) => `${Math.round(Number(v))}`,
    }, opts);
  }

  loadPreset(idx) {
    const p = PRESETS[Math.max(0, Math.min(PRESETS.length - 1, Number(idx) || 0))];
    if (!p || !this.bridge?.setParam) return;
    for (const [k, v] of Object.entries(p)) this.bridge.setParam(k, v);
    this.syncFromBridge();
  }

  syncFromBridge() { this.scope.sync(this.bridge?.getState?.() || {}, this.bridge); }
  setLocale(loc) { this.locale = loc === 'en' ? 'en' : 'es'; this.render(); this.syncFromBridge(); }
  destroy() { this.scope.destroy(); this.el.remove(); }
}

export const createVelocityMidiFaceplate = (c, b, o = {}) => new VelocityMidiFaceplate(c, b, o);
