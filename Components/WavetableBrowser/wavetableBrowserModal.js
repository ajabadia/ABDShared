/**
 * @file wavetableBrowserModal.js
 * @brief Navegador/selector de wavetables y modelos con búsqueda, chips de categoría y teclado.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { escHtml, escAttr } from '../../Utils/escape.js';

export function filterWavetableCatalog(catalog = [], { query = '', categoryId = 0 } = {}) {
  if (!Array.isArray(catalog)) return [];
  const q = String(query ?? '').trim().toLowerCase();
  const cat = Number(categoryId ?? 0);

  return catalog.filter((entry) => {
    if (!entry) return false;
    if (cat > 0 && Number(entry.cat ?? entry.categoryId ?? 0) !== cat) return false;
    if (!q) return true;
    const nameMatch = String(entry.name ?? '').toLowerCase().includes(q);
    const slotMatch = String(entry.slot ?? '').includes(q);
    return nameMatch || slotMatch;
  });
}

export function createWavetableBrowserModal(options = {}) {
  const categories = Array.isArray(options.categories) && options.categories.length
    ? options.categories
    : [{ id: 0, name: 'All', css: 'cat-all' }];
  let catalog = Array.isArray(options.catalog) ? options.catalog.slice() : [];
  let activeCategory = Number(options.initialCategory ?? 0);
  let query = '';
  let selectedSlot = Number.isFinite(options.initialSlot) ? Number(options.initialSlot) : 0;
  let shell = null;

  const renderList = () => {
    if (!shell) return;
    const listEl = shell.body.querySelector('.abd-wt-list');
    if (!listEl) return;
    const filtered = filterWavetableCatalog(catalog, { query, categoryId: activeCategory });
    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="abd-wt-empty">${escHtml(options.emptyText || 'No wavetables match your filter')}</div>`;
      return;
    }

    listEl.innerHTML = filtered.map((entry) => {
      const slotNum = Number(entry.slot ?? 0);
      const isSel = slotNum === selectedSlot;
      return `<button type="button" class="abd-wt-item${isSel ? ' is-selected' : ''}" data-wt-slot="${escAttr(String(slotNum))}" role="option" aria-selected="${isSel ? 'true' : 'false'}">
        <span class="abd-wt-item__slot">${escHtml(String(slotNum).padStart(3, '0'))}</span>
        <span class="abd-wt-item__name">${escHtml(entry.name ?? '')}</span>
      </button>`;
    }).join('');

    for (const btn of listEl.querySelectorAll('[data-wt-slot]')) {
      btn.addEventListener('click', () => {
        const slot = Number(btn.getAttribute('data-wt-slot'));
        const item = catalog.find((c) => Number(c.slot) === slot);
        if (!item) return;
        selectedSlot = slot;
        renderList();
        options.onSelect?.(item);
      });
    }
  };

  const renderShellBody = () => {
    if (!shell) return;
    shell.body.innerHTML = `
      <div class="abd-wt-browser">
        <div class="abd-wt-toolbar">
          <input type="search" class="abd-settings-input abd-wt-search" placeholder="${escAttr(options.searchPlaceholder || 'Search wavetables or slot...')}" value="${escAttr(query)}" />
        </div>
        <div class="abd-wt-chips" role="tablist">
          ${categories.map((c) => `<button type="button" class="abd-chip${Number(c.id) === activeCategory ? ' is-active' : ''}" data-wt-cat="${escAttr(String(c.id))}">${escHtml(c.name)}</button>`).join('')}
        </div>
        <div class="abd-wt-list" role="listbox" tabindex="0"></div>
      </div>
    `;

    const searchInput = shell.body.querySelector('.abd-wt-search');
    searchInput?.addEventListener('input', (ev) => {
      query = ev.target.value;
      renderList();
    });

    for (const chip of shell.body.querySelectorAll('[data-wt-cat]')) {
      chip.addEventListener('click', () => {
        activeCategory = Number(chip.getAttribute('data-wt-cat'));
        for (const c of shell.body.querySelectorAll('[data-wt-cat]')) {
          c.classList.toggle('is-active', Number(c.getAttribute('data-wt-cat')) === activeCategory);
        }
        renderList();
      });
    }

    renderList();
  };

  const open = (nextCatalog) => {
    if (Array.isArray(nextCatalog)) catalog = nextCatalog.slice();
    if (!shell) {
      shell = createModalDialog({
        id: options.id || 'abd-wavetable-browser-dialog',
        badge: options.badge || 'WAVETABLE',
        title: options.title || 'Wavetable Browser',
        size: options.size || 'lg',
        mode: 'modal',
        closedby: 'any',
        closeLabel: options.closeLabel || 'Close',
        onClose: () => { options.onClose?.(); },
      });
    }
    renderShellBody();
    shell.open();
  };

  const setCatalog = (nextCatalog) => {
    catalog = Array.isArray(nextCatalog) ? nextCatalog.slice() : [];
    renderList();
  };

  const close = () => {
    shell?.close?.();
  };

  const destroy = () => {
    shell?.destroy?.();
    shell = null;
  };

  return {
    open,
    close,
    setCatalog,
    destroy,
    getSelectedSlot: () => selectedSlot,
    getDialogShell: () => shell,
  };
}
