/**
 * @file presetDetailModal.js
 * @brief Modal de detalle y edición completa de Preset (Name, Category, Author, Notes, Favorite, Delete + Hex/Params).
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { escAttr, escHtml } from '../../Utils/escape.js';

const DEFAULT_CATS = ['Bass', 'Lead', 'Pad', 'Keys', 'Strings', 'Brass', 'FX', 'Perc', 'Synth', 'Arp', 'Other'];

export function openPresetDetailModal({
  preset = {}, slotIdx = 0, bank = {}, categories = [], canEdit = false,
  hasHex = false, hasParams = false, hasDelete = false,
  onSave, onDelete, onOpenHex, onOpenParams, L,
}) {
  const addr = preset.slotLabel || String(slotIdx + 1).padStart(3, '0');
  const titleName = preset.name || `Patch ${slotIdx + 1}`;
  let isFav = Boolean(preset.isFavorite);
  let confirmDel = false;

  const dlg = createModalDialog({
    id: `abd-preset-detail-${Date.now()}`,
    badge: addr,
    title: `${L.presetDetailTitle}: ${titleName}`,
    size: 'md',
    mode: 'modal',
    closedby: 'any',
    closeLabel: L.close,
    onClose: () => dlg.destroy(),
  });

  const allCats = Array.from(new Set(['', ...categories, ...DEFAULT_CATS, preset.category || '']));
  const catOpts = allCats.map((c) => {
    const label = c || (L.categoryNone || '—');
    return `<option value="${escAttr(c)}"${c === (preset.category || '') ? ' selected' : ''}>${escHtml(label)}</option>`;
  }).join('');
  const ro = canEdit ? '' : ' disabled';

  dlg.body.innerHTML = `
    <form class="abd-ubm-form" data-el="pd-form">
      <div class="abd-ubm-field abd-ubm-field--full">
        <span class="abd-ubm-card-sub">${escHtml(bank.name || '')} · Slot ${escHtml(addr)}</span>
      </div>
      <label class="abd-ubm-field abd-ubm-field--full"><span>${escHtml(L.fieldName)}</span>
        <input class="abd-ubm-input" name="name" maxlength="64" value="${escAttr(titleName)}"${ro} required />
      </label>
      <label class="abd-ubm-field"><span>${escHtml(L.fieldCategory || 'Category')}</span>
        <select class="abd-ubm-input" name="category"${ro}>${catOpts}</select>
      </label>
      <label class="abd-ubm-field"><span>${escHtml(L.fieldAuthor)}</span>
        <input class="abd-ubm-input" name="author" maxlength="64" value="${escAttr(preset.author || preset.patchData?.author || '')}"${ro} />
      </label>
      <label class="abd-ubm-field abd-ubm-field--full"><span>${escHtml(L.fieldNotes || 'Notes')}</span>
        <textarea class="abd-ubm-input" name="notes" rows="3"${ro}>${escHtml(preset.notes || preset.patchData?.notes || '')}</textarea>
      </label>
      <div class="abd-ubm-field--full abd-ubm-pane-acts" style="justify-content:space-between">
        <div class="abd-ubm-chips">
          <button type="button" class="abd-ubm-btn${isFav ? ' is-active' : ''}" data-act="pd-fav"${ro}>${escHtml(isFav ? L.unfavSlot : L.favSlot)}</button>
          ${hasParams ? `<button type="button" class="abd-ubm-btn" data-act="pd-params">${escHtml(L.inspectParams)}</button>` : ''}
          ${hasHex ? `<button type="button" class="abd-ubm-btn" data-act="pd-hex">${escHtml(L.inspectHex)}</button>` : ''}
          ${canEdit && hasDelete ? `<button type="button" class="abd-ubm-btn" data-act="pd-del">${escHtml(L.deleteBankBtn)}</button>` : ''}
        </div>
        ${canEdit ? `<button type="submit" class="abd-ubm-btn is-primary">${escHtml(L.saveProps)}</button>` : ''}
      </div>
    </form>`;

  dlg.body.addEventListener('click', async (e) => {
    const act = e.target.closest?.('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'pd-fav' && canEdit) {
      isFav = !isFav;
      const btn = dlg.body.querySelector('[data-act="pd-fav"]');
      if (btn) { btn.classList.toggle('is-active', isFav); btn.textContent = isFav ? L.unfavSlot : L.favSlot; }
    } else if (act === 'pd-params') { dlg.close(); onOpenParams?.(); }
    else if (act === 'pd-hex') { dlg.close(); onOpenHex?.(); }
    else if (act === 'pd-del' && canEdit && onDelete) {
      const btn = dlg.body.querySelector('[data-act="pd-del"]');
      if (!confirmDel) { confirmDel = true; if (btn) { btn.classList.add('is-danger'); btn.textContent = L.confirmDeleteBtn; } return; }
      await onDelete();
      dlg.close();
    }
  });

  dlg.body.querySelector('[data-el="pd-form"]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!canEdit || !onSave) return;
    const fd = new FormData(e.currentTarget);
    await onSave({
      name: String(fd.get('name') || '').trim() || titleName,
      category: String(fd.get('category') || '').trim(),
      author: String(fd.get('author') || '').trim(),
      notes: String(fd.get('notes') || '').trim(),
      isFavorite: isFav,
    });
    dlg.close();
  });

  dlg.open();
  return dlg;
}
