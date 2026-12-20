/**
 * ABDShared -- Components/MidiFaceplates/faceplates/ChaseMidiFaceplate.js
 * Universal UnitKit v2 PG-1000 Faceplate for Chase Play (MIDI Note Echo).
 * Strictly < 100 lines. 0 <select>, 0 <input type="range">, 0 #hex/rgb.
 */

import {
  UnitBindingScope, createKitCard, mountKitFader, mountKitSegmented, mountKitToggle, resolveUnitContext,
} from '../../UnitKit/index.js';

const PRESETS = [
  { chaseSwitch: 0, chaseMode: 0, chaseTime: 35, chaseLevel: 0 },
  { chaseSwitch: 1, chaseMode: 1, chaseTime: 6, chaseLevel: 72 },
  { chaseSwitch: 1, chaseMode: 2, chaseTime: 16, chaseLevel: 65 },
  { chaseSwitch: 1, chaseMode: 0, chaseTime: 41, chaseLevel: 55 },
];

export class ChaseMidiFaceplate {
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
    this.el.className = 'abd-kit-surface abd-midi-chase-faceplate';
    this.el.dataset.kitSkin = 'pg1000';
    this.render();
    if (this.container) this.container.appendChild(this.el);
    this.syncFromBridge();
  }

  render() {
    this.scope.destroy();
    this.el.replaceChildren();
    const card = createKitCard(this.el, { id: 'chase-midi', title: 'CHASE PLAY · MIDI NOTE ECHO' });
    const opts = { locale: this.locale, context: this.context };
    const topRow = document.createElement('div');
    topRow.className = 'abd-kit-row';
    const faderRow = document.createElement('div');
    faderRow.className = 'abd-kit-controls';
    card.bodyEl.append(topRow, faderRow);

    mountKitToggle(topRow, this.scope, this.bridge, {
      key: 'chaseSwitch', label: 'Chase', labelEs: 'Chase', defaultValue: 0,
    }, opts);
    mountKitSegmented(topRow, this.scope, this.bridge, {
      key: 'chaseMode', label: 'Mode', labelEs: 'Modo', variant: 'led', defaultValue: 0,
      choices: [{ label: 'U-U', value: 0 }, { label: 'U-L', value: 1 }, { label: 'U-L-U', value: 2 }],
    }, opts);
    mountKitFader(faderRow, this.scope, this.bridge, {
      key: 'chaseTime', label: 'Delay', labelEs: 'Retardo', min: 0, max: 100, intStep: true, defaultValue: 35,
      format: (v) => `${Math.round(20 + Number(v) * 9.8)} ms`,
    }, opts);
    mountKitFader(faderRow, this.scope, this.bridge, {
      key: 'chaseLevel', label: 'Level', labelEs: 'Nivel', min: 0, max: 100, intStep: true, defaultValue: 50,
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

export const createChaseMidiFaceplate = (c, b, o = {}) => new ChaseMidiFaceplate(c, b, o);
