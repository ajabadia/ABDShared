/**
 * ABDShared — Components/SynthEngines/AbyssMind/abyssMindFxView.js
 * Per-instance 4-slot internal FX + 10-topology routing view for AbyssMindEnginePanel.
 * Strictly < 160 lines. 100% UnitKit + tokenized CSS. 0 #hex/rgb literals.
 */

import { UnitBindingScope, createKitCard, mountKitKnob } from '../../UnitKit/index.js';
import { FX_ALGORITHMS, FX_CATEGORIES, findAlgorithmByFxId } from '../../MultiBusFxRack/multiBusFxRegistry.js';

const ROUTINGS = [
  '0: 1 -> 2 -> 3 -> 4 (Series)',
  '1: (1 || 2) -> 3 -> 4',
  '2: (1 || 2) || (3 || 4)',
  '3: 1 || 2 || 3 || 4 (Parallel)',
  '4: (1 -> 2) || (3 -> 4)',
  '5: 1 -> (2 || 3) -> 4',
  '6: (1 || 2) -> (3 || 4)',
  '7: (1 -> 2 -> 3) || 4',
  '8: (1 || 2) -> 3 -> 4 (Alt)',
  '9: 1 -> 2 -> 3 -> 4 + Feedback',
];
const MODES = [['Insert', 0], ['Send', 1], ['Bypass', 2]];

function buildAlgoOptionsHtml() {
  const seen = new Set();
  const groups = FX_CATEGORIES.map((cat) => {
    const items = (FX_ALGORITHMS[cat.id] || []).filter((a) => !seen.has(a.fxId) && seen.add(a.fxId));
    if (!items.length) return '';
    return `<optgroup label="${cat.label}">${items.map((a) => `<option value="${a.fxId}">${a.name}</option>`).join('')}</optgroup>`;
  }).join('');
  return `<option value="0">-- Bypass / Off --</option>${groups}`;
}

export class AbyssMindFxView {
  constructor(container, bridge, options = {}) {
    this.container = container;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.scope = new UnitBindingScope();
    this.slotRefs = [];
    this.routingSel = null;
    this.modeSel = null;
    this.el = document.createElement('div');
    this.el.className = 'abyssmind-fx-surface';
    this._build(options.context);
    if (this.container) this.container.appendChild(this.el);
  }

  _build(context) {
    const isEs = this.locale === 'es';
    const topCard = createKitCard(this.el, {
      title: isEs ? 'MOTOR FX INTERNO (4 SLOTS · POR INSTANCIA)' : 'INTERNAL FX ENGINE (4 SLOTS · PER PART)',
    });
    topCard.cardEl.style.flex = '0 0 auto';
    const topRow = document.createElement('div');
    topRow.className = 'abyssmind-fx-topbar';

    const makeSel = (lblTxt, actKey, optsHtml) => {
      const wrap = document.createElement('label');
      wrap.className = 'abyssmind-fx-sel-wrap';
      const lbl = document.createElement('span');
      lbl.className = 'abd-kit-label';
      lbl.textContent = lblTxt;
      const sel = document.createElement('select');
      sel.className = 'abd-engine-select';
      sel.dataset.fxGlobal = actKey;
      sel.innerHTML = optsHtml;
      sel.addEventListener('change', () => this.bridge?.setParam?.(actKey, Number(sel.value) || 0));
      wrap.append(lbl, sel);
      return { wrap, sel };
    };

    const rt = makeSel(isEs ? 'RUTEO' : 'ROUTING', 'fx.routing', ROUTINGS.map((r, i) => `<option value="${i}">${r}</option>`).join(''));
    const md = makeSel(isEs ? 'MODO' : 'MODE', 'fx.mode', MODES.map(([l, v]) => `<option value="${v}">${l}</option>`).join(''));
    this.routingSel = rt.sel;
    this.modeSel = md.sel;
    topRow.append(rt.wrap, md.wrap);
    topCard.bodyEl.appendChild(topRow);

    const grid = document.createElement('div');
    grid.className = 'abyssmind-fx-grid';
    const algoHtml = buildAlgoOptionsHtml();

    for (let i = 0; i < 4; i++) {
      const card = createKitCard(grid, { title: `FX ${i + 1}` });
      card.cardEl.dataset.fxSlot = String(i);
      const bar = document.createElement('div');
      bar.className = 'abyssmind-fx-slot-bar';
      const sel = document.createElement('select');
      sel.className = 'abd-engine-select abyssmind-fx-type-sel';
      sel.dataset.fxType = String(i);
      sel.innerHTML = algoHtml;
      sel.addEventListener('change', () => {
        const fxId = Number(sel.value) || 0;
        this.bridge?.setParam?.(`fx.${i}.type`, fxId);
        this.bridge?.setParam?.(`fx.${i}.bypass`, fxId === 0 ? 1 : 0);
        this._refreshSlotMeta(i, fxId, fxId === 0);
      });
      const bypassBtn = document.createElement('button');
      bypassBtn.type = 'button';
      bypassBtn.className = 'abd-engine-btn';
      bypassBtn.dataset.fxBypass = String(i);
      bypassBtn.textContent = 'BYP';
      bypassBtn.setAttribute('aria-pressed', 'true');
      bypassBtn.addEventListener('click', () => {
        const next = bypassBtn.getAttribute('aria-pressed') !== 'true';
        bypassBtn.setAttribute('aria-pressed', String(next));
        this.bridge?.setParam?.(`fx.${i}.bypass`, next ? 1 : 0);
      });
      bar.append(sel, bypassBtn);

      const knobsRow = document.createElement('div');
      knobsRow.className = 'abd-kit-controls abyssmind-fx-knobs';
      const kP1 = mountKitKnob(knobsRow, this.scope, this.bridge, { id: `fx.${i}.p1`, label: 'P1', min: 0, max: 1, defaultValue: 0.5, unit: '%' }, { size: 'sm', locale: this.locale, context });
      const kP2 = mountKitKnob(knobsRow, this.scope, this.bridge, { id: `fx.${i}.p2`, label: 'P2', min: 0, max: 1, defaultValue: 0.5, unit: '%' }, { size: 'sm', locale: this.locale, context });
      mountKitKnob(knobsRow, this.scope, this.bridge, { id: `fx.${i}.mix`, label: 'MIX', min: 0, max: 1, defaultValue: 0.5, unit: '%' }, { size: 'sm', locale: this.locale, context });
      card.bodyEl.append(bar, knobsRow);
      this.slotRefs.push({ card: card.cardEl, sel, bypassBtn, lblP1: kP1.cell.querySelector('.abd-kit-label'), lblP2: kP2.cell.querySelector('.abd-kit-label') });
    }
    this.el.appendChild(grid);
  }

  _refreshSlotMeta(i, fxId, bypassed) {
    const ref = this.slotRefs[i];
    if (!ref) return;
    ref.card.classList.toggle('is-bypassed', bypassed || fxId <= 0);
    ref.bypassBtn.setAttribute('aria-pressed', String(bypassed || fxId <= 0));
    const algo = fxId > 0 ? findAlgorithmByFxId(fxId) : null;
    if (ref.lblP1) ref.lblP1.textContent = algo?.p1?.label || 'P1';
    if (ref.lblP2) ref.lblP2.textContent = algo?.p2?.label || 'P2';
  }

  sync(state = {}) {
    if (this.routingSel && state['fx.routing'] !== undefined) this.routingSel.value = String(Math.round(Number(state['fx.routing']) || 0));
    if (this.modeSel && state['fx.mode'] !== undefined) this.modeSel.value = String(Math.round(Number(state['fx.mode']) || 0));
    for (let i = 0; i < 4; i++) {
      const ref = this.slotRefs[i];
      if (!ref) continue;
      const fxId = Math.round(Number(state[`fx.${i}.type`] ?? 0));
      const byp = Boolean(Number(state[`fx.${i}.bypass`] ?? (fxId <= 0 ? 1 : 0)));
      ref.sel.value = ref.sel.querySelector(`option[value="${fxId}"]`) ? String(fxId) : '0';
      this._refreshSlotMeta(i, fxId, byp);
    }
    this.scope.sync(state, this.bridge);
  }

  setParamVisual(key, value) {
    this.scope.setParamVisual(key, value);
    if (key === 'fx.routing' && this.routingSel) this.routingSel.value = String(Math.round(Number(value) || 0));
    if (key === 'fx.mode' && this.modeSel) this.modeSel.value = String(Math.round(Number(value) || 0));
  }

  destroy() { this.scope.destroy(); this.el?.remove(); }
}
