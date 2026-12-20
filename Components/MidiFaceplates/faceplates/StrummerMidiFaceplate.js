/**
 * ABDShared -- Components/MidiFaceplates/faceplates/StrummerMidiFaceplate.js
 * Universal UnitKit v2 PG-1000 Faceplate for Chord Strummer (Guitar / Harp stagger).
 * Strictly < 100 lines. 0 <select>, 0 <input type="range">, 0 #hex/rgb.
 */

import {
  UnitBindingScope, createKitCard, mountKitFader, mountKitSegmented, mountKitToggle, resolveUnitContext,
} from '../../UnitKit/index.js';

const PRESETS = [
  { strumSwitch: 0, strumDir: 0, strumSpread: 24, strumDecay: -10 },
  { strumSwitch: 1, strumDir: 0, strumSpread: 18, strumDecay: -12 },
  { strumSwitch: 1, strumDir: 1, strumSpread: 32, strumDecay: -20 },
  { strumSwitch: 1, strumDir: 2, strumSpread: 45, strumDecay: 15 },
];

export class StrummerMidiFaceplate {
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
    this.el.className = 'abd-kit-surface abd-midi-strummer-faceplate';
    this.el.dataset.kitSkin = 'pg1000';
    this.render();
    if (this.container) this.container.appendChild(this.el);
    this.syncFromBridge();
  }

  render() {
    this.scope.destroy();
    this.el.replaceChildren();
    const card = createKitCard(this.el, { id: 'strum-midi', title: 'CHORD STRUMMER · HARP & GUITAR' });
    const opts = { locale: this.locale, context: this.context };
    const topRow = document.createElement('div');
    topRow.className = 'abd-kit-row';
    const faderRow = document.createElement('div');
    faderRow.className = 'abd-kit-controls';
    card.bodyEl.append(topRow, faderRow);

    mountKitToggle(topRow, this.scope, this.bridge, {
      key: 'strumSwitch', label: 'Strum', labelEs: 'Rasgueo', defaultValue: 0,
    }, opts);
    mountKitSegmented(topRow, this.scope, this.bridge, {
      key: 'strumDir', label: 'Direction', labelEs: 'Dirección', variant: 'led', defaultValue: 0,
      choices: [{ label: 'DOWN', value: 0 }, { label: 'UP', value: 1 }, { label: 'ALT', value: 2 }],
    }, opts);
    mountKitFader(faderRow, this.scope, this.bridge, {
      key: 'strumSpread', label: 'Spread', labelEs: 'Espaciado', min: 5, max: 80, intStep: true, defaultValue: 24,
      format: (v) => `${Math.round(Number(v))} ms`,
    }, opts);
    mountKitFader(faderRow, this.scope, this.bridge, {
      key: 'strumDecay', label: 'Vel Slope', labelEs: 'Pend. Vel', min: -50, max: 50, intStep: true, bipolar: true, defaultValue: -10,
      format: (v) => `${Math.round(Number(v))}%`,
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

export const createStrummerMidiFaceplate = (c, b, o = {}) => new StrummerMidiFaceplate(c, b, o);
