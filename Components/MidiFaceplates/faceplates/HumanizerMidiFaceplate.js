/**
 * ABDShared -- Components/MidiFaceplates/faceplates/HumanizerMidiFaceplate.js
 * Universal UnitKit v2 PG-1000 Faceplate for Micro-Timing & Velocity Humanizer.
 * Strictly < 100 lines. 0 <select>, 0 <input type="range">, 0 #hex/rgb.
 */

import {
  UnitBindingScope, createKitCard, mountKitFader, mountKitToggle, resolveUnitContext,
} from '../../UnitKit/index.js';

const PRESETS = [
  { humanSwitch: 0, humanTiming: 8, humanVel: 8 },
  { humanSwitch: 1, humanTiming: 5, humanVel: 6 },
  { humanSwitch: 1, humanTiming: 12, humanVel: 14 },
  { humanSwitch: 1, humanTiming: 22, humanVel: 20 },
];

export class HumanizerMidiFaceplate {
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
    this.el.className = 'abd-kit-surface abd-midi-humanizer-faceplate';
    this.el.dataset.kitSkin = 'pg1000';
    this.render();
    if (this.container) this.container.appendChild(this.el);
    this.syncFromBridge();
  }

  render() {
    this.scope.destroy();
    this.el.replaceChildren();
    const card = createKitCard(this.el, { id: 'human-midi', title: 'MICRO HUMANIZER · TIMING & VELOCITY' });
    const opts = { locale: this.locale, context: this.context };
    const topRow = document.createElement('div');
    topRow.className = 'abd-kit-row';
    const faderRow = document.createElement('div');
    faderRow.className = 'abd-kit-controls';
    card.bodyEl.append(topRow, faderRow);

    mountKitToggle(topRow, this.scope, this.bridge, {
      key: 'humanSwitch', label: 'Humanize', labelEs: 'Humanizar', defaultValue: 0,
    }, opts);
    mountKitFader(faderRow, this.scope, this.bridge, {
      key: 'humanTiming', label: 'Timing', labelEs: 'Tiempo', min: 0, max: 25, intStep: true, defaultValue: 8,
      format: (v) => `±${Math.round(Number(v))} ms`,
    }, opts);
    mountKitFader(faderRow, this.scope, this.bridge, {
      key: 'humanVel', label: 'Vel Drift', labelEs: 'Deriva Vel', min: 0, max: 25, intStep: true, defaultValue: 8,
      format: (v) => `±${Math.round(Number(v))}`,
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

export const createHumanizerMidiFaceplate = (c, b, o = {}) => new HumanizerMidiFaceplate(c, b, o);
