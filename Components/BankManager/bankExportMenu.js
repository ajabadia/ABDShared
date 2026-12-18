/**
 * @file bankExportMenu.js
 * @brief Menú contextual de exportación y descargables del banco (.abdbank, originales en source/, .syx/.mid/.csv y restauración).
 */

import { escAttr, escHtml } from '../../Utils/escape.js';

export function openBankExportMenu({
  anchorEl, bank, presets = [], L,
  onExportAbdbank, onDownloadSource, onExportSyx, onExportMid, onExportCsv, onRestoreOriginal,
}) {
  if (!bank) return null;
  const host = anchorEl?.closest?.('dialog') || document.body;
  host.querySelectorAll('.abd-ubm-menu').forEach((n) => n.remove());

  const items = [];
  if (typeof onExportAbdbank === 'function') {
    items.push({ id: 'abdbank', label: L.exportAbdbank || 'Export .abdbank package' });
  }
  const sources = Array.isArray(bank.sources) ? bank.sources : [];
  if (typeof onDownloadSource === 'function') {
    for (const src of sources) {
      if (!src?.fileName) continue;
      items.push({ id: `src:${src.fileName}`, fileName: src.fileName, label: `${L.downloadOriginal || 'Download original'}: ${src.fileName}` });
    }
  }
  const hasRaw = Array.isArray(presets) && presets.some((p) => p?.rawData?.length || p?.patchData?.rawData?.length);
  if (hasRaw && typeof onExportSyx === 'function') items.push({ id: 'syx', label: L.exportBankSyx || 'Export generated .syx' });
  if (hasRaw && typeof onExportMid === 'function') items.push({ id: 'mid', label: L.exportBankMid || 'Export generated .mid (SMF)' });
  if (Array.isArray(presets) && presets.length && typeof onExportCsv === 'function') {
    items.push({ id: 'csv', label: L.exportBankCsv || 'Export preset list (.csv)' });
  }
  if (typeof onRestoreOriginal === 'function' && bank.baseContentHash && bank.contentHash
    && bank.contentHash !== bank.baseContentHash && sources.length > 0) {
    items.push({ id: 'restore', label: L.restoreOriginal || 'Restore from original source' });
  }

  if (!items.length) return null;
  if (items.length === 1 && items[0].id === 'abdbank') {
    onExportAbdbank();
    return null;
  }

  const menu = document.createElement('div');
  menu.className = 'abd-ubm-menu';
  menu.innerHTML = items.map((it) => `<button type="button" class="abd-ubm-menu-item" data-bank-exp="${escAttr(it.id)}">${escHtml(it.label)}</button>`).join('');
  host.appendChild(menu);

  const rect = anchorEl?.getBoundingClientRect?.() || { left: 160, bottom: 160 };
  const hostRect = host === document.body ? { left: 0, top: 0 } : host.getBoundingClientRect();
  menu.style.left = `${Math.max(8, rect.left - hostRect.left)}px`;
  menu.style.top = `${Math.max(8, rect.bottom - hostRect.top + 4)}px`;

  let outsideTimer = null;
  let outsideAttached = false;
  const close = () => {
    if (outsideTimer) { clearTimeout(outsideTimer); outsideTimer = null; }
    if (outsideAttached) { document.removeEventListener('mousedown', onOutside, true); outsideAttached = false; }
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
    const id = ev.target.closest?.('[data-bank-exp]')?.dataset.bankExp;
    if (!id) return;
    close();
    if (id === 'abdbank') await onExportAbdbank?.();
    else if (id.startsWith('src:')) await onDownloadSource?.(id.slice(4));
    else if (id === 'syx') await onExportSyx?.();
    else if (id === 'mid') await onExportMid?.();
    else if (id === 'csv') await onExportCsv?.();
    else if (id === 'restore') await onRestoreOriginal?.();
  });
  return menu;
}
