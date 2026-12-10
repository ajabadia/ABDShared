/**
 * @file bankTransferPanel.js
 * @brief Renderers para duplicados cross-bank y transferencia/mezcla masiva entre bancos.
 */

import { escAttr, escHtml } from '../../Utils/escape.js';

export function renderDuplicatesTab({ dupGroups, crossGroups, hasCrossScan, L }) {
  const scanBtn = hasCrossScan
    ? `<div style="margin-bottom:8px"><button type="button" class="abd-ubm-btn" data-act="scan-cross-dups">${escHtml(L.scanAllBanks)}</button></div>`
    : '';
  let localHtml = '';
  if (dupGroups === null) localHtml = `<div class="abd-ubm-empty">${escHtml(L.dupScanning)}</div>`;
  else if (!dupGroups.length) localHtml = `<div class="abd-ubm-empty">${escHtml(L.dupNone)}</div>`;
  else localHtml = dupGroups.map((g, i) => `<div class="abd-ubm-un-row"><strong>${escHtml(L.dupGroup)} #${i + 1} (${g.indices.length})</strong><span class="abd-ubm-card-sub">${escHtml(g.indices.map((idx, k) => `#${idx + 1} ${g.names[k]}`).join(' · '))}</span></div>`).join('');

  let crossHtml = '';
  if (crossGroups === 'scanning') crossHtml = `<div class="abd-ubm-empty">${escHtml(L.dupScanning)}</div>`;
  else if (Array.isArray(crossGroups)) {
    crossHtml = crossGroups.length
      ? `<div class="abd-ubm-field" style="margin-top:8px"><strong>${escHtml(L.crossBankDups)}</strong>${crossGroups.map((g, i) => `<div class="abd-ubm-un-row"><strong>#${i + 1} (${g.occurrences.length})</strong><span class="abd-ubm-card-sub">${escHtml(g.occurrences.map((o) => `${o.bankName} #${o.slotIdx + 1} ${o.name}`).join(' · '))}</span></div>`).join('')}</div>`
      : `<div class="abd-ubm-empty">${escHtml(L.dupNone)}</div>`;
  }
  return `${scanBtn}${localHtml}${crossHtml}`;
}

export function renderTransferTab({ bank, presets = [], editableTargets = [], L }) {
  if (!editableTargets.length) return `<div class="abd-ubm-empty">${escHtml(L.noEditableTargets)}</div>`;
  const targetOpts = editableTargets.map((b) => `<option value="${escAttr(b.relPath)}">${escHtml(b.name)}</option>`).join('');
  const moveOpt = !bank?.isBuiltIn ? `<option value="move">${escHtml(L.modeMove)}</option>` : '';
  const maxSlot = Math.max(1, presets.length);
  return `
    <div class="abd-ubm-form">
      <label class="abd-ubm-field">
        <span>${escHtml(L.targetBankLabel)}</span>
        <select class="abd-ubm-input" data-el="xfer-target">${targetOpts}</select>
      </label>
      <label class="abd-ubm-field">
        <span>${escHtml(L.transferMode)}</span>
        <select class="abd-ubm-input" data-el="xfer-mode">
          <option value="copy">${escHtml(L.modeCopy)}</option>
          <option value="merge">${escHtml(L.modeMerge)}</option>
          ${moveOpt}
        </select>
      </label>
      <label class="abd-ubm-field">
        <span>${escHtml(L.slotFrom)}</span>
        <input type="number" class="abd-ubm-input" data-el="xfer-from" min="1" max="${maxSlot}" value="1" />
      </label>
      <label class="abd-ubm-field">
        <span>${escHtml(L.slotTo)}</span>
        <input type="number" class="abd-ubm-input" data-el="xfer-to" min="1" max="${maxSlot}" value="${maxSlot}" />
      </label>
      <label class="abd-ubm-field abd-ubm-field--full">
        <span>${escHtml(L.targetStart)}</span>
        <input type="number" class="abd-ubm-input" data-el="xfer-offset" min="1" value="1" />
      </label>
      <div class="abd-ubm-field--full abd-ubm-pane-acts" style="justify-content:flex-start">
        <button type="button" class="abd-ubm-btn is-primary" data-act="run-transfer">${escHtml(L.runTransfer)}</button>
      </div>
      <div class="abd-ubm-field--full abd-ubm-status" data-el="tools-status"></div>
    </div>`;
}

export async function executeTransferFromDom(dlgBody, { presets = [], editableTargets = [], onTransferPresets, L, setToolsStatus }) {
  if (typeof onTransferPresets !== 'function') return;
  const rel = dlgBody.querySelector('[data-el="xfer-target"]')?.value || '';
  const targetBank = editableTargets.find((b) => b.relPath === rel) || editableTargets[0];
  if (!targetBank) { setToolsStatus(L.noEditableTargets); return; }
  const mode = dlgBody.querySelector('[data-el="xfer-mode"]')?.value || 'copy';
  const fromNum = Math.max(1, Number(dlgBody.querySelector('[data-el="xfer-from"]')?.value) || 1);
  const toNum = Math.max(fromNum, Number(dlgBody.querySelector('[data-el="xfer-to"]')?.value) || presets.length || 1);
  const offsetNum = Math.max(1, Number(dlgBody.querySelector('[data-el="xfer-offset"]')?.value) || 1);
  const selectedIndices = [];
  for (let i = fromNum - 1; i <= Math.min(presets.length - 1, toNum - 1); i += 1) selectedIndices.push(i);
  const count = await onTransferPresets({ targetBank, selectedIndices, mode, targetOffset: offsetNum - 1 });
  setToolsStatus(count > 0 ? `${L.transferDone}: ${count}` : L.transferNothing);
}
