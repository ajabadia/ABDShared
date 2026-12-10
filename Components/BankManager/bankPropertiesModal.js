/**
 * @file bankPropertiesModal.js
 * @brief Modal visual "Propiedades del Banco / Librería" sobre WebFrame v2 (tags[] + cover.webp, cero JSON manual).
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { escAttr, escHtml } from '../../Utils/escape.js';
import { getUnifiedBankLabels } from './unifiedBankI18n.js';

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
  lockModel = false,
  locale = 'en',
  encodeCover = null,
  onSave = null,
} = {}) {
  const L = getUnifiedBankLabels(locale);
  let tags = Array.isArray(bank.tags) ? [...bank.tags] : [];
  let coverDataUrl = bank.coverDataUrl || '';

  const dlg = createModalDialog({
    id: 'abd-bank-properties-modal',
    badge: L.badge,
    title: L.propsTitle,
    size: 'md',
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

  const modelOpts = (models.length ? models : [{ id: bank.modelId || 'generic', name: bank.modelId || 'Generic' }])
    .map((m) => `<option value="${escAttr(m.id)}"${m.id === bank.modelId ? ' selected' : ''}>${escHtml(m.name || m.id)}</option>`)
    .join('');
  const originList = ['official', 'commercial', 'community', 'user', 'tapes'];
  const originOpts = originList.map((o) =>
    `<option value="${escAttr(o)}"${o === (bank.origin || 'user') ? ' selected' : ''}>${escHtml(L[o] || o)}</option>`
  ).join('');
  const libOpts = libraries.map((lib) => `<option value="${escAttr(lib)}"></option>`).join('');
  const tagSug = recentTags.map((t) => `<option value="${escAttr(t)}"></option>`).join('');

  dlg.body.innerHTML = `
    <form class="abd-ubm-form" data-el="form">
      <label class="abd-ubm-field abd-ubm-field--full"><span>${escHtml(L.fieldName)}</span>
        <input class="abd-ubm-input" name="displayName" value="${escAttr(bank.name || bank.bankName || '')}" required />
      </label>
      <label class="abd-ubm-field"><span>${escHtml(L.fieldModel)}</span>
        <select class="abd-ubm-input" name="modelId"${lockModel ? ' disabled' : ''}>${modelOpts}</select>
      </label>
      <label class="abd-ubm-field"><span>${escHtml(L.fieldOrigin)}</span>
        <select class="abd-ubm-input" name="origin">${originOpts}</select>
      </label>
      <label class="abd-ubm-field"><span>${escHtml(L.fieldLibrary)}</span>
        <input class="abd-ubm-input" name="libraryName" list="abd-lib-list" value="${escAttr(bank.libraryName || '')}" />
        <datalist id="abd-lib-list">${libOpts}</datalist>
      </label>
      <label class="abd-ubm-field"><span>${escHtml(L.fieldAuthor)}</span>
        <input class="abd-ubm-input" name="author" value="${escAttr(bank.author || '')}" />
      </label>
      <label class="abd-ubm-field abd-ubm-field--full"><span>${escHtml(L.fieldDesc)}</span>
        <textarea class="abd-ubm-input" name="description" rows="2">${escHtml(bank.description || '')}</textarea>
      </label>
      <div class="abd-ubm-field abd-ubm-field--full"><span>${escHtml(L.fieldTags)}</span>
        <div class="abd-ubm-chips" data-el="tags-list"></div>
        <input class="abd-ubm-input" data-el="tag-input" list="abd-tag-list" placeholder="${escAttr(L.tagPlaceholder)}" />
        <datalist id="abd-tag-list">${tagSug}</datalist>
      </div>
      <div class="abd-ubm-field abd-ubm-field--full"><span>${escHtml(L.coverTitle)}</span>
        <div class="abd-ubm-cover-drop" data-el="cover-drop">
          <img class="abd-ubm-cover-prev" data-el="cover-prev" alt="Cover preview" hidden />
          <div class="abd-ubm-cover-actions">
            <span>${escHtml(L.coverDrop)}</span>
            <input type="file" accept="image/*" data-el="cover-file" hidden />
            <button type="button" class="abd-ubm-btn" data-act="pick-cover">${escHtml(L.coverPick)}</button>
            <button type="button" class="abd-ubm-btn" data-act="clear-cover">${escHtml(L.coverRemove)}</button>
          </div>
        </div>
      </div>
      <label class="abd-ubm-field abd-ubm-field--full">
        <span><input type="checkbox" name="moveFile" checked /> ${escHtml(L.autoMove)}</span>
      </label>
      <div class="abd-ubm-field abd-ubm-field--full">
        <button type="submit" class="abd-ubm-btn is-primary">${escHtml(L.saveProps)}</button>
      </div>
    </form>`;

  renderTags();
  renderCover();

  const applyFile = async (file) => {
    if (!file) return;
    coverDataUrl = await readImageAsDataUrl(file, encodeCover);
    renderCover();
  };

  const tagInput = dlg.body.querySelector('[data-el="tag-input"]');
  tagInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = tagInput.value.trim().toLowerCase();
      if (val && !tags.includes(val)) { tags.push(val); renderTags(); }
      tagInput.value = '';
    }
  });

  dlg.body.addEventListener('click', (e) => {
    const rm = e.target.closest?.('[data-rm-tag]');
    if (rm) { tags = tags.filter((t) => t !== rm.dataset.rmTag); renderTags(); return; }
    const act = e.target.closest?.('[data-act]')?.dataset.act;
    if (act === 'pick-cover') dlg.body.querySelector('[data-el="cover-file"]')?.click();
    else if (act === 'clear-cover') { coverDataUrl = ''; renderCover(); }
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
      description: String(fd.get('description') || '').trim(),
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
