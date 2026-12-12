/**
 * @file presetCompareModal.js
 * @brief Comparador lado a lado de 2 presets (parámetros por contrato + Native Pro + diff Hex + Swap/Copy/CSV).
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';

const toHex = (b) => Number(b).toString(16).padStart(2, '0').toUpperCase();
const escCsv = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

function triggerCsvDownload(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function collectParamMap(item, schema) {
  const map = new Map();
  const bytes = item?.bytes instanceof Uint8Array ? item.bytes : (item?.bytes ? new Uint8Array(item.bytes) : null);
  if (schema && bytes?.length) {
    const rawList = typeof schema.getTable === 'function'
      ? schema.getTable(bytes)
      : (typeof schema.decodeParameters === 'function' ? schema.decodeParameters(bytes) : []);
    for (let i = 0; i < (rawList || []).length; i += 1) {
      const r = rawList[i];
      if (!r?.name) continue;
      const id = String(r.id || r.offset || r.name || i);
      map.set(id, { id, name: String(r.name), section: String(r.section || 'SysEx'), display: String(r.displayValue ?? r.value ?? '') });
    }
  }
  const native = item?.preset?.patchData?.params;
  if (native && typeof native === 'object') {
    for (const [k, v] of Object.entries(native)) {
      const disp = typeof v === 'number' ? String(Number(v.toFixed(4))) : String(v ?? '');
      map.set(`native:${k}`, { id: `native:${k}`, name: k, section: 'Native Pro', display: disp });
    }
  }
  return map;
}

export function buildPresetComparison({ itemA, itemB, parameterSchemaA = null, parameterSchemaB = null }) {
  const mapA = collectParamMap(itemA, parameterSchemaA);
  const mapB = collectParamMap(itemB, parameterSchemaB);
  const keys = Array.from(new Set([...mapA.keys(), ...mapB.keys()]));
  const paramRows = keys.map((id) => {
    const a = mapA.get(id), b = mapB.get(id);
    const valA = a ? a.display : '—', valB = b ? b.display : '—';
    return { id, name: a?.name || b?.name || id, section: a?.section || b?.section || 'General', valA, valB, changed: valA !== valB };
  });

  const uA = itemA?.bytes instanceof Uint8Array ? itemA.bytes : (itemA?.bytes ? new Uint8Array(itemA.bytes) : null);
  const uB = itemB?.bytes instanceof Uint8Array ? itemB.bytes : (itemB?.bytes ? new Uint8Array(itemB.bytes) : null);
  const maxLen = Math.max(uA?.length || 0, uB?.length || 0);
  const byteRows = [];
  for (let i = 0; i < maxLen; i += 1) {
    const hexA = uA && i < uA.length ? toHex(uA[i]) : '--';
    const hexB = uB && i < uB.length ? toHex(uB[i]) : '--';
    byteRows.push({ offset: i, hexA, hexB, changed: hexA !== hexB });
  }
  return {
    paramRows,
    byteRows,
    changedParamCount: paramRows.filter((r) => r.changed).length,
    changedByteCount: byteRows.filter((r) => r.changed).length,
  };
}

function itemLabel(item) {
  const slot = item?.preset?.slotLabel || String((item?.slotIdx ?? 0) + 1).padStart(3, '0');
  const name = item?.preset?.name || `Patch ${(item?.slotIdx ?? 0) + 1}`;
  return item?.bank?.name ? `${item.bank.name} · ${slot} ${name}` : `${slot} ${name}`;
}

export function comparisonToCsv(paramRows = [], itemA, itemB) {
  const lines = [['Section', 'Parameter', itemLabel(itemA), itemLabel(itemB), 'Changed'].map(escCsv).join(',')];
  for (const r of paramRows) {
    lines.push([r.section, r.name, r.valA, r.valB, r.changed ? 'YES' : 'NO'].map(escCsv).join(','));
  }
  return lines.join('\n');
}

export function openPresetCompareModal({
  itemA, itemB, parameterSchemaA = null, parameterSchemaB = null, canCopyBToA = false, onCopyBToA = null, locale = 'en',
}) {
  const isEs = locale === 'es';
  let a = itemA, b = itemB, schemaA = parameterSchemaA, schemaB = parameterSchemaB;
  let diff = buildPresetComparison({ itemA: a, itemB: b, parameterSchemaA: schemaA, parameterSchemaB: schemaB });
  let onlyDiffs = diff.changedParamCount > 0 || diff.changedByteCount > 0;
  let tab = diff.paramRows.length ? 'params' : 'hex';
  let statusMsg = '';

  const dlg = createModalDialog({
    id: `abd-preset-compare-${Date.now()}`, badge: 'DIFF', size: 'lg', mode: 'modal', closedby: 'any',
    title: isEs ? 'Comparar Presets (A vs B)' : 'Compare Presets (A vs B)',
    closeLabel: isEs ? 'Cerrar' : 'Close',
    onClose: () => dlg.destroy(),
  });

  const render = () => {
    diff = buildPresetComparison({ itemA: a, itemB: b, parameterSchemaA: schemaA, parameterSchemaB: schemaB });
    const allowCopy = Boolean(canCopyBToA && typeof onCopyBToA === 'function' && a?.bank && !a.bank.isBuiltIn);
    const tabsHtml = [
      diff.paramRows.length ? `<button type="button" class="abd-ubm-chip${tab === 'params' ? ' is-active' : ''}" data-ctab="params">${escHtml(isEs ? 'Parámetros' : 'Parameters')} (${diff.changedParamCount}/${diff.paramRows.length})</button>` : '',
      diff.byteRows.length ? `<button type="button" class="abd-ubm-chip${tab === 'hex' ? ' is-active' : ''}" data-ctab="hex">Bytes Hex (${diff.changedByteCount}/${diff.byteRows.length})</button>` : '',
    ].join('');

    const visibleParams = onlyDiffs ? diff.paramRows.filter((r) => r.changed) : diff.paramRows;
    const visibleBytes = onlyDiffs ? diff.byteRows.filter((r) => r.changed) : diff.byteRows.slice(0, 512);
    let bodyListHtml = '';
    if (tab === 'params' && diff.paramRows.length) {
      bodyListHtml = visibleParams.length
        ? visibleParams.map((r) => `<div class="abd-ubm-diff-row${r.changed ? ' is-changed' : ''}" data-param-id="${escAttr(r.id)}"><span class="abd-ds-name" title="${escAttr(`${r.section} · ${r.name}`)}">${escHtml(r.name)}</span><span class="abd-ubm-tag">${escHtml(r.valA)}</span><span class="abd-ubm-tag">${escHtml(r.valB)}</span></div>`).join('')
        : `<div class="abd-ubm-empty">${escHtml(isEs ? 'Sin diferencias en parámetros.' : 'No parameter differences.')}</div>`;
    } else if (diff.byteRows.length) {
      bodyListHtml = visibleBytes.length
        ? visibleBytes.map((r) => `<div class="abd-ubm-diff-row${r.changed ? ' is-changed' : ''}"><code>0x${r.offset.toString(16).toUpperCase().padStart(4, '0')} (${r.offset})</code><code class="abd-ubm-tag">${r.hexA}</code><code class="abd-ubm-tag">${r.hexB}</code></div>`).join('')
        : `<div class="abd-ubm-empty">${escHtml(isEs ? 'Bytes idénticos.' : 'Bytes are identical.')}</div>`;
    } else {
      bodyListHtml = `<div class="abd-ubm-empty">${escHtml(isEs ? 'No hay parámetros ni bytes comparables.' : 'No comparable parameters or bytes.')}</div>`;
    }

    dlg.body.innerHTML = `
      <div class="abd-ubm-field" style="gap:8px">
        <div class="abd-ubm-diff-row"><strong>${escHtml(isEs ? 'Campo' : 'Field')}</strong><strong title="${escAttr(itemLabel(a))}">A: ${escHtml(itemLabel(a))}</strong><strong title="${escAttr(itemLabel(b))}">B: ${escHtml(itemLabel(b))}</strong></div>
        <div class="abd-ubm-ficha" style="justify-content:space-between">
          <div class="abd-ubm-chips">${tabsHtml}</div>
          <label class="abd-ubm-chip"><input type="checkbox" data-el="only-diffs"${onlyDiffs ? ' checked' : ''} /> ${escHtml(isEs ? 'Solo diferencias' : 'Only differences')}</label>
          <div class="abd-ubm-pane-acts">
            <button type="button" class="abd-ubm-btn" data-act="swap-compare">${escHtml(isEs ? 'Intercambiar A ↔ B' : 'Swap A ↔ B')}</button>
            ${allowCopy ? `<button type="button" class="abd-ubm-btn is-primary" data-act="copy-b-to-a">${escHtml(isEs ? 'Copiar B → A' : 'Copy B → A')}</button>` : ''}
            ${diff.paramRows.length ? `<button type="button" class="abd-ubm-btn" data-act="export-compare-csv">CSV</button>` : ''}
          </div>
        </div>
        <div style="overflow:auto;max-height:360px">${bodyListHtml}</div>
        <div class="abd-ubm-status" data-el="compare-status">${escHtml(statusMsg)}</div>
      </div>`;
  };

  dlg.body.addEventListener('change', (ev) => {
    if (ev.target.matches?.('[data-el="only-diffs"]')) { onlyDiffs = Boolean(ev.target.checked); render(); }
  });

  dlg.body.addEventListener('click', async (ev) => {
    const nextTab = ev.target.closest?.('[data-ctab]')?.dataset.ctab;
    if (nextTab) { tab = nextTab; render(); return; }
    const act = ev.target.closest?.('[data-act]')?.dataset.act;
    if (act === 'swap-compare') {
      [a, b] = [b, a]; [schemaA, schemaB] = [schemaB, schemaA];
      statusMsg = ''; render();
    } else if (act === 'copy-b-to-a' && onCopyBToA) {
      await onCopyBToA({ target: a, source: b });
      a = { ...a, preset: { ...a.preset, name: b.preset?.name || a.preset?.name }, bytes: b.bytes ? new Uint8Array(b.bytes) : a.bytes };
      statusMsg = isEs ? 'Parámetros de B copiados en A.' : 'Copied B into A.';
      render();
    } else if (act === 'export-compare-csv') {
      const safe = (s) => String(s || 'patch').replace(/[^a-z0-9_-]+/gi, '_');
      triggerCsvDownload(`compare_${safe(a?.preset?.name)}_vs_${safe(b?.preset?.name)}.csv`, comparisonToCsv(diff.paramRows, a, b));
    }
  });

  render(); dlg.open();
  return dlg;
}
