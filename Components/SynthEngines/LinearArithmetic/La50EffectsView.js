/**
 * ABDShared — Components/SynthEngines/LinearArithmetic/La50EffectsView.js
 * Vista UnitKit de Efectos Roland LA-50: EQ 2 bandas + Multi-Chorus BBD por Tone + Master Digital Reverb.
 * Strict line limit: < 200 lines. 0 overrides (hereda contexto 'ms2000').
 */

import {
  UnitBindingScope,
  createKitCard,
  createKitSubCard,
  mountKitKnob,
  mountKitSelect,
  resolveUnitContext,
} from '../../UnitKit/index.js';
import {
  LA50_CHORUS_MODES,
  LA50_I18N,
  LA50_OUTPUT_MODES,
  LA50_PARAM_SPECS,
  LA50_REVERB_TYPES,
} from './la50ParamSpecs.js';

const TONE_FX_KNOBS = [
  'lowEqFreq', 'lowEqGain', 'highEqFreq', 'highEqQ', 'highEqGain',
  'chorusRate', 'chorusDepth', 'chorusBalance',
];
const MASTER_FX_KNOBS = [
  'reverbBalance', 'totalVolume', 'upperBalance', 'splitPoint', 'portaTime', 'bendRange',
];

export class La50EffectsView {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.context = options.context || resolveUnitContext(options.engineTypeId || 'la50_synth', options);
    this.scope = new UnitBindingScope();

    this.el = document.createElement('div');
    this.el.className = 'la50-fx-view abd-kit-pane-body';
    this.render();
    if (this.container) this.container.appendChild(this.el);
  }

  render() {
    this.scope.destroy();
    this.el.replaceChildren();
    const txt = LA50_I18N[this.locale] || LA50_I18N.en;
    const es = this.locale === 'es';
    const opts = { locale: this.locale, context: this.context };

    const eqCard = createKitCard(this.el, { id: 'la50-fx-eq', title: txt.fxToneEqChorus });
    const grid = document.createElement('div');
    grid.className = 'abd-kit-grid-2';
    eqCard.bodyEl.appendChild(grid);

    for (const tp of ['u', 'l']) {
      const title = tp === 'u'
        ? (es ? 'Upper Tone · EQ y Multi-Chorus' : 'Upper Tone · EQ & Multi-Chorus')
        : (es ? 'Lower Tone · EQ y Multi-Chorus' : 'Lower Tone · EQ & Multi-Chorus');
      const sub = createKitSubCard(grid, { id: `la50-fx-${tp}`, title });
      const chrSel = mountKitSelect(sub.bodyEl, this.scope, this.bridge, {
        key: `${tp}.chorusType`, label: txt.chorusMode, choices: LA50_CHORUS_MODES, default: 0,
      }, opts);
      chrSel.cell.dataset.el = `${tp}-chorus-mode`;
      for (const k of TONE_FX_KNOBS) {
        mountKitKnob(sub.bodyEl, this.scope, this.bridge, {
          ...LA50_PARAM_SPECS[k], key: `${tp}.${k}`,
        }, { ...opts, size: 'sm' });
      }
    }

    const masterCard = createKitCard(this.el, {
      id: 'la50-fx-master',
      title: `[PATCH MASTER] · ${txt.fxMasterReverb}`,
    });
    const selRow = document.createElement('div');
    selRow.className = 'abd-kit-row';
    masterCard.bodyEl.appendChild(selRow);

    const revSel = mountKitSelect(selRow, this.scope, this.bridge, {
      key: 'reverbType', label: txt.reverbAlgo, choices: LA50_REVERB_TYPES, default: 0,
    }, opts);
    revSel.cell.dataset.el = 'reverb-type';

    const outSel = mountKitSelect(selRow, this.scope, this.bridge, {
      key: 'outputMode', label: txt.outputRouting, choices: LA50_OUTPUT_MODES, default: 0,
    }, opts);
    outSel.cell.dataset.el = 'output-mode';

    const knobRow = document.createElement('div');
    knobRow.className = 'abd-kit-controls';
    masterCard.bodyEl.appendChild(knobRow);
    for (const k of MASTER_FX_KNOBS) {
      mountKitKnob(knobRow, this.scope, this.bridge, {
        ...LA50_PARAM_SPECS[k], key: k,
      }, { ...opts, size: 'sm' });
    }
  }

  sync(state = {}) {
    this.scope.sync(state, this.bridge);
  }

  destroy() {
    this.scope.destroy();
    this.el.remove();
  }
}
