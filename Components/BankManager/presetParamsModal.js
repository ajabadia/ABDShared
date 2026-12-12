/**
 * @file presetParamsModal.js
 * @brief Visor y editor agnostico de parametros por contrato (parameterSchema) y Native Pro JSON.
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';

function collectParamRows(preset, bytes, parameterSchema, canEdit) {
  const rows = [];
  if (parameterSchema && bytes?.length) {
    const rawList = typeof parameterSchema.getTable === 'function'
      ? parameterSchema.getTable(bytes)
      : (typeof parameterSchema.decodeParameters === 'function' ? parameterSchema.decodeParameters(bytes) : []);
    for (let i = 0; i < (rawList || []).length; i += 1) {
      const r = rawList[i];
      if (!r || !r.name) continue;
      rows.push({
        source: 'schema',
        id: String(r.id || r.offset || i),
        name: String(r.name),
        section: String(r.section || 'SysEx'),
        value: r.value,
        displayValue: String(r.displayValue ?? r.value ?? ''),
        wireHint: r.wireHint ? String(r.wireHint) : '',
        options: Array.isArray(r.options) ? r.options : null,
        editable: Boolean(canEdit && r.editable),
      });
    }
  }
  const native = preset?.patchData?.params;
  if (native && typeof native === 'object') {
    for (const [k, v] of Object.entries(native)) {
      rows.push({
        source: 'native',
        id: k,
        name: k,
        section: 'Native Pro',
        value: v,
        displayValue: typeof v === 'number' ? Number(v.toFixed(4)) : String(v ?? ''),
        options: null,
        editable: Boolean(canEdit),
      });
    }
  }
  return rows;
}

export function openPresetParamsModal({
  preset, slotIdx = 0, bank, bytes = null, parameterSchema = null, canEdit = false, onSaveParams = null, L,
}) {
  const label = preset?.slotLabel || String(slotIdx + 1).padStart(3, '0');
  const titleName = preset?.name || `Patch ${slotIdx + 1}`;
  const dlg = createModalDialog({
    id: `abd-preset-params-${Date.now()}`, badge: 'PARAMS', size: 'lg', mode: 'modal', closedby: 'any',
    title: `${L.paramsTitle}: ${label} ${titleName}`, closeLabel: L.close, onClose: () => dlg.destroy(),
  });

  const rows = collectParamRows(preset, bytes, parameterSchema, canEdit);
  if (!rows.length) {
    dlg.body.innerHTML = `<div class="abd-ubm-empty">${escHtml(L.noParamsAvailable)}</div>`;
    dlg.open();
    return dlg;
  }

  let query = '';
  const pendingNative = {};
  const pendingSchema = {};

  const renderRows = () => {
    const q = query.trim().toLowerCase();
    const list = q ? rows.filter((r) => `${r.name} ${r.section}`.toLowerCase().includes(q)) : rows;
    const grouped = new Map();
    for (const r of list) {
      if (!grouped.has(r.section)) grouped.set(r.section, []);
      grouped.get(r.section).push(r);
    }
    const html = Array.from(grouped.entries()).map(([sec, items]) => {
      const cells = items.map((r) => {
        const cur = r.source === 'native' && r.id in pendingNative ? pendingNative[r.id] : (r.source === 'schema' && r.id in pendingSchema ? pendingSchema[r.id] : r.displayValue);
        const valHtml = r.editable
          ? `<input type="text" class="abd-ubm-input" data-psrc="${r.source}" data-pid="${escAttr(r.id)}" value="${escAttr(String(cur ?? ''))}" />`
          : `<span class="abd-ubm-tag">${escHtml(String(cur ?? ''))}</span>`;
        const wireHtml = r.wireHint ? ` <small class="abd-ubm-card-sub">(${escHtml(r.wireHint)})</small>` : '';
        const titleTxt = r.wireHint ? `${r.name} (${r.wireHint})` : r.name;
        return `<div class="abd-ubm-preset-row"><span class="abd-ds-name" title="${escAttr(titleTxt)}">${escHtml(r.name)}${wireHtml}</span>${valHtml}</div>`;
      }).join('');
      return `<div class="abd-ubm-field" style="margin-bottom:8px"><strong>${escHtml(sec)} (${items.length})</strong><div class="abd-ubm-stats-grid">${cells}</div></div>`;
    }).join('');
    const listEl = dlg.body.querySelector('[data-el="params-list"]');
    if (listEl) listEl.innerHTML = html || `<div class="abd-ubm-empty">${escHtml(L.empty)}</div>`;
  };

  const saveBtn = canEdit && onSaveParams
    ? `<button type="button" class="abd-ubm-btn is-primary" data-act="save-params">${escHtml(L.saveParams)}</button>`
    : '';
  dlg.body.innerHTML = `
    <div class="abd-ubm-field" style="gap:8px">
      <div class="abd-ubm-ficha">
        <strong class="abd-ds-name">${escHtml(bank?.name || '')} · ${escHtml(label)} (${rows.length})</strong>
        <input type="search" class="abd-ubm-search" data-el="param-search" placeholder="${escAttr(L.paramsSearch)}" />
        ${saveBtn}
      </div>
      <div data-el="params-list" style="overflow:auto;max-height:360px"></div>
      <div class="abd-ubm-status" data-el="params-status"></div>
    </div>`;

  dlg.body.addEventListener('input', (ev) => {
    if (ev.target.matches?.('[data-el="param-search"]')) { query = ev.target.value; renderRows(); return; }
    const inp = ev.target.closest?.('[data-pid]');
    if (!inp) return;
    const raw = inp.value;
    const num = Number(raw);
    const val = raw.trim() !== '' && !Number.isNaN(num) ? num : raw;
    if (inp.dataset.psrc === 'native') pendingNative[inp.dataset.pid] = val;
    else pendingSchema[inp.dataset.pid] = val;
  });

  dlg.body.addEventListener('click', async (ev) => {
    if (!ev.target.closest?.('[data-act="save-params"]')) return;
    await onSaveParams({ params: pendingNative, schemaUpdates: pendingSchema });
    const st = dlg.body.querySelector('[data-el="params-status"]');
    if (st) st.textContent = L.paramsSaved;
  });

  renderRows();
  dlg.open();
  return dlg;
}
