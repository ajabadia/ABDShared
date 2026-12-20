/**
 * ABDShared -- Components/MidiFaceplates/faceplates/NoteRepeatMidiFaceplate.js
 * Universal UnitKit v2 PG-1000 Faceplate for Tempo-Synced Note Repeat / Ratchet.
 * Strictly < 100 lines. 0 <select>, 0 <input type="range">, 0 #hex/rgb.
 */

import {
  UnitBindingScope, createKitCard, mountKitFader, mountKitSegmented, mountKitToggle, resolveUnitContext,
} from '../../UnitKit/index.js';

const PRESETS = [
  { repeatSwitch: 0, repeatRate: 2, repeatGate: 65 },
  { repeatSwitch: 1, repeatRate: 0, repeatGate: 75 },
  { repeatSwitch: 1, repeatRate: 2, repeatGate: 60 },
  { repeatSwitch: 1, repeatRate: 4, repeatGate: 45 },
];

export class NoteRepeatMidiFaceplate {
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
    this.el.className = 'abd-kit-surface abd-midi-repeat-faceplate';
    this.el.dataset.kitSkin = 'pg1000';
    this.render();
    if (this.container) this.container.appendChild(this.el);
    this.syncFromBridge();
  }

  render() {
    this.scope.destroy();
    this.el.replaceChildren();
    const card = createKitCard(this.el, { id: 'repeat-midi', title: 'NOTE REPEAT · RATCHET' });
    const opts = { locale: this.locale, context: this.context };
    const topRow = document.createElement('div');
    topRow.className = 'abd-kit-row';
    const faderRow = document.createElement('div');
    faderRow.className = 'abd-kit-controls';
    card.bodyEl.append(topRow, faderRow);

    mountKitToggle(topRow, this.scope, this.bridge, {
      key: 'repeatSwitch', label: 'Repeat', labelEs: 'Repetir', defaultValue: 0,
    }, opts);
    mountKitSegmented(topRow, this.scope, this.bridge, {
      key: 'repeatRate', label: 'Rate', labelEs: 'División', variant: 'led', defaultValue: 2,
      choices: [
        { label: '1/8', value: 0 }, { label: '1/8T', value: 1 }, { label: '1/16', value: 2 },
        { label: '1/16T', value: 3 }, { label: '1/32', value: 4 },
      ],
    }, opts);
    mountKitFader(faderRow, this.scope, this.bridge, {
      key: 'repeatGate', label: 'Gate', labelEs: 'Puerta', min: 15, max: 95, intStep: true, defaultValue: 65,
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

export const createNoteRepeatMidiFaceplate = (c, b, o = {}) => new NoteRepeatMidiFaceplate(c, b, o);
