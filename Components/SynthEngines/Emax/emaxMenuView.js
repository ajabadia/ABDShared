/**
 * ABDShared — Components/SynthEngines/Emax/emaxMenuView.js
 * Compact OS menu page inspector for Emax II (00, 13..22) mounted with UnitKit knobs.
 * Strictly < 200 lines. 0 #hex colors.
 */

import {
  UnitBindingScope,
  createKitCard,
  mountKitKnob,
  resolveUnitContext,
  safeSetBridgeParam,
} from '../../UnitKit/index.js';
import { EMAX_MENU_PAGES, EMAX_PARAM_LOOKUP } from './emaxParamSpecs.js';

let menuUid = 0;

const I18N = {
  en: { prev: 'Previous OS page', next: 'Next OS page', page: 'OS Page' },
  es: { prev: 'Página OS anterior', next: 'Página OS siguiente', page: 'Página OS' },
};

const HIDDEN_INPUT_STYLE = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;';

export class EmaxMenuView {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge;
    this.options = options;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.context = options.context || resolveUnitContext('emax_synth', options);
    this.uid = `emax-menu-${++menuUid}`;
    this.activeIndex = 0;
    this.scope = new UnitBindingScope();
    this.inputs = new Map();
    this.unsub = null;

    this.el = document.createElement('div');
    this.el.className = 'emax-menu-view';
    this.renderShell();
    if (this.container) this.container.appendChild(this.el);
    this.showPageById(EMAX_MENU_PAGES[0].id);

    if (typeof bridge.onStateChange === 'function') {
      this.unsub = bridge.onStateChange(() => this.sync());
    }
  }

  pageLabel(page) { return this.locale === 'es' ? page.labelEs : page.label; }
  get activePageId() { return EMAX_MENU_PAGES[this.activeIndex].id; }

  renderShell() {
    this.scope.destroy();
    this.el.replaceChildren();
    const t = I18N[this.locale] || I18N.en;
    const card = createKitCard(this.el, { id: 'emax-os-menu', hasHeaderActions: true });

    const nav = document.createElement('div');
    nav.className = 'abd-kit-row';
    nav.innerHTML = `<button type="button" class="btn btn-xs btn-outline" data-act="prev-page" aria-label="${t.prev}">◀</button>
      <label class="abd-kit-row"><span class="abd-kit-label">${t.page}</span><select class="abd-select__field" data-el="page-select">${EMAX_MENU_PAGES.map((p) => `<option value="${p.id}">${this.pageLabel(p)}</option>`).join('')}</select></label>
      <button type="button" class="btn btn-xs btn-outline" data-act="next-page" aria-label="${t.next}">▶</button>`;
    card.titleEl.dataset.el = 'page-title';
    card.actionsEl.appendChild(nav);

    this.card = card;
    this.el.querySelector('[data-act="prev-page"]')?.addEventListener('click', () => this.step(-1));
    this.el.querySelector('[data-act="next-page"]')?.addEventListener('click', () => this.step(1));
    this.el.querySelector('[data-el="page-select"]')?.addEventListener('change', (e) => {
      this.showPageById(e.target.value);
    });
  }

  showPageById(id) {
    const index = EMAX_MENU_PAGES.findIndex((p) => p.id === Number(id));
    if (index < 0) return false;
    this.activeIndex = index;
    this.renderPage();
    return true;
  }

  step(delta) {
    const count = EMAX_MENU_PAGES.length;
    this.showPageById(EMAX_MENU_PAGES[(this.activeIndex + delta + count) % count].id);
  }

  renderPage() {
    const page = EMAX_MENU_PAGES[this.activeIndex];
    const select = this.el.querySelector('[data-el="page-select"]');
    if (select) select.value = String(page.id);
    this.card?.setTitle(this.pageLabel(page));

    const slot = this.card?.bodyEl;
    if (!slot) return;
    this.scope.destroy();
    this.inputs.clear();
    slot.replaceChildren();

    const fragment = document.createDocumentFragment();
    for (const key of page.keys) {
      const spec = EMAX_PARAM_LOOKUP.get(key);
      if (spec) fragment.appendChild(this.createRow(spec));
    }
    slot.appendChild(fragment);
    this.sync();
    this.options.onPageChange?.(this.pageLabel(page), page);
  }

  createRow(spec) {
    const row = document.createElement('div');
    row.className = 'emax-param-row';
    row.dataset.paramRow = spec.id;

    const labelText = this.locale === 'es' ? spec.nameEs : spec.name;
    const input = document.createElement('input');
    input.type = spec.unit === 'index' ? 'number' : 'range';
    input.id = `${this.uid}-${spec.id}`;
    input.min = String(spec.min);
    input.max = String(spec.max);
    input.step = String(spec.step);
    input.value = String(spec.default);
    input.dataset.param = spec.id;
    input.style.cssText = HIDDEN_INPUT_STYLE;
    input.setAttribute('aria-label', labelText);

    mountKitKnob(row, this.scope, this.bridge, { ...spec, key: spec.id }, {
      locale: this.locale,
      context: this.context,
      size: 'sm',
      onParamInput: (_k, raw) => { input.value = String(raw); },
    });

    input.addEventListener('input', () => {
      const raw = Number(input.value);
      if (!Number.isFinite(raw)) return;
      this.scope.setParamVisual(spec.id, raw);
      safeSetBridgeParam(this.bridge, spec.id, raw);
    });

    this.scope.register(spec.id, null, (raw) => {
      const clamped = Math.min(spec.max, Math.max(spec.min, raw));
      input.value = String(clamped);
    });
    this.inputs.set(spec.id, { input, spec });
    row.appendChild(input);
    return row;
  }

  sync() { this.scope.sync(this.bridge.getState?.() || {}, this.bridge); }
  setParamVisual(key, raw) { if (Number.isFinite(raw)) this.scope.setParamVisual(key, raw); }

  setLocale(locale) {
    this.locale = locale === 'es' ? 'es' : 'en';
    this.renderShell();
    this.renderPage();
  }

  refresh() { this.renderPage(); }

  destroy() {
    this.unsub?.();
    this.unsub = null;
    this.scope.destroy();
    this.inputs.clear();
    this.el.remove();
  }
}

export function createEmaxMenuView(container, bridge, options = {}) {
  return new EmaxMenuView(container, bridge, options);
}
