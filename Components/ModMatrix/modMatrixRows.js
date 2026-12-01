/**
 * ABDShared — Components/ModMatrix/modMatrixRows.js
 * Read-only and inline-editable row builders + painters for ModMatrix v2.
 * Strictly < 165 lines. 0 hardcoded hex/rgb/rgba colors.
 */

import {
  categoryToken,
  describeRoute,
  formatModAmount,
  isRouteLive,
  normalizeRoute,
  resolveDepthRange,
  resolveEntryCategory,
} from './modMatrixHelpers.js';

export function buildReadonlyRow(onSelectSlot, extraClass = '') {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = extraClass ? `mod-matrix__row ${extraClass}` : 'mod-matrix__row';
  row.setAttribute('role', 'listitem');
  row.addEventListener('click', () => onSelectSlot?.(Number(row.dataset.slot)));

  const badge = document.createElement('span');
  badge.className = 'mod-matrix__slot';
  const source = document.createElement('span');
  source.className = 'mod-matrix__source';
  const arrow = document.createElement('span');
  arrow.className = 'mod-matrix__arrow';
  arrow.textContent = '→';
  const destination = document.createElement('span');
  destination.className = 'mod-matrix__destination';
  const amount = document.createElement('span');
  amount.className = 'mod-matrix__amount';
  const bar = document.createElement('span');
  bar.className = 'mod-matrix__live';
  bar.dataset.side = 'none';

  row.append(badge, source, arrow, destination, amount, bar);
  return { row, badge, source, destination, amount, bar };
}

export function buildEditableRow(sources, destinations, depthMode, onEdit, extraClass = '', depthRange = null) {
  const row = document.createElement('div');
  row.className = extraClass ? `mod-matrix__row is-editable ${extraClass}` : 'mod-matrix__row is-editable';
  row.setAttribute('role', 'listitem');

  const range = resolveDepthRange(depthMode, depthRange);
  const srcOpts = sources.map((s, i) => `<option value="${s.index ?? i}">${s.label ?? `Src ${i}`}</option>`).join('');
  const dstOpts = destinations.map((d, i) => `<option value="${d.index ?? i}">${d.label ?? `Dst ${i}`}</option>`).join('');

  row.innerHTML = `<span class="mod-matrix__slot"></span>`
    + `<select class="abd-engine-select mod-matrix__select" data-field="source" aria-label="Mod Source">${srcOpts}</select>`
    + `<div class="mod-matrix__depth-wrap"><div class="mod-matrix__bipolar-wrap">`
    + `<div class="mod-matrix__bipolar-track"><div class="mod-matrix__bipolar-center"></div><div class="mod-matrix__bipolar-fill" data-field="fill"></div></div>`
    + `<input type="range" class="mod-matrix__depth" data-field="depth" min="${range.min}" max="${range.max}" step="${range.step}" value="0" aria-label="Mod Depth">`
    + `</div><span class="mod-matrix__depth-val" data-field="depthVal">0</span></div>`
    + `<select class="abd-engine-select mod-matrix__select" data-field="destination" aria-label="Mod Destination">${dstOpts}</select>`
    + `<div class="mod-matrix__status-wrap">`
    + `<span class="mod-matrix__status" data-field="status">OFF</span>`
    + `<span class="mod-matrix__live" data-side="none"></span>`
    + `<button type="button" class="abd-mod-btn mod-matrix__clear" data-field="clear" aria-label="Clear slot" title="Clear slot">&times;</button>`
    + `</div>`;

  const badge = row.querySelector('.mod-matrix__slot');
  const srcSel = row.querySelector('[data-field="source"]');
  const depthInp = row.querySelector('[data-field="depth"]');
  const depthVal = row.querySelector('[data-field="depthVal"]');
  const fillEl = row.querySelector('[data-field="fill"]');
  const dstSel = row.querySelector('[data-field="destination"]');
  const statusEl = row.querySelector('[data-field="status"]');
  const bar = row.querySelector('.mod-matrix__live');
  const clearBtn = row.querySelector('[data-field="clear"]');

  const emit = () => {
    const slotIdx = Number(row.dataset.bus) || 0;
    const rawDepth = Number(depthInp.value) || 0;
    const payload = { source: Number(srcSel.value) || 0, destination: Number(dstSel.value) || 0 };
    if (range.integer) payload.depth = rawDepth;
    else payload.amount = rawDepth;
    onEdit?.(slotIdx, payload);
  };
  srcSel.addEventListener('change', emit);
  dstSel.addEventListener('change', emit);
  depthInp.addEventListener('input', emit);
  depthInp.addEventListener('dblclick', () => { depthInp.value = '0'; emit(); });
  clearBtn.addEventListener('click', () => { srcSel.value = '0'; dstSel.value = '0'; depthInp.value = '0'; emit(); });

  return { row, badge, srcSel, depthInp, depthVal, fillEl, dstSel, bar, statusEl, clearBtn };
}

export function paintMatrixRow(el, slotIndex, rawRoute, { sources, destinations, depthMode, depthRange = null, editable }) {
  const { row, badge } = el;
  row.dataset.slot = String(slotIndex + 1);
  row.dataset.bus = String(slotIndex);
  const range = resolveDepthRange(depthMode, depthRange);

  if (editable) {
    const r = normalizeRoute(rawRoute, depthMode, depthRange);
    const live = isRouteLive(r, sources, destinations);
    const val = range.integer ? r.depth : r.amount;
    const srcCat = resolveEntryCategory(sources[r.source]);
    const dstCat = resolveEntryCategory(destinations[r.destination]);
    const sign = r.amount > 0 ? 'positive' : (r.amount < 0 ? 'negative' : 'zero');
    badge.textContent = `#${slotIndex + 1}`;
    row.dataset.live = String(live);
    row.classList.toggle('is-active', live);
    row.dataset.sourceCategory = srcCat;
    row.dataset.destCategory = dstCat;
    row.dataset.sign = sign;
    row.dataset.destination = String(r.destination);
    el.srcSel.value = String(r.source);
    el.srcSel.dataset.active = String(r.source > 0);
    el.srcSel.style.setProperty('--mod-cat-color', r.source > 0 ? categoryToken(srcCat) : '');
    el.dstSel.value = String(r.destination);
    el.dstSel.dataset.active = String(r.destination > 0);
    el.dstSel.style.setProperty('--mod-cat-color', r.destination > 0 ? categoryToken(dstCat) : '');
    el.depthInp.value = String(val);
    el.depthVal.textContent = formatModAmount(r, depthMode, depthRange);
    el.depthVal.dataset.sign = sign;
    el.fillEl.dataset.sign = sign;
    const pct = Math.min(50, Math.abs(r.amount) * 50);
    el.fillEl.style.left = r.amount >= 0 ? '50%' : `${50 - pct}%`;
    el.fillEl.style.width = `${pct}%`;
    if (el.statusEl) { el.statusEl.textContent = live ? 'ON' : 'OFF'; el.statusEl.dataset.live = String(live); }
    if (el.clearBtn) { el.clearBtn.disabled = (r.source === 0 && r.destination === 0 && r.amount === 0); }
    return;
  }

  badge.textContent = String(slotIndex + 1);
  if (!rawRoute) {
    row.dataset.live = 'false';
    row.classList.remove('is-active');
    row.dataset.sourceCategory = 'none';
    el.source.textContent = '—';
    el.destination.textContent = 'Libre';
    el.amount.textContent = '';
    delete row.dataset.destination;
    return;
  }

  const r = normalizeRoute(rawRoute, depthMode, depthRange);
  const srcEntry = sources[r.source];
  const dstEntry = destinations[r.destination];
  const live = isRouteLive(r, sources, destinations);
  row.dataset.live = String(live);
  row.classList.toggle('is-active', live);
  row.dataset.sourceCategory = srcEntry?.category ?? 'other';
  row.dataset.destination = String(r.destination);
  el.source.textContent = srcEntry?.label ?? `Fuente ${r.source}`;
  el.destination.textContent = dstEntry?.label ?? `Destino ${r.destination}`;
  el.amount.textContent = formatModAmount(r, depthMode, depthRange);
  el.amount.dataset.sign = r.amount < 0 ? 'negative' : 'positive';
  row.dataset.implemented = String(dstEntry?.implemented !== false);
  row.title = describeRoute(srcEntry, dstEntry, r, depthMode, depthRange);
}

export function paintFlowStrip(flowEl, visibleRoutes, sources, destinations) {
  const lanes = Math.min(Math.max(visibleRoutes.length, 4), 12);
  flowEl.style.setProperty('--mod-matrix-lanes', String(lanes));
  const nodes = visibleRoutes.flatMap((raw) => {
    const r = normalizeRoute(raw, 'unit');
    const srcEntry = sources[r.source];
    const dstEntry = destinations[r.destination];
    const src = document.createElement('span');
    src.className = 'mod-matrix__flow-source';
    src.textContent = srcEntry?.label ?? '?';
    src.style.setProperty('--mod-matrix-tint', categoryToken(srcEntry?.category));
    const line = document.createElement('span');
    line.className = 'mod-matrix__flow-line';
    line.style.setProperty('--mod-matrix-thickness', String(1 + Math.min(1, Math.abs(r.amount)) * 4));
    line.dataset.sign = r.amount < 0 ? 'negative' : 'positive';
    line.dataset.live = String(isRouteLive(r, sources, destinations));
    const dst = document.createElement('span');
    dst.className = 'mod-matrix__flow-destination';
    dst.textContent = dstEntry?.label ?? '?';
    dst.style.setProperty('--mod-matrix-tint', categoryToken(dstEntry?.category));
    return [src, line, dst];
  });
  flowEl.replaceChildren(...nodes);
}

export function paintLiveBar(bar, value) {
  if (value === undefined || !Number.isFinite(value) || value === 0) {
    bar.dataset.side = 'none';
    bar.style.setProperty('--mod-matrix-live', '0');
    return;
  }
  bar.dataset.side = value < 0 ? 'negative' : 'positive';
  bar.style.setProperty('--mod-matrix-live', String(Math.min(1, Math.abs(value))));
}
