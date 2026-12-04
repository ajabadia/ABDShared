/**
 * ABDShared — Components/SynthEngines/Juno601/juno601SynthView.js
 * Block-based responsive UnitKit v2 surface for JUNiO-601.
 * Strictly < 130 lines. 0 #hex/rgb literals. Zero emojis.
 */

import {
  UnitBindingScope,
  formatKitValue,
  getSpecDefault,
  mountKitBlockGroup,
  resolveSpecKey,
  resolveSpecLabel,
  resolveUnitContext,
  safeSetBridgeParam,
} from '../../UnitKit/index.js';
import { JUNO601_BLOCK_ROWS, JUNO601_PARAM_SPECS } from './juno601Blocks.js';

export class Juno601SynthView {
  constructor(container, bridge, options = {}) {
    this.container = container;
    this.bridge = bridge;
    this.options = options;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.context = options.context || resolveUnitContext(options.unitId || 'juno601_synth', options);
    this.scope = new UnitBindingScope();
    this.lastValues = new Map();
    this.blocks = [];

    this.el = document.createElement('div');
    this.el.className = 'juno601-synth-surface';
    this.render();
    if (this.container) this.container.appendChild(this.el);
  }

  _initDefaults() {
    for (const spec of JUNO601_PARAM_SPECS) {
      const key = resolveSpecKey(spec);
      if (!this.lastValues.has(key)) this.lastValues.set(key, getSpecDefault(spec));
    }
  }

  _stateObject() {
    const out = {};
    for (const [k, v] of this.lastValues.entries()) out[k] = v;
    return out;
  }

  _evaluateAllConditions() {
    const st = this._stateObject();
    for (const b of this.blocks) b.evaluateConditions(st);
  }

  render() {
    this.scope.destroy();
    this.blocks = [];
    this.el.replaceChildren();
    this._initDefaults();

    const opts = {
      locale: this.locale,
      context: this.context,
      cardIdPrefix: 'juno601-',
      cardClass: 'juno601-module-card',
      onOpenDrawer: this.options.onOpenDrawer,
      onParamInput: (key, wire, spec) => {
        this.lastValues.set(key, wire);
        this._evaluateAllConditions();
        const lbl = resolveSpecLabel(spec, this.locale);
        const valText = formatKitValue(spec, wire, this.locale);
        this.options.displayBus?.pushParam?.(key, lbl, valText, { origin: 'ui_drag' });
        safeSetBridgeParam(this.bridge, key, wire, { origin: 'ui_drag' });
        this.options.onParamVisual?.(key, wire);
      },
    };

    for (const rowDef of JUNO601_BLOCK_ROWS) {
      const rowEl = document.createElement('div');
      rowEl.className = `juno601-row juno601-row--${rowDef.row}`;
      rowEl.dataset.row = rowDef.row;
      const grp = mountKitBlockGroup(rowEl, this.scope, this.bridge, rowDef.sections, opts);
      for (const blockApi of grp.blocks) {
        blockApi.card.cardEl.dataset.section = blockApi.card.cardEl.dataset.block || '';
      }
      this.blocks.push(...grp.blocks);
      this.el.appendChild(rowEl);
    }
    this._evaluateAllConditions();
  }

  sync(state = {}) {
    if (!state || typeof state !== 'object') return;
    for (const spec of JUNO601_PARAM_SPECS) {
      const key = resolveSpecKey(spec);
      const val = state[key] ?? this.bridge?.getParam?.(key);
      if (val !== undefined && val !== null) {
        this.lastValues.set(key, Number(val));
        this.scope.setParamVisual(key, val);
      }
    }
    this._evaluateAllConditions();
  }

  setParamVisual(key, value) {
    this.lastValues.set(key, Number(value));
    this.scope.setParamVisual(key, value);
    this._evaluateAllConditions();
  }

  setModulation(key, normDelta) { this.scope.setModulation(key, normDelta); }
  destroy() { this.scope.destroy(); this.blocks = []; this.el.remove(); }
}
