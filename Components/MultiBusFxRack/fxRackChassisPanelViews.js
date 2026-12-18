/**
 * ABDShared -- MultiBusFxRack/fxRackChassisPanelViews.js
 * Slot normalization + markup helpers for FxRackChassisPanel (< 200 lines).
 */

import { findAlgorithmById } from './multiBusFxRegistry.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function emptySlot(i) {
  return {
    slot: i, engine: 0, algoId: '', name: '', bypass: false, duck: false, duckAmount: 0.6,
    p1: 0.5, p2: 0.5, mix: 1, chainTarget: -1, params: {}, presetIdx: 0,
  };
}

export function normalizeSlots(input, count, fallback = {}) {
  const src = Array.isArray(input) ? input : [];
  const fx = fallback || {};
  return Array.from({ length: count }, (_, i) => {
    const base = emptySlot(i);
    const raw = (src[i] && typeof src[i] === 'object') ? src[i] : {};
    const algoId = String(raw.algoId || fx.algoIds?.[i] || '');
    const engine = Number(raw.engine ?? raw.rackEngine ?? 0) || 0;
    const hasFx = Boolean(algoId && algoId !== 'bypass' && (engine !== 0 || raw.algoId || fx.algoIds?.[i]));
    if (!hasFx) return base;
    return {
      ...base, ...raw, slot: i, engine: engine || (raw.algoId ? 1 : 0),
      algoId, name: String(raw.name || findAlgorithmById(algoId)?.name || algoId),
      bypass: Boolean(raw.bypass ?? fx.busMutes?.[i] ?? false),
      chainTarget: Number(raw.chainTarget ?? raw.chain ?? -1),
      params: raw.params && typeof raw.params === 'object' ? { ...raw.params } : {},
    };
  });
}

const MIX_KEYS = ['slot', 'engine', 'algoId', 'name', 'bypass', 'duck', 'duckAmount', 'p1', 'p2', 'chainTarget', 'presetIdx'];
const mixPercent = (mix) => Math.round(Math.max(0, Math.min(1, Number(mix ?? 1))) * 100);

export function slotsEqualExceptMix(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((slot, i) => MIX_KEYS.every((k) => slot?.[k] === b[i]?.[k])
    && JSON.stringify(slot?.params || {}) === JSON.stringify(b[i]?.params || {}));
}

export function syncMixValues(bodyEl, slots) {
  bodyEl?.querySelectorAll('.abd-fx-bay-mix-range').forEach((rng) => {
    const pct = mixPercent(slots[Number(rng.dataset.bay)]?.mix);
    const val = rng.closest('.abd-fx-bay-mix')?.querySelector('.abd-fx-bay-mix-val');
    if (val) val.textContent = `${pct}%`;
    rng.value = String(pct);
  });
}

export function buildSlotHtml(slot, i, slotCount, orientation, t, locale, inputMode = 'multibus', lockedSlots = false) {
  const single = inputMode === 'single';
  if (!slot || !slot.engine || !slot.algoId) {
    return `<div class="abd-fx-bay is-empty" data-bay="${i}"><button type="button" class="abd-fx-bay-add" data-act="add" data-bay="${i}">${esc(t.add(i + 1))}</button></div>`;
  }
  const desc = findAlgorithmById(slot.algoId) || {};
  const name = slot.name || desc.name || slot.algoId;
  const img = desc.image ? `<img src="${esc(desc.image)}" alt="" loading="lazy" />` : `<span class="abd-fx-bay-badge">${esc(desc.badge || 'FX')}</span>`;
  const targets = [`<option value="-1"${slot.chainTarget < 0 ? ' selected' : ''}>${single ? 'MASTER' : t.master}</option>`]
    .concat(Array.from({ length: slotCount }, (_, k) => `<option value="${k}"${slot.chainTarget === k ? ' selected' : ''}>${single ? 'FX' : (locale === 'en' ? 'BAY' : 'BAHÍA')} ${k + 1}</option>`))
    .join('');
  const mixPct = mixPercent(slot.mix);
  const mixRow = single ? `<div class="abd-fx-bay-mix"><label><span>${esc(t.mix || 'MIX')}</span><input type="range" class="abd-fx-bay-mix-range" data-bay="${i}" min="0" max="100" step="1" value="${mixPct}" aria-label="${esc(t.mix || 'MIX')}" /><span class="abd-fx-bay-mix-val" data-bay="${i}">${mixPct}%</span></label></div>` : '';
  return `
      <div class="abd-fx-bay${slot.bypass ? ' is-bypassed' : ''}" data-bay="${i}">
        <div class="abd-fx-bay-head">
          <button type="button" class="abd-fx-bay-thumb" data-act="faceplate" data-bay="${i}" title="${esc(t.faceplate)}">${img}</button>
          <div class="abd-fx-bay-meta">
            <span class="abd-fx-bay-index">${single ? 'FX' : (orientation === 'horizontal' ? 'B' : 'BAHÍA')} ${i + 1}</span>
            <span class="abd-fx-bay-name">${esc(name)}</span>
          </div>
          <div class="abd-fx-bay-actions">
            <button type="button" class="abd-fx-btn" data-act="faceplate" data-bay="${i}">${t.faceplate}</button>
            <button type="button" class="abd-fx-btn abd-fx-btn-bypass${slot.bypass ? ' is-on' : ''}" data-act="bypass" data-bay="${i}">${slot.bypass ? t.bypass : t.on}</button>
            ${lockedSlots ? '' : `<button type="button" class="abd-fx-btn abd-fx-btn-remove" data-act="remove" data-bay="${i}" aria-label="Remove effect">✕</button>`}
          </div>
        </div>
        ${lockedSlots ? '' : `<div class="abd-fx-bay-routing"><label>${t.send}<select class="abd-fx-bay-target" data-bay="${i}">${targets}</select></label></div>`}
        ${mixRow}
      </div>`;
}
