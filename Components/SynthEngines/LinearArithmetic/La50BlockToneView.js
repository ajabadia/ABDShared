/**
 * ABDShared — Components/SynthEngines/LinearArithmetic/La50BlockToneView.js
 * 2-row hardware UnitKit v2 block grid for ABDRD50 Standalone (matching ABDRMC-303 layout).
 * Strictly < 80 lines.
 */

import { UnitBindingScope, mountKitBlockGroup, resolveUnitContext } from '../../UnitKit/index.js';
import { buildLa50ToneBlockRows } from './la50Blocks.js';

export class La50BlockToneView {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.context = options.context || resolveUnitContext(options.unitId || 'la50_synth', options);
    this.onOpenDrawer = typeof options.onOpenDrawer === 'function' ? options.onOpenDrawer : null;
    this.onParamInput = typeof options.onParamInput === 'function' ? options.onParamInput : null;
    this.tone = 'u';
    this.scope = new UnitBindingScope();
    this.blockGroups = [];
    this._lastState = {};

    this.el = document.createElement('div');
    this.el.className = 'la50-block-tone-view';
    this.render();
    if (this.container) this.container.appendChild(this.el);
  }

  setTone(tp) {
    const next = tp === 'l' ? 'l' : 'u';
    if (next === this.tone) return;
    this.tone = next;
    this.render();
    this.sync(this._lastState);
  }

  render() {
    this.blockGroups.forEach((g) => g?.destroy?.());
    this.blockGroups = [];
    this.scope.destroy();
    this.el.replaceChildren();

    const opts = {
      locale: this.locale,
      context: this.context,
      cardIdPrefix: 'd50-',
      ...(this.onOpenDrawer ? { onOpenDrawer: this.onOpenDrawer } : {}),
      ...(this.onParamInput ? { onParamInput: this.onParamInput } : {}),
    };
    for (const row of buildLa50ToneBlockRows(this.tone)) {
      const grid = document.createElement('div');
      grid.className = 'abd-kit-grid abd-kit-grid--blocks';
      grid.dataset.row = row.row;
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
