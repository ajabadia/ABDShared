/**
 * ABDShared — Components/SynthEngines/LinearArithmetic/La50BlockFxView.js
 * Zero-dropdown PG-1000 Effects blocks (sliders-top / buttons-bottom; complex params in Drawer).
 * Strictly < 110 lines. 0 <select> dropdowns.
 */

import { UnitBindingScope, mountKitBlockGroup, resolveUnitContext } from '../../UnitKit/index.js';
import { LA50_I18N, LA50_PARAM_SPECS } from './la50ParamSpecs.js';
import {
  LA50_CHORUS_MODE_CHOICES, LA50_OUTPUT_MODE_CHOICES,
  LA50_REVERB_BUTTON_CHOICES, LA50_REVERB_QUICK_CHOICES,
} from './la50Pg1000Specs.js';

const sp = (k, tp = '') => ({ ...LA50_PARAM_SPECS[k], key: tp ? `${tp}.${k}` : k });

function buildFxBlockRows(txt, es) {
  const mkToneFx = (tp) => ({
    id: `fx_${tp}`,
    title: tp === 'u' ? 'Upper Tone · EQ & Chorus' : 'Lower Tone · EQ & Chorus',
    titleEs: tp === 'u' ? 'Upper Tone · EQ y Chorus' : 'Lower Tone · EQ y Chorus',
    basic: [
      sp('lowEqGain', tp), sp('highEqGain', tp), sp('chorusRate', tp), sp('chorusDepth', tp), sp('chorusBalance', tp),
      { key: `${tp}.chorusType`, label: txt.chorusMode, kind: 'segmented', choices: LA50_CHORUS_MODE_CHOICES, defaultValue: 0 },
    ],
    expanded: [
      sp('lowEqFreq', tp), sp('highEqFreq', tp), sp('highEqQ', tp),
      { key: `${tp}.chorusType`, label: txt.chorusMode, kind: 'segmented', choices: LA50_CHORUS_MODE_CHOICES, defaultValue: 0 },
    ],
  });
  const master = {
    id: 'fx_master',
    title: `[PATCH MASTER] · ${txt.fxMasterReverb}`,
    titleEs: `[PATCH MASTER] · ${txt.fxMasterReverb}`,
    basic: [
      sp('reverbBalance'), sp('totalVolume'), sp('upperBalance'), sp('splitPoint'),
      { key: 'reverbType', label: es ? 'Reverb Rápida' : 'Quick Reverb', kind: 'segmented', choices: LA50_REVERB_QUICK_CHOICES, defaultValue: 2 },
      { key: 'outputMode', label: txt.outputRouting, kind: 'segmented', compact: true, choices: LA50_OUTPUT_MODE_CHOICES, defaultValue: 0 },
    ],
    expanded: [
      sp('reverbType'), sp('portaTime'), sp('bendRange'),
      { key: 'reverbType', label: txt.reverbAlgo, kind: 'segmented', choices: LA50_REVERB_BUTTON_CHOICES, defaultValue: 0 },
      { key: 'outputMode', label: txt.outputRouting, kind: 'segmented', compact: true, choices: LA50_OUTPUT_MODE_CHOICES, defaultValue: 0 },
    ],
  };
  return [
    { cls: 'abd-kit-grid-2', sections: [mkToneFx('u'), mkToneFx('l')] },
    { cls: 'abd-kit-grid abd-kit-grid--blocks', sections: [master] },
  ];
}

export class La50BlockFxView {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.context = options.context || resolveUnitContext(options.engineTypeId || 'la50_synth', options);
    this.onOpenDrawer = typeof options.onOpenDrawer === 'function' ? options.onOpenDrawer : null;
    this.onParamInput = typeof options.onParamInput === 'function' ? options.onParamInput : null;
    this.scope = new UnitBindingScope();
    this.blockGroups = [];
    this._lastState = {};

    this.el = document.createElement('div');
    this.el.className = 'la50-fx-view';
    this.render();
    if (this.container) this.container.appendChild(this.el);
  }

  render() {
    this.blockGroups.forEach((g) => g?.destroy?.());
    this.blockGroups = [];
    this.scope.destroy();
    this.el.replaceChildren();

    const txt = LA50_I18N[this.locale] || LA50_I18N.en;
    const es = this.locale === 'es';
    const opts = {
      locale: this.locale,
      context: this.context,
      ...(this.onOpenDrawer ? { onOpenDrawer: this.onOpenDrawer } : {}),
      ...(this.onParamInput ? { onParamInput: this.onParamInput } : {}),
    };
    for (const row of buildFxBlockRows(txt, es)) {
      const grid = document.createElement('div');
      grid.className = row.cls;
      this.el.appendChild(grid);
      this.blockGroups.push(mountKitBlockGroup(grid, this.scope, this.bridge, row.sections, opts));
    }
  }

  sync(state = {}) {
    const base = typeof this.bridge?.getState === 'function' ? (this.bridge.getState() || {}) : {};
    this._lastState = { ...this._lastState, ...base, ...state };
    this.scope.sync(this._lastState, this.bridge);
  }

  destroy() {
    this.blockGroups.forEach((g) => g?.destroy?.());
    this.blockGroups = [];
    this.scope.destroy();
    this.el.remove();
  }
}
