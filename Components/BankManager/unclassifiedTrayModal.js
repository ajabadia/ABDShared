/**
 * @file unclassifiedTrayModal.js
 * @brief Modal "Sin clasificar" sobre WebFrame v2 con vista previa hex y asignación manual de equipo.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { escAttr, escHtml } from '../../Utils/escape.js';
import { getUnifiedBankLabels } from './unifiedBankI18n.js';

export function openUnclassifiedTrayModal({
  items = [],
  models = [],
  locale = 'en',
  onClassify = null,
} = {}) {
  const L = getUnifiedBankLabels(locale);
  const dlg = createModalDialog({
    id: 'abd-unclassified-tray-modal',
    badge: L.badge,
    title: L.unclassifiedTitle,
    size: 'lg',
    mode: 'modal',
    closedby: 'any',
    closeLabel: L.close,
    onClose: () => dlg.destroy(),
  });

  const modelOpts = (models.length ? models : [{ id: 'roland-juno60', name: 'Roland Juno-60' }, { id: 'korg-ms2000', name: 'Korg MS2000' }])
    .map((m) => `<option value="${escAttr(m.id)}">${escHtml(m.name || m.id)}</option>`)
    .join('');

  const renderList = (list) => {
    if (!list.length) {
      dlg.body.innerHTML = `<div class="abd-ubm-empty">${escHtml(L.unclassifiedEmpty)}</div>`;
      return;
    }
    dlg.body.innerHTML = list.map((item, idx) => `
      <div class="abd-ubm-un-row" data-idx="${idx}" data-rel="${escAttr(item.relPath)}">
        <div class="abd-ubm-card-head">
          <strong>${escHtml(item.name || item.relPath)}</strong>
          <span class="abd-ubm-badge">${escHtml(item.ext || '')} · ${Number(item.sizeBytes || 0)} B</span>
        </div>
        <span class="abd-ubm-card-sub">${escHtml(item.reason || '')}</span>
        <code class="abd-ubm-hex">${escHtml(item.hexPreview || '')}</code>
        <div class="abd-ubm-toolbar">
          <select class="abd-ubm-input" data-el="model">${modelOpts}</select>
          <select class="abd-ubm-input" data-el="origin">
            <option value="user">${escHtml(L.user)}</option>
            <option value="tapes">${escHtml(L.tapes)}</option>
            <option value="commercial">${escHtml(L.commercial)}</option>
            <option value="official">${escHtml(L.official)}</option>
            <option value="community">${escHtml(L.community)}</option>
          </select>
          <button type="button" class="abd-ubm-btn is-primary" data-act="classify">${escHtml(L.saveClassify)}</button>
        </div>
      </div>`).join('');
  };

  let current = [...items];
  renderList(current);

  dlg.body.addEventListener('click', async (e) => {
    const btn = e.target.closest?.('[data-act="classify"]');
    if (!btn) return;
    const row = btn.closest('.abd-ubm-un-row');
    const idx = Number(row?.dataset.idx);
    const item = current[idx];
    if (!item) return;
    const modelId = row.querySelector('[data-el="model"]')?.value || '';
    const origin = row.querySelector('[data-el="origin"]')?.value || 'user';
    await onClassify?.(item, { modelId, origin, manualOverride: true, moveFile: true });
    current = current.filter((_, i) => i !== idx);
    renderList(current);
  });

  dlg.open();
  return dlg;
}
