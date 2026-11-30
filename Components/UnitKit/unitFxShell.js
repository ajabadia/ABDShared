/**
 * ABDShared — Components/UnitKit/unitFxShell.js
 * Canonical DRY Effect Faceplate Shell built on the exact same UnitKit primitives
 * (UnitBindingScope, createKitCard, mountKitSegmented, mountKitSpecCell, runUnitBoundary).
 * Strictly < 200 lines.
 */

import { resolveUnitContext } from './unitKitRegistry.js';
import { createKitCard } from './unitKitCards.js';
import { UnitBindingScope, runUnitBoundary } from './unitBindingScope.js';
import { mountKitSegmented, mountKitSpecCell } from './unitKitControls.js';

export class UnitFxShell {
  constructor(container, bridge, spec = {}, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge;
    this.spec = spec;
    this.options = options;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    const desc = bridge?.getDescriptor?.() || {};
    this.algoId = spec.algoId || options.algoId || desc.algoId || 'generic_fx';
    this.context = resolveUnitContext(this.algoId, { size: 'lg', ...options });
    this.scope = new UnitBindingScope();
    this.visualCleanup = null;

    this.el = document.createElement('div');
    this.el.className = `abd-kit-surface abd-kit-fx-surface${spec.className ? ` ${spec.className}` : ''}`;
    this.el.dataset.fxAlgo = this.algoId;
    this.render();
    if (this.container) this.container.appendChild(this.el);
    this.syncFromBridge();
  }

  render() {
    this.destroyChildren();
    const desc = this.bridge?.getDescriptor?.() || {};
    const title = this.spec.title || this.spec.banner || desc.name || this.algoId;
    const sub = this.spec.subtitle || this.spec.sub || desc.category || '';

    const card = createKitCard(this.el, {
      id: this.algoId,
      title,
      hasHeaderActions: Boolean(sub || (this.spec.modes && this.spec.modes.length > 0)),
    });

    if (sub && card.actionsEl) {
      const badge = document.createElement('span');
      badge.className = 'abd-kit-pill';
      badge.textContent = String(sub).toUpperCase();
      card.actionsEl.appendChild(badge);
    }

    if (typeof this.spec.mountVisual === 'function') {
      const visHost = document.createElement('div');
      visHost.className = 'abd-kit-fx-visual';
      card.cardEl.insertBefore(visHost, card.bodyEl);
      this.visualCleanup = runUnitBoundary(visHost, this.algoId, 'visual', () => this.spec.mountVisual(visHost, this));
    }

    if (Array.isArray(this.spec.modes) && this.spec.modes.length > 0 && this.spec.modeKey) {
      const modeRow = document.createElement('div');
      modeRow.className = 'abd-kit-row';
      card.cardEl.insertBefore(modeRow, card.bodyEl);
      mountKitSegmented(modeRow, this.scope, this.bridge, {
        key: this.spec.modeKey,
        label: this.spec.modeLabel || '',
        variant: this.spec.modeVariant || 'led',
        defaultValue: this.spec.modeDefault ?? 0,
        choices: this.spec.modes.map((m, idx) => (
          Array.isArray(m) ? { label: m[0], value: m[1] } : (typeof m === 'object' ? m : { label: String(m), value: idx })
        )),
      }, {
        locale: this.locale,
        context: this.context,
        onParamInput: (k, v) => this.spec.onParamInput?.(k, v, this),
      });
    }

    const params = this.spec.params?.length ? this.spec.params : (desc.params || []);
    for (const p of params) {
      mountKitSpecCell(card.bodyEl, this.scope, this.bridge, {
        min: 0, max: 1, size: p.size || this.spec.knobSize || 'lg', ...p,
      }, {
        locale: this.locale,
        context: this.context,
        onParamInput: (k, v) => this.spec.onParamInput?.(k, v, this),
      });
    }
  }

  syncFromBridge() {
    const state = this.bridge?.getState?.() || {};
    this.scope.sync(state, this.bridge);
    runUnitBoundary(this.el, this.algoId, 'sync', () => this.spec.onSync?.(state, this));
  }

  setParamVisual(key, value) { this.scope.setParamVisual(key, value); this.spec.onParamVisual?.(key, value, this); }
  setModulation(key, normDelta) { this.scope.setModulation(key, normDelta); }
  setLocale(locale) { this.locale = locale === 'es' ? 'es' : 'en'; this.render(); this.syncFromBridge(); }

  destroyChildren() {
    if (typeof this.visualCleanup === 'function') this.visualCleanup();
    else this.visualCleanup?.destroy?.();
    this.visualCleanup = null;
    this.scope.destroy();
    this.el.innerHTML = '';
  }

  destroy() { this.destroyChildren(); this.el.remove(); }
}

export function createKitFxFaceplate(spec) {
  return (container, bridge, options = {}) => new UnitFxShell(container, bridge, spec, options);
}
