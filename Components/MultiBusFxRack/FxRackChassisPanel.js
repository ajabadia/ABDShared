/**
 * ABDShared -- MultiBusFxRack/FxRackChassisPanel.js
 * Polymorphic 19" FX Rack Chassis panel (vertical/horizontal, 1..8 bays).
 * Strict line limit: < 200 lines. Tokenized CSS only.
 */

import './fxRackChassisPanel.css';
import { openFxPicker } from './FxPickerModal.js';
import { findAlgorithmById } from './multiBusFxRegistry.js';
import { buildSlotHtml, emptySlot, esc, normalizeSlots, slotsEqualExceptMix, syncMixValues } from './fxRackChassisPanelViews.js';

export class FxRackChassisPanel {
  constructor(elOrOptions, maybeOptions = {}) {
    const isEl = elOrOptions && typeof elOrOptions.appendChild === 'function';
    this.el = isEl ? elOrOptions : (elOrOptions?.container || maybeOptions.container || null);
    this.options = isEl ? maybeOptions : (elOrOptions || {});
    const o = this.options;
    this.bridge = o.bridge || null;
    this.orientation = o.orientation === 'horizontal' ? 'horizontal' : 'vertical';
    this.slotCount = Math.max(1, Math.min(8, Number(o.slotCount) || (this.orientation === 'horizontal' ? 4 : 8)));
    this.collapsible = o.collapsible !== false;
    this.lockedSlots = Boolean(o.lockedSlots);
    this.showTopology = o.showTopology !== false;
    this.collapsedLabel = o.collapsedLabel || 'EFFECTS RACK';
    this.locale = o.locale === 'en' ? 'en' : 'es';
    this.inputMode = o.inputMode === 'single' ? 'single' : 'multibus';
    this.collapsed = this.collapsible ? Boolean(o.initialCollapsed ?? (this.orientation === 'horizontal')) : false;
    this.slots = normalizeSlots(o.slots || o.getSlots?.() || [], this.slotCount, o.fxState);
    this._build();
    this.syncFromHost();
  }

  _t() {
    return this.locale === 'en'
      ? { topology: 'TOPOLOGY', faceplate: '► FACEPLATE', add: (n) => `+ BAY ${n}: ADD EFFECT`, send: 'SEND', master: 'MASTER', bypass: 'BYPASS', on: 'ON', mix: 'MIX', expand: 'Expand rack', collapse: 'Collapse rack' }
      : { topology: 'TOPOLOGÍA', faceplate: '► FACEPLATE', add: (n) => `+ BAHÍA ${n}: AÑADIR EFECTO`, send: 'ENVÍO', master: 'MASTER', bypass: 'BYPASS', on: 'ON', mix: 'MEZCLA', expand: 'Desplegar rack', collapse: 'Colapsar rack' };
  }

  _build() {
    if (!this.el) return;
    this.el.innerHTML = '';
    this.root = document.createElement('section');
    this.root.className = `abd-fx-rack-chassis is-${this.orientation}`;
    this.root.setAttribute('aria-label', this.collapsedLabel);
    const t = this._t();
    this.root.innerHTML = `
      <div class="abd-fx-rack-head">
        <button type="button" class="abd-fx-rack-toggle" data-act="collapse" aria-expanded="${!this.collapsed}" title="${this.collapsed ? t.expand : t.collapse}">
          <span class="abd-fx-rack-chevron" aria-hidden="true">${this.collapsed ? '▸' : '▾'}</span>
          <span class="abd-fx-rack-title">${esc(this.collapsedLabel)}</span>
          <span class="abd-fx-rack-count">${this.slotCount} × FX</span>
        </button>
        <button type="button" class="abd-fx-rack-topo" data-act="topology">${t.topology}</button>
        <span class="abd-fx-rack-screw" aria-hidden="true"></span>
      </div>
      <div class="abd-fx-rack-body"></div>`;
    this.el.appendChild(this.root);
    this.bodyEl = this.root.querySelector('.abd-fx-rack-body');
    this.root.addEventListener('click', (ev) => this._onClick(ev));
    this.bodyEl.addEventListener('change', (ev) => {
      const sel = ev.target.closest('.abd-fx-bay-target');
      if (sel) this._onTargetChange(Number(sel.dataset.bay), Number(sel.value));
    });
    this.bodyEl.addEventListener('input', (ev) => {
      const rng = ev.target.closest('.abd-fx-bay-mix-range');
      if (rng) this._onMixInput(Number(rng.dataset.bay), Number(rng.value) / 100, rng);
    });
    this._render();
  }

  _render() {
    if (!this.root) return;
    const t = this._t();
    this.root.classList.toggle('is-collapsed', this.collapsed);
    const toggle = this.root.querySelector('.abd-fx-rack-toggle');
    if (toggle) { toggle.setAttribute('aria-expanded', String(!this.collapsed)); toggle.title = this.collapsed ? t.expand : t.collapse; }
    const chev = this.root.querySelector('.abd-fx-rack-chevron');
    if (chev) chev.textContent = this.collapsed ? '▸' : '▾';
    const topo = this.root.querySelector('.abd-fx-rack-topo');
    if (topo) { topo.textContent = t.topology; topo.hidden = !this.showTopology; }
    if (this.bodyEl) {
      this.bodyEl.hidden = this.collapsed;
      this.bodyEl.innerHTML = this.collapsed ? '' : this.slots.map((slot, i) => buildSlotHtml(slot, i, this.slotCount, this.orientation, t, this.locale, this.inputMode, this.lockedSlots)).join('');
    }
  }

  _onClick(ev) {
    const btn = ev.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    const bay = Number(btn.dataset.bay);
    if (act === 'collapse') this.toggle();
    else if (act === 'topology') this.options.onOpenTopology?.();
    else if (act === 'add') this.openPicker(bay, btn);
    else if (act === 'faceplate') this.openFaceplate(bay);
    else if (act === 'bypass') this._toggleBypass(bay);
    else if (act === 'remove') this._remove(bay);
  }

  openPicker(bayIdx, anchorEl = null) {
    return openFxPicker({
      slotIdx: bayIdx, anchorEl, titlePrefix: this.locale === 'en' ? 'BAY' : 'BAHÍA',
      onSelect: (chosen) => this._pick(bayIdx, chosen),
    });
  }

  _pick(bayIdx, chosen) {
    if (!chosen || chosen.id === 'bypass') return this._remove(bayIdx);
    const engine = Number(chosen.rackEngine ?? chosen.eng ?? chosen.fxId ?? 1) || 1;
    const algoId = String(chosen.id);
    const name = String(chosen.name || findAlgorithmById(algoId)?.name || algoId);
    this.slots[bayIdx] = { ...emptySlot(bayIdx), ...(this.slots[bayIdx] || {}), engine, algoId, name, bypass: false };
    this.options.onPickEffect?.(bayIdx, chosen);
    if (!this.options.onPickEffect) this.bridge?.updateFxRackSlot?.(bayIdx, { engine, algoId, name, bypass: false });
    this._render();
  }

  openFaceplate(bayIdx) {
    if (this.options.onOpenFaceplate) this.options.onOpenFaceplate(bayIdx);
    else this.bridge?.openFaceplate?.(bayIdx);
  }

  _toggleBypass(bayIdx) {
    const slot = this.slots[bayIdx];
    if (!slot || !slot.algoId) return;
    slot.bypass = !slot.bypass;
    this.options.onToggleBypass?.(bayIdx, slot.bypass);
    if (!this.options.onToggleBypass) this.bridge?.updateFxRackSlot?.(bayIdx, { bypass: slot.bypass });
    this._render();
  }

  _remove(bayIdx) {
    this.slots[bayIdx] = emptySlot(bayIdx);
    this.options.onRemoveEffect?.(bayIdx);
    if (!this.options.onRemoveEffect) this.bridge?.updateFxRackSlot?.(bayIdx, { engine: 0, algoId: '', name: '', bypass: false });
    this._render();
  }

  _onTargetChange(bayIdx, target) {
    const slot = this.slots[bayIdx];
    const next = Number.isFinite(target) ? target : -1;
    if (slot) slot.chainTarget = next;
    this.options.onChangeSendTarget?.(bayIdx, next);
    if (!this.options.onChangeSendTarget) this.bridge?.updateFxRackSlot?.(bayIdx, { chainTarget: next });
  }

  _onMixInput(bayIdx, mix, rng) {
    const slot = this.slots[bayIdx];
    const next = Math.max(0, Math.min(1, Number.isFinite(mix) ? mix : 1));
    if (slot) slot.mix = next;
    const val = rng.closest('.abd-fx-bay-mix')?.querySelector('.abd-fx-bay-mix-val');
    if (val) val.textContent = `${Math.round(next * 100)}%`;
    this.options.onChangeSlotMix?.(bayIdx, next);
    if (!this.options.onChangeSlotMix) this.bridge?.updateFxRackSlot?.(bayIdx, { mix: next });
  }

  syncFromHost() {
    const host = this.options.getSlots?.()
      ?? (this.bridge?.getRackSlots ? this.bridge.getRackSlots() : null)
      ?? this.bridge?.fxRackState?.slots
      ?? this.options.slots;
    if (host) this.setSlots(host);
    return this;
  }

  setSlots(slots) {
    const next = normalizeSlots(slots, this.slotCount, this.options.fxState || this.bridge?.fxRackState);
    const mixOnly = slotsEqualExceptMix(this.slots, next); this.slots = next;
    if (mixOnly) syncMixValues(this.bodyEl, this.slots); else this._render();
    return this;
  }

  getSlots() { return this.slots.map((s) => ({ ...s })); }
  isCollapsed() { return this.collapsed; }

  setCollapsed(value, notify = true) {
    const next = this.collapsible ? Boolean(value) : false;
    if (next === this.collapsed) return this.collapsed;
    this.collapsed = next;
    this._render();
    if (notify) this.options.onCollapseChange?.(this.collapsed);
    return this.collapsed;
  }

  toggle() { return this.setCollapsed(!this.collapsed); }

  setLocale(locale) {
    this.locale = locale === 'en' ? 'en' : 'es';
    this._render();
    return this;
  }

  destroy() {
    if (this.el) this.el.innerHTML = '';
    this.root = null;
    this.bodyEl = null;
  }
}

export default FxRackChassisPanel;
