/**
 * @file savePresetModal.js
 * @brief Modal universal WebFrame v2 para guardar presets (.abdpart/.abdmulti o patch único).
 */

import { CATEGORY_32_PALETTE, getBankCategoryLabel } from './bankCategories.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { escHtml, escAttr } from '../../Utils/escape.js';

const DEFAULT_LABELS = {
  savePresetTitle: 'Save Preset',
  savePartTitle: 'Save Part Preset',
  saveMultiTitle: 'Save Multi Preset',
  name: 'Preset Name',
  sublibrary: 'Sublibrary',
  category: 'Category',
  author: 'Author',
  packageMode: 'Package Mode',
  bundleHint: 'Include referenced samples (self-contained bundle)',
  cancel: 'Cancel',
  save: 'Save',
  close: 'Close',
};

export class SavePresetModal {
  #options;
  #shell = null;

  constructor(options = {}) {
    this.#options = options;
  }

  open() {
    if (this.#shell) {
      this.#shell.open();
      return;
    }

    const opts = this.#options;
    const labels = { ...DEFAULT_LABELS, ...(opts.labels || {}) };
    const type = opts.type || 'preset';
    const isMulti = type === 'multi';
    const badge = opts.badge || (isMulti ? 'MULTI' : (type === 'part' ? `P${String((opts.partIndex ?? 0) + 1).padStart(2, '0')}` : 'PRESET'));
    const title = opts.title || (isMulti ? labels.saveMultiTitle : (type === 'part' ? labels.savePartTitle : labels.savePresetTitle));
    const sublibs = Array.isArray(opts.sublibraries) && opts.sublibraries.length
      ? opts.sublibraries
      : ['User', 'Bass', 'Leads', 'Pads', 'Drums'];
    const defName = opts.initialName || (isMulti ? 'My Multi 01' : 'New Preset');
    const defCat = Number.isFinite(opts.initialCategory) ? Number(opts.initialCategory) : (isMulti ? 0 : 3);
    const defAuthor = opts.initialAuthor || 'User';

    this.#shell = createModalDialog({
      id: opts.id || 'abd-save-preset-dialog',
      badge,
      title,
      size: opts.size || 'sm',
      mode: 'modal',
      closedby: 'closerequest',
      className: 'abd-save-preset-dialog',
      closeLabel: labels.close,
      footer: `<button type="button" class="abd-kit-btn" data-act="close">${escHtml(labels.cancel)}</button>
        <button type="submit" form="abd-save-preset-form" class="abd-kit-btn is-primary" data-act="confirm">${escHtml(labels.save)}</button>`,
      onClose: () => {
        this.#shell?.destroy();
        this.#shell = null;
      },
    });

    const bundleBlock = opts.showBundleToggle !== false
      ? `<div class="abd-field-row">
          <label class="abd-field-label">${escHtml(labels.packageMode)}</label>
          <label class="abd-checkbox-label">
            <input type="checkbox" id="abd-save-bundle" />
            <span>${escHtml(labels.bundleHint)}</span>
          </label>
        </div>`
      : '';

    this.#shell.body.innerHTML = `
      <form id="abd-save-preset-form" method="dialog" class="abd-save-preset-body">
        <div class="abd-field-row">
          <label class="abd-field-label" for="abd-save-name">${escHtml(labels.name)}</label>
          <input type="text" class="abd-input-text" id="abd-save-name" value="${escAttr(defName)}" maxlength="64" autofocus />
        </div>
        <div class="abd-field-row">
          <label class="abd-field-label" for="abd-save-sublib">${escHtml(labels.sublibrary)}</label>
          <input type="text" class="abd-input-text" id="abd-save-sublib" list="abd-sublib-list" value="${escAttr(sublibs[0])}" />
          <datalist id="abd-sublib-list">${sublibs.map((s) => `<option value="${escAttr(s)}"></option>`).join('')}</datalist>
        </div>
        <div class="abd-field-row">
          <label class="abd-field-label" for="abd-save-cat">${escHtml(labels.category)}</label>
          <select class="abd-select" id="abd-save-cat">
            ${CATEGORY_32_PALETTE.map((c) => `<option value="${escAttr(String(c.slot))}"${c.slot === defCat ? ' selected' : ''}>${escHtml(`${c.slot}: ${getBankCategoryLabel(c.slot)}`)}</option>`).join('')}
          </select>
        </div>
        <div class="abd-field-row">
          <label class="abd-field-label" for="abd-save-author">${escHtml(labels.author)}</label>
          <input type="text" class="abd-input-text" id="abd-save-author" value="${escAttr(defAuthor)}" maxlength="48" />
        </div>
        ${bundleBlock}
      </form>
    `;

    this.#shell.footer.querySelector('[data-act="close"]')?.addEventListener('click', () => this.close());
    this.#shell.body.querySelector('#abd-save-preset-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const body = this.#shell?.body;
      const name = body?.querySelector('#abd-save-name')?.value?.trim() || 'Preset';
      const sublibrary = body?.querySelector('#abd-save-sublib')?.value?.trim() || 'User';
      const categoryId = parseInt(body?.querySelector('#abd-save-cat')?.value || '0', 10) || 0;
      const author = body?.querySelector('#abd-save-author')?.value?.trim() || 'User';
      const isSelfContained = Boolean(body?.querySelector('#abd-save-bundle')?.checked);

      this.#options.onSave?.({
        type,
        partIndex: opts.partIndex,
        name,
        sublibrary,
        categoryId,
        author,
        isSelfContained,
      });
      this.close();
    });

    this.#shell.open();
  }

  close() {
    if (!this.#shell) return;
    const sh = this.#shell;
    this.#shell = null;
    sh.close();
    sh.destroy();
  }

  getDialogShell() {
    return this.#shell;
  }
}

export function createSavePresetModal(options = {}) {
  return new SavePresetModal(options);
}
