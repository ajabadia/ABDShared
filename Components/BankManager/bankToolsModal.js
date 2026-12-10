/**
 * @file bankToolsModal.js
 * @brief Modal de herramientas compartidas (Estadisticas, Duplicados, Renombrado Masivo + CSV).
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { computeBankStats } from '../../Code/BankManager/Core/bankStats.js';
import { findBankDuplicates } from '../../Code/BankManager/Core/deduplication.js';
import { encodeSysexToSmf } from '../../Code/BankManager/Core/midiSmfExport.js';
import { executeTransferFromDom, renderDuplicatesTab, renderTransferTab } from './bankTransferPanel.js';
import {
  applyRenameTemplate,
  parseNamesCsv,
  patchesToCsv,
  validateRenameTemplate,
} from '../../Code/BankManager/Core/patchBulk.js';

function triggerBlobDownload(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderStatsTab(presets, contract, L) {
  const s = computeBankStats(presets, contract);
  const catRows = Object.entries(s.categories).map(([k, v]) => `<span class="abd-ubm-tag">${escHtml(k)}: ${v}</span>`).join('');
  return `
    <div class="abd-ubm-stats-grid">
      <div class="abd-ubm-un-row"><strong>${escHtml(L.statsTotal)}</strong><span>${s.total} / ${s.capacity} (${s.fillPct}%)</span></div>
      <div class="abd-ubm-un-row"><strong>${escHtml(L.statsFavorites)}</strong><span>${s.favorites} (${s.favPct}%)</span></div>
      <div class="abd-ubm-un-row"><strong>${escHtml(L.statsBytes)}</strong><span>${s.totalDataBytes} B (~${s.avgDataBytes} B/slot)</span></div>
      <div class="abd-ubm-un-row"><strong>${escHtml(L.statsNoName)} / ${escHtml(L.statsGeneric)}</strong><span>${s.noName} / ${s.genericNames.length}</span></div>
    </div>
    ${catRows ? `<div class="abd-ubm-field" style="margin-top:8px"><span>${escHtml(L.statsCategories)}</span><div class="abd-ubm-chips">${catRows}</div></div>` : ''}`;
}

function renderBulkTab(bank, presets, contract, template, canEdit, L) {
  const preview = presets.slice(0, 5).map((p, idx) => {
    const slotIdx = Number.isFinite(Number(p?.index)) ? Number(p.index) : idx;
    const next = applyRenameTemplate(template, { name: p?.name || '', index: slotIdx, contract, bankName: bank?.name || '' });
    return `<div><code>${escHtml(p?.slotLabel || String(slotIdx + 1).padStart(3, '0'))}</code> ${escHtml(p?.name || '')} -> <strong>${escHtml(next)}</strong></div>`;
  }).join('');

  const editBlock = canEdit
    ? `<div class="abd-ubm-field">
         <span>${escHtml(L.bulkTemplateLabel)}</span>
         <div class="abd-ubm-pane-acts" style="justify-content:flex-start">
           <input type="text" class="abd-ubm-input" style="flex:1" data-el="bulk-tpl" value="${escAttr(template)}" />
           <button type="button" class="abd-ubm-btn is-primary" data-act="apply-bulk">${escHtml(L.bulkApply)}</button>
         </div>
         <span class="abd-ubm-card-sub">${escHtml(L.bulkPreview)}</span>
         <div class="abd-ubm-un-row" data-el="bulk-preview">${preview}</div>
       </div>`
    : `<div class="abd-ubm-card-sub">${escHtml(L.readOnlyBulkHint)}</div>`;

  const importBtn = canEdit ? `<label class="abd-ubm-btn">${escHtml(L.importCsv)}<input type="file" accept=".csv,text/csv" data-el="csv-file" hidden /></label>` : '';
  return `
    <div class="abd-ubm-field" style="gap:10px">
      ${editBlock}
      <div class="abd-ubm-pane-acts" style="justify-content:flex-start">
        <button type="button" class="abd-ubm-btn" data-act="export-csv">${escHtml(L.exportCsv)}</button>
        <button type="button" class="abd-ubm-btn" data-act="export-mid">${escHtml(L.exportBankMid)}</button>
        ${importBtn}
      </div>
      <div class="abd-ubm-status" data-el="tools-status"></div>
    </div>`;
}

/**
 * Abre el dialogo modal de Estadisticas, Duplicados y Renombrado Masivo / CSV.
 */
export function openBankToolsModal({
  bank, presets = [], allBanks = [], contract = null, canEdit = false,
  getPresetBytes = null, onApplyBulkRename, onScanCrossBankDuplicates = null, onTransferPresets = null, L,
}) {
  let activeTab = 'stats';
  let template = '{name}';
  let dupGroups = null;
  let crossGroups = null;
  const editableTargets = (allBanks || []).filter((b) => b && !b.isBuiltIn && b.relPath !== bank?.relPath);
  const dlg = createModalDialog({
    id: `abd-bank-tools-${Date.now()}`,
    badge: (bank?.modelId || 'TOOLS').toUpperCase(),
    title: `${L.toolsTitle}: ${bank?.name || ''}`,
    size: 'lg',
    mode: 'modal',
    closedby: 'any',
    closeLabel: L.close,
    onClose: () => dlg.destroy(),
  });

  const render = () => {
    const tabMap = { stats: L.tabStats, duplicates: L.tabDuplicates, bulk: L.tabBulk, transfer: L.tabTransfer };
    const tabs = ['stats', 'duplicates', 'bulk', ...(onTransferPresets ? ['transfer'] : [])].map((id) =>
      `<button type="button" class="abd-ubm-chip${activeTab === id ? ' is-active' : ''}" data-tab="${id}">${escHtml(tabMap[id])}</button>`,
    ).join('');
    let bodyHtml = '';
    if (activeTab === 'stats') bodyHtml = renderStatsTab(presets, contract, L);
    else if (activeTab === 'duplicates') bodyHtml = renderDuplicatesTab({ dupGroups, crossGroups, hasCrossScan: typeof onScanCrossBankDuplicates === 'function', L });
    else if (activeTab === 'transfer') bodyHtml = renderTransferTab({ bank, presets, editableTargets, L });
    else bodyHtml = renderBulkTab(bank, presets, contract, template, canEdit, L);
    dlg.body.innerHTML = `<div class="abd-ubm-chips" style="margin-bottom:10px">${tabs}</div><div>${bodyHtml}</div>`;
  };

  const setToolsStatus = (txt) => {
    const el = dlg.body.querySelector('[data-el="tools-status"]');
    if (el) el.textContent = txt;
  };

  dlg.body.addEventListener('click', async (ev) => {
    const tab = ev.target.closest?.('[data-tab]')?.dataset.tab;
    if (tab) {
      activeTab = tab;
      render();
      if (tab === 'duplicates' && dupGroups === null) {
        dupGroups = await findBankDuplicates(presets, contract);
        if (activeTab === 'duplicates') render();
      }
      return;
    }
    const act = ev.target.closest?.('[data-act]')?.dataset.act;
    if (act === 'scan-cross-dups' && onScanCrossBankDuplicates) {
      crossGroups = 'scanning'; render();
      crossGroups = await onScanCrossBankDuplicates();
      if (activeTab === 'duplicates') render();
      return;
    }
    if (act === 'run-transfer') {
      await executeTransferFromDom(dlg.body, { bank, presets, editableTargets, onTransferPresets, L, setToolsStatus });
      return;
    }
    if (act === 'export-csv') {
      const rows = presets.map((p, idx) => ({
        bankId: bank?.relPath || bank?.name || 'bank',
        bankName: bank?.name || '',
        index: Number.isFinite(Number(p?.index)) ? Number(p.index) : idx,
        name: p?.name || '',
        contract,
      }));
      triggerBlobDownload(`${(bank?.name || 'bank').replace(/[^a-zA-Z0-9_-]+/g, '_')}_names.csv`, new Blob([patchesToCsv(rows)], { type: 'text/csv;charset=utf-8' }));
      return;
    }
    if (act === 'export-mid') {
      const msgs = presets.map((p, idx) => (getPresetBytes ? getPresetBytes(p, idx) : null) || p?.rawData || p?.sysex || p?.patchData?.rawData || p?.patchData?.sysex).filter((b) => b && b.length);
      if (!msgs.length) { setToolsStatus(L.noHexBytes); return; }
      triggerBlobDownload(`${(bank?.name || 'bank').replace(/[^a-zA-Z0-9_-]+/g, '_')}.mid`, new Blob([encodeSysexToSmf(msgs)], { type: 'audio/midi' }));
      return;
    }
    if (act === 'apply-bulk' && canEdit && onApplyBulkRename) {
      const check = validateRenameTemplate(template, presets.length);
      if (!check.valid) { setToolsStatus(check.reason || ''); return; }
      const updates = presets.map((p, idx) => {
        const slotIdx = Number.isFinite(Number(p?.index)) ? Number(p.index) : idx;
        return { slotIdx, oldName: p?.name || '', name: applyRenameTemplate(template, { name: p?.name || '', index: slotIdx, contract, bankName: bank?.name || '' }) };
      }).filter((u) => u.name && u.name !== u.oldName);
      if (!updates.length) return;
      await onApplyBulkRename(updates);
      setToolsStatus(`${L.bulkApplied}: ${updates.length}`);
    }
  });

  dlg.body.addEventListener('input', (ev) => {
    if (!ev.target.matches?.('[data-el="bulk-tpl"]')) return;
    template = ev.target.value;
    const prev = dlg.body.querySelector('[data-el="bulk-preview"]');
    if (prev) prev.innerHTML = presets.slice(0, 5).map((p, idx) => {
      const slotIdx = Number.isFinite(Number(p?.index)) ? Number(p.index) : idx;
      const next = applyRenameTemplate(template, { name: p?.name || '', index: slotIdx, contract, bankName: bank?.name || '' });
      return `<div><code>${escHtml(p?.slotLabel || String(slotIdx + 1).padStart(3, '0'))}</code> ${escHtml(p?.name || '')} -> <strong>${escHtml(next)}</strong></div>`;
    }).join('');
  });

  dlg.body.addEventListener('change', async (ev) => {
    if (!ev.target.matches?.('[data-el="csv-file"]')) return;
    const file = ev.target.files?.[0];
    if (!file || !canEdit || !onApplyBulkRename) return;
    const parsed = parseNamesCsv(await file.text());
    if (parsed.errors.length && !parsed.rows.length) { setToolsStatus(parsed.errors[0]); return; }
    const byIdx = new Map(presets.map((p, i) => [Number.isFinite(Number(p?.index)) ? Number(p.index) : i, p]));
    const updates = parsed.rows
      .filter((r) => byIdx.has(r.index) && r.name)
      .map((r) => ({ slotIdx: r.index, oldName: byIdx.get(r.index)?.name || '', name: r.name }))
      .filter((u) => u.name !== u.oldName);
    if (!updates.length) { setToolsStatus(L.csvEmpty); return; }
    await onApplyBulkRename(updates);
    setToolsStatus(`${L.csvImported}: ${updates.length}`);
  });

  render();
  dlg.open();
  return dlg;
}
