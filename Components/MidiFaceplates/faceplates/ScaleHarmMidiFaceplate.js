/**
 * ABDShared -- Components/MidiFaceplates/faceplates/ScaleHarmMidiFaceplate.js
 * Universal UnitKit v2 PG-1000 Faceplate for Scale Quantizer & Harmonizer.
 * Strictly < 110 lines. 0 <select>, 0 <input type="range">, 0 #hex/rgb.
 */

import {
  UnitBindingScope, createKitCard, mountKitFader, mountKitSegmented, mountKitToggle, resolveUnitContext,
} from '../../UnitKit/index.js';

const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SCALES = ['CHR', 'MAJ', 'MIN', 'DOR', 'PHR', 'MIX', 'PMAJ', 'PMIN'];
const PRESETS = [
  { scaleSwitch: 0, scaleRoot: 0, scaleType: 0, harmInterval: 0, harmLevel: 80 },
  { scaleSwitch: 1, scaleRoot: 0, scaleType: 1, harmInterval: 1, harmLevel: 72 },
  { scaleSwitch: 1, scaleRoot: 9, scaleType: 2, harmInterval: 2, harmLevel: 68 },
  { scaleSwitch: 1, scaleRoot: 0, scaleType: 7, harmInterval: 3, harmLevel: 60 },
];

export class ScaleHarmMidiFaceplate {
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
    this.el.className = 'abd-kit-surface abd-midi-scale-faceplate';
    this.el.dataset.kitSkin = 'pg1000';
    this.render();
    if (this.container) this.container.appendChild(this.el);
    this.syncFromBridge();
  }

  render() {
    this.scope.destroy();
    this.el.replaceChildren();
    const card = createKitCard(this.el, { id: 'scale-midi', title: 'SCALE QUANTIZER & HARMONIZER' });
    const opts = { locale: this.locale, context: this.context };
    const topRow = document.createElement('div');
    topRow.className = 'abd-kit-row';
    const scaleRow = document.createElement('div');
    scaleRow.className = 'abd-kit-row';
    const faderRow = document.createElement('div');
    faderRow.className = 'abd-kit-controls';
    card.bodyEl.append(topRow, scaleRow, faderRow);

    mountKitToggle(topRow, this.scope, this.bridge, {
      key: 'scaleSwitch', label: 'Scale', labelEs: 'Escala', defaultValue: 0,
    }, opts);
    mountKitSegmented(topRow, this.scope, this.bridge, {
      key: 'scaleRoot', label: 'Root', labelEs: 'Tónica', defaultValue: 0,
      choices: ROOTS.map((label, value) => ({ label, value })),
    }, opts);
    mountKitSegmented(scaleRow, this.scope, this.bridge, {
      key: 'scaleType', label: 'Mode', labelEs: 'Modo', defaultValue: 1,
      choices: SCALES.map((label, value) => ({ label, value })),
    }, opts);
    mountKitSegmented(faderRow, this.scope, this.bridge, {
      key: 'harmInterval', label: 'Harmony', labelEs: 'Armonía', variant: 'led', defaultValue: 0,
      choices: [
        { label: 'OFF', value: 0 }, { label: '+3RD', value: 1 }, { label: '+5TH', value: 2 },
        { label: '+8VA', value: 3 }, { label: '-8VA', value: 4 },
      ],
    }, opts);
    mountKitFader(faderRow, this.scope, this.bridge, {
      key: 'harmLevel', label: 'Harm Vel', labelEs: 'Vel Arm', min: 0, max: 100, intStep: true, defaultValue: 80,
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

export const createScaleHarmMidiFaceplate = (c, b, o = {}) => new ScaleHarmMidiFaceplate(c, b, o);
