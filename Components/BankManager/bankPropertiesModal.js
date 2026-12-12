/**
 * @file bankPropertiesModal.js
 * @brief Modal visual "Ficha / Propiedades del Banco" (datos completos + tags[] + cover.webp).
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { escAttr, escHtml } from '../../Utils/escape.js';
import { getUnifiedBankLabels } from './unifiedBankI18n.js';
import { renderBankPropertiesFormHtml } from './bankPropertiesTemplate.js';
import { collectExistingCovers, renderExistingCoversGalleryHtml } from './existingCoversGallery.js';

function readImageAsDataUrl(file, encodeCover) {
  if (typeof encodeCover === 'function') return encodeCover(file);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

export function openBankPropertiesModal({
  bank = {},
  models = [],
  libraries = [],
  recentTags = [],
  existingBanks = [],
  lockModel = false,
  locale = 'en',
  encodeCover = null,
  onSave = null,
  onDownloadSource = null,
  onRestoreOriginal = null,
} = {}) {
  const L = getUnifiedBankLabels(locale);
  let tags = Array.isArray(bank.tags) ? [...bank.tags] : [];
  let coverDataUrl = bank.coverDataUrl || '';
  const existingCovers = collectExistingCovers(existingBanks, bank);

  const dlg = createModalDialog({
    id: 'abd-bank-properties-modal',
    badge: L.badge,
    title: L.propsTitle,
    size: 'lg',
    mode: 'modal',
    closedby: 'any',
    closeLabel: L.close,
    onClose: () => dlg.destroy(),
  });

  const renderTags = () => {
    const host = dlg.body.querySelector('[data-el="tags-list"]');
    if (!host) return;
    host.innerHTML = tags.map((t) =>
      `<span class="abd-ubm-chip is-active">${escHtml(t)} <button type="button" class="abd-ubm-mini-btn" data-rm-tag="${escAttr(t)}">x</button></span>`
    ).join('');
  };

  const renderCover = () => {
    const img = dlg.body.querySelector('[data-el="cover-prev"]');
    if (!img) return;
    if (coverDataUrl) {
      img.src = coverDataUrl;
      img.hidden = false;
    } else {
      img.removeAttribute('src');
      img.hidden = true;
    }
  };

  dlg.body.innerHTML = renderBankPropertiesFormHtml({
    bank, models, libraries, recentTags, lockModel, L,
    existingCoversCount: existingCovers.total,
    hasDownloadSource: typeof onDownloadSource === 'function',
    hasRestoreOriginal: typeof onRestoreOriginal === 'function',
  });
  const renderCoverGallery = () => {
    const g = dlg.body.querySelector('[data-el="cover-gallery"]');
    if (g) g.innerHTML = renderExistingCoversGalleryHtml({ groups: existingCovers.groups, selectedCoverDataUrl: coverDataUrl, L });
  };
  renderTags();
  renderCover();

  const addTag = (raw) => {
    const val = String(raw || '').trim().toLowerCase();
    if (val && !tags.includes(val)) { tags.push(val); renderTags(); }
  };

  const applyFile = async (file) => {
    if (!file) return;
    coverDataUrl = await readImageAsDataUrl(file, encodeCover);
    renderCover();
  };

  const tagInput = dlg.body.querySelector('[data-el="tag-input"]');
  tagInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addTag(tagInput.value);
      tagInput.value = '';
    }
  });

  dlg.body.addEventListener('click', async (e) => {
    const dl = e.target.closest?.('[data-dl-source]');
    if (dl) { await onDownloadSource?.(dl.dataset.dlSource, bank); return; }
    const pick = e.target.closest?.('[data-pick-cover]');
    if (pick) {
      const hit = existingCovers.flatItems.find((x) => x.key === pick.dataset.pickCover);
      if (hit) { coverDataUrl = hit.coverDataUrl; renderCover(); renderCoverGallery(); }
      return;
    }
    const rm = e.target.closest?.('[data-rm-tag]');
    if (rm) { tags = tags.filter((t) => t !== rm.dataset.rmTag); renderTags(); return; }
    const add = e.target.closest?.('[data-add-tag]');
    if (add) { addTag(add.dataset.addTag); return; }
    const act = e.target.closest?.('[data-act]')?.dataset.act;
    if (act === 'pick-cover') dlg.body.querySelector('[data-el="cover-file"]')?.click();
    else if (act === 'toggle-existing-covers') {
      const g = dlg.body.querySelector('[data-el="cover-gallery"]');
      if (g) { g.hidden = !g.hidden; if (!g.hidden) renderCoverGallery(); }
    } else if (act === 'clear-cover') { coverDataUrl = ''; renderCover(); renderCoverGallery(); }
    else if (act === 'restore-orig') { await onRestoreOriginal?.(bank); dlg.close(); }
  });

  dlg.body.querySelector('[data-el="cover-file"]')?.addEventListener('change', (e) => applyFile(e.target.files?.[0]));
  const dropZone = dlg.body.querySelector('[data-el="cover-drop"]');
  dropZone?.addEventListener('dragover', (e) => e.preventDefault());
  dropZone?.addEventListener('drop', (e) => { e.preventDefault(); applyFile(e.dataTransfer?.files?.[0]); });
  dlg.dialog?.addEventListener('paste', (e) => {
    const file = Array.from(e.clipboardData?.files || []).find((f) => f.type.startsWith('image/'));
    if (file) applyFile(file);
  });

  dlg.body.querySelector('[data-el="form"]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      displayName: String(fd.get('displayName') || '').trim(),
      modelId: lockModel ? bank.modelId : String(fd.get('modelId') || bank.modelId || ''),
      origin: String(fd.get('origin') || 'user'),
      libraryName: String(fd.get('libraryName') || '').trim(),
      author: String(fd.get('author') || '').trim(),
      source: String(fd.get('source') || '').trim(),
      license: String(fd.get('license') || '').trim(),
      description: String(fd.get('description') || '').trim(),
      firmwareCompatible: String(fd.get('firmwareCompatible') || '').trim(),
      knownIssues: String(fd.get('knownIssues') || '').trim(),
      notes: String(fd.get('notes') || '').trim(),
      tags,
      coverDataUrl,
      moveFile: Boolean(fd.get('moveFile')),
    };
    await onSave?.(payload, bank);
    dlg.close();
  });

  dlg.open();
  return dlg;
}
