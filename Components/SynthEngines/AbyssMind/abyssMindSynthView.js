/**
 * ABDShared — Components/SynthEngines/AbyssMind/abyssMindSynthView.js
 * Block-based responsive UnitKit surface for AbyssMind (11 blocks in 3 rows: 4+4+3).
 * Strictly < 150 lines. 0 #hex/rgb literals. Zero emojis.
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
import { ABYSSMIND_BLOCK_ROWS, ABYSSMIND_PARAM_SPECS } from './abyssMindParamSpecs.js';

export class AbyssMindSynthView {
  constructor(container, bridge, options = {}) {
    this.container = container;
    this.bridge = bridge;
    this.options = options;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.context = options.context || resolveUnitContext(options.unitId || 'abyssmind_synth', options);
    this.scope = new UnitBindingScope();
    this.lastValues = new Map();
    this.blocks = [];

    this.el = document.createElement('div');
    this.el.className = 'abyssmind-synth-surface';
    this.render();
    if (this.container) this.container.appendChild(this.el);
  }

  _initDefaults() {
    for (const spec of ABYSSMIND_PARAM_SPECS) {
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
      cardIdPrefix: 'abyssmind-',
      cardClass: 'abyssmind-module-card',
      onOpenDrawer: this.options.onOpenDrawer,
      onInstanceChange: this.options.onInstanceChange,
      onParamInput: (key, wire, spec) => {
        this.lastValues.set(key, wire);
        this._evaluateAllConditions();
        const lbl = resolveSpecLabel(spec, this.locale);
        const fmt = formatKitValue(spec, wire, this.locale);
        this.options.onParamTouch?.(lbl, fmt, key, wire);
      },
    };

    for (const rowDef of ABYSSMIND_BLOCK_ROWS) {
      const rowEl = document.createElement('div');
      rowEl.className = rowDef.row === 'bottom' ? 'abyssmind-row-bottom' : 'abyssmind-row-top';
      rowEl.dataset.row = rowDef.row;
      const grp = mountKitBlockGroup(rowEl, this.scope, this.bridge, rowDef.sections, opts);
      for (const blockApi of grp.blocks) {
        blockApi.card.cardEl.dataset.module = blockApi.card.cardEl.dataset.block || '';
      }
      this.blocks.push(...grp.blocks);
      this.el.appendChild(rowEl);
    }
    this._evaluateAllConditions();
  }

  sync(state = {}) {
    for (const spec of ABYSSMIND_PARAM_SPECS) {
      const key = resolveSpecKey(spec);
      const val = (state && Object.prototype.hasOwnProperty.call(state, key))
        ? state[key]
        : this.bridge?.getParam?.(key);
      if (Number.isFinite(val)) this.lastValues.set(key, val);
    }
    this.scope.sync(state, this.bridge);
    this._evaluateAllConditions();
  }

  setParamVisual(key, value) {
    if (Number.isFinite(value)) this.lastValues.set(key, value);
    this.scope.setParamVisual(key, value);
    this._evaluateAllConditions();
  }

  setModulation(key, normDelta) {
    this.scope.setModulation(key, normDelta);
  }

  getSnapshot() {
    const out = {};
    for (const spec of ABYSSMIND_PARAM_SPECS) {
      const val = this.lastValues.has(spec.key)
        ? this.lastValues.get(spec.key)
        : (this.bridge?.getParam?.(spec.key) ?? getSpecDefault(spec));
      out[spec.key] = Number.isFinite(val) ? val : getSpecDefault(spec);
    }
    return out;
  }

  applyPatch(patchMap = {}) {
    for (const [key, val] of Object.entries(patchMap)) {
      if (!Number.isFinite(val)) continue;
      this.setParamVisual(key, val);
      safeSetBridgeParam(this.bridge, key, val);
    }
  }

  destroy() {
    this.scope.destroy();
    this.blocks = [];
    this.el.remove();
  }
}
