/**
 * @file presetContextMenu.js
 * @brief Menu contextual agnostico por preset (exportacion Pro/Classic, Rename, Category, Favorite, Copy/Paste).
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';

function promptTextDialog({ title, label, initialValue = '', suggestions = [], saveLabel, cancelLabel, onSubmit }) {
  const listId = `abd-preset-cat-${Date.now()}`;
  const dlg = createModalDialog({
    id: `abd-preset-edit-${Date.now()}`,
    badge: 'PRESET',
    title,
    size: 'sm',
    mode: 'modal',
    closedby: 'any',
    closeLabel: cancelLabel,
    onClose: () => dlg.destroy(),
  });
  const listHtml = suggestions.length
    ? `<datalist id="${listId}">${suggestions.map((s) => `<option value="${escAttr(s)}"></option>`).join('')}</datalist>`
    : '';
  dlg.body.innerHTML = `
    <form class="abd-ubm-field" data-el="prompt-form">
      <span>${escHtml(label)}</span>
      <input type="text" class="abd-ubm-input" data-el="prompt-input" value="${escAttr(initialValue)}" ${suggestions.length ? `list="${listId}"` : ''} />
      ${listHtml}
      <div class="abd-ubm-pane-acts" style="margin-top:8px;justify-content:flex-end">
        <button type="button" class="abd-ubm-btn" data-act="cancel">${escHtml(cancelLabel)}</button>
        <button type="submit" class="abd-ubm-btn is-primary">${escHtml(saveLabel)}</button>
      </div>
    </form>`;
  dlg.body.querySelector('[data-act="cancel"]')?.addEventListener('click', () => dlg.close());
  dlg.body.querySelector('[data-el="prompt-form"]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = dlg.body.querySelector('[data-el="prompt-input"]')?.value ?? '';
    await onSubmit(val.trim());
    dlg.close();
  });
  dlg.open();
  dlg.body.querySelector('[data-el="prompt-input"]')?.focus();
}

export function openPresetMenu({
  anchorEl, preset, slotIdx, bank, existingCategories = [],
  hasExportPreset = false, hasProConvert = false, hasEditPreset = false, hasDeletePreset = false, hasClipboard = false,
  hasInspectHex = false, hasInspectParams = false, hasExportMid = false, compareLabel = '',
  L, onExportPreset, onConvertExportSyx, onRename, onSetCategory, onToggleFavorite, onCopy, onPaste,
  onDetails, onDelete, onInspectHex, onInspectParams, onExportMid, onCompare,
}) {
  const host = anchorEl?.closest?.('dialog') || document.body;
  host.querySelectorAll('.abd-ubm-menu').forEach((n) => n.remove());

  const items = [];
  if (hasExportPreset) {
    if (preset?.isPro) {
      items.push({ id: 'export-pro', label: L.exportJsonPro });
      if (hasProConvert) items.push({ id: 'export-classic', label: L.convertExportSyx });
    } else if (bank?.presetFormat === 'native' && !hasProConvert) {
      items.push({ id: 'export-pro', label: L.exportPresetBtn });
    } else {
      items.push({ id: 'export-classic', label: L.exportSyxClassic });
    }
  }
  if (onDetails) items.push({ id: 'details', label: L.presetDetailsMenu });
  if (!bank?.isBuiltIn && hasEditPreset) {
    items.push({ id: 'rename', label: L.renamePreset });
    items.push({ id: 'category', label: L.setCategory });
    items.push({ id: 'fav', label: preset?.isFavorite ? L.unfavSlot : L.favSlot });
    items.push({ id: 'copy', label: L.copySlot });
    if (hasClipboard) items.push({ id: 'paste', label: L.pasteSlot });
    if (hasDeletePreset && onDelete) items.push({ id: 'delete', label: L.deletePresetSlot });
  }
  if (hasInspectParams) items.push({ id: 'inspect-params', label: L.inspectParams });
  if (hasInspectHex) items.push({ id: 'inspect-hex', label: L.inspectHex });
  if (hasExportMid) items.push({ id: 'export-mid', label: L.exportMid });
  if (typeof onCompare === 'function') items.push({ id: 'compare', label: compareLabel || 'Compare...' });
  if (!items.length) return;

  const menu = document.createElement('div');
  menu.className = 'abd-ubm-menu';
  menu.innerHTML = items.map((it) => `<button type="button" class="abd-ubm-menu-item" data-menu-act="${escAttr(it.id)}">${escHtml(it.label)}</button>`).join('');
  host.appendChild(menu);

  let usedPopover = false;
  if (typeof menu.showPopover === 'function') {
    try { menu.setAttribute('popover', 'manual'); menu.showPopover(); usedPopover = true; } catch { usedPopover = false; }
  }
  const rect = anchorEl?.getBoundingClientRect?.() || { right: 200, bottom: 200, left: 160, top: 180 };
  const hostRect = (usedPopover || host === document.body)
    ? { left: 0, top: 0, width: window.innerWidth || 1024, height: window.innerHeight || 768 }
    : host.getBoundingClientRect();
  const maxX = Math.max(8, (hostRect.width || window.innerWidth || 1024) - (menu.offsetWidth || 170) - 8);
  const maxY = Math.max(8, (hostRect.height || window.innerHeight || 768) - (menu.offsetHeight || 160) - 8);
  menu.style.left = `${Math.max(8, Math.min(maxX, rect.right - hostRect.left - (menu.offsetWidth || 170)))}px`;
  menu.style.top = `${Math.max(8, Math.min(maxY, rect.bottom - hostRect.top + 4))}px`;

  let outsideTimer = null;
  let outsideAttached = false;
  const close = () => {
    if (outsideTimer) { clearTimeout(outsideTimer); outsideTimer = null; }
    if (outsideAttached) { document.removeEventListener('mousedown', onOutside, true); outsideAttached = false; }
    try { if (typeof menu.hidePopover === 'function') menu.hidePopover(); } catch { /* ignore */ }
    menu.remove();
  };
  const onOutside = (ev) => { if (!menu.contains(ev.target)) close(); };
  outsideTimer = setTimeout(() => {
    outsideTimer = null;
    if (!menu.isConnected) return;
    outsideAttached = true;
    document.addEventListener('mousedown', onOutside, true);
  }, 0);

  menu.addEventListener('click', async (ev) => {
    const act = ev.target.closest?.('[data-menu-act]')?.dataset.menuAct;
    if (!act) return;
    close();
    if (act === 'export-pro') await onExportPreset?.(preset, slotIdx, bank);
    else if (act === 'export-classic') await (preset?.isPro ? onConvertExportSyx : onExportPreset)?.(preset, slotIdx, bank);
    else if (act === 'fav') await onToggleFavorite?.();
    else if (act === 'copy') onCopy?.();
    else if (act === 'paste') await onPaste?.();
    else if (act === 'details') onDetails?.();
    else if (act === 'delete') await onDelete?.();
    else if (act === 'inspect-params') await onInspectParams?.();
    else if (act === 'inspect-hex') await onInspectHex?.();
    else if (act === 'export-mid') await onExportMid?.();
    else if (act === 'compare') await onCompare?.();
    else if (act === 'rename') {
      promptTextDialog({
        title: L.renamePreset, label: L.fieldName, initialValue: preset?.name || '',
        saveLabel: L.saveProps, cancelLabel: L.cancelBtn, onSubmit: (val) => onRename?.(val),
      });
    } else if (act === 'category') {
      promptTextDialog({
        title: L.setCategory, label: L.categoryPlaceholder, initialValue: preset?.category || '',
        suggestions: existingCategories, saveLabel: L.saveProps, cancelLabel: L.cancelBtn,
        onSubmit: (val) => onSetCategory?.(val),
      });
    }
  });
}
