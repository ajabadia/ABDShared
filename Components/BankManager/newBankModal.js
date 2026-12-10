/**
 * @file newBankModal.js
 * @brief Modal contextual "Nuevo Banco" (acordeón por marcas, solo modelos de marca, o creación directa).
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';

function getCapacity(modelId, contracts = []) {
  const c = contracts.find((x) => x?.modelId === modelId);
  return Number(c?.programsPerBank) || Number(c?.bankCapacity) || 0;
}

export function openNewBankModal({
  modelCatalog = [], contracts = [], lockedBrand = '', locale = 'en', onConfirm,
}) {
  const es = locale === 'es';
  const filteredCatalog = lockedBrand
    ? modelCatalog.filter((m) => m?.brand === lockedBrand)
    : modelCatalog;
  if (!filteredCatalog.length) return onConfirm?.({});

  let selectedId = filteredCatalog[0].modelId;
  let query = '';
  const origins = [
    { id: 'User', label: es ? 'Usuario' : 'User' },
    { id: 'Commercial', label: es ? 'Comercial' : 'Commercial' },
    { id: 'Community', label: es ? 'Comunidad' : 'Community' },
    { id: 'Official', label: es ? 'Oficial' : 'Official' },
  ];

  const dlg = createModalDialog({
    id: `abd-new-bank-${Date.now()}`,
    badge: es ? 'BANCO' : 'BANK',
    title: lockedBrand ? `${es ? 'Nuevo Banco' : 'New Bank'} — ${lockedBrand}` : (es ? 'Nuevo Banco' : 'New Bank'),
    size: 'md', mode: 'modal', closedby: 'any', closeLabel: es ? 'Cancelar' : 'Cancel',
    onClose: () => dlg.destroy(),
  });

  const renderModels = () => {
    const q = query.trim().toLowerCase();
    const list = q ? filteredCatalog.filter((m) => `${m.brand} ${m.modelName} ${m.modelId}`.toLowerCase().includes(q)) : filteredCatalog;
    const host = dlg.body.querySelector('[data-el="nb-list"]');
    if (!host) return;
    if (!list.length) { host.innerHTML = `<div class="abd-ubm-empty">${es ? 'Sin modelos' : 'No matching models'}</div>`; return; }

    const renderRow = (m) => {
      const cap = getCapacity(m.modelId, contracts);
      const actCls = m.modelId === selectedId ? ' is-selected' : '';
      const thumb = m.modelCoverUrl ? `<img class="abd-ubm-thumb-img" src="${escAttr(m.modelCoverUrl)}" alt="${escAttr(m.modelName)}" />` : '';
      return `
        <button type="button" class="abd-ubm-nb-row${actCls}" data-nb-model="${escAttr(m.modelId)}">
          <span class="abd-ubm-bank-thumb">${thumb}</span>
          <span class="abd-ds-name">${escHtml(m.modelName)}</span>
          ${cap > 0 ? `<span class="abd-ubm-tag">${cap} ${es ? 'parches/banco' : 'patches/bank'}</span>` : ''}
        </button>`;
    };

    if (lockedBrand) {
      host.innerHTML = list.map(renderRow).join('');
      return;
    }
    const groups = new Map();
    for (const m of list) {
      const b = m.brand || 'Other';
      if (!groups.has(b)) groups.set(b, []);
      groups.get(b).push(m);
    }
    host.innerHTML = Array.from(groups.entries()).map(([brand, items]) => `
      <details class="abd-ubm-tree-brand" open>
        <summary><span class="abd-ubm-tree-brand-btn">${escHtml(brand)}</span><span class="abd-ubm-tree-cnt">${items.length}</span></summary>
        <div class="abd-ubm-nb-rows">${items.map(renderRow).join('')}</div>
      </details>`).join('');
  };

  dlg.body.innerHTML = `
    <form class="abd-ubm-form" data-el="nb-form">
      <label class="abd-ubm-field abd-ubm-field--full">
        <span>${es ? 'Buscar modelo' : 'Search Model'}</span>
        <input type="search" class="abd-ubm-input" data-el="nb-search" placeholder="${es ? 'Filtrar por nombre...' : 'Filter by name...'}" />
      </label>
      <div class="abd-ubm-field abd-ubm-field--full abd-ubm-nb-list" data-el="nb-list"></div>
      <label class="abd-ubm-field">
        <span>${es ? 'Nombre del banco' : 'Bank Name'}</span>
        <input type="text" class="abd-ubm-input" data-el="nb-name" placeholder="${es ? 'Mi Banco' : 'My Bank'}" />
      </label>
      <label class="abd-ubm-field">
        <span>${es ? 'Origen' : 'Origin'}</span>
        <select class="abd-ubm-input" data-el="nb-origin">
          ${origins.map((o) => `<option value="${escAttr(o.id)}">${escHtml(o.label)}</option>`).join('')}
        </select>
      </label>
      <div class="abd-ubm-field--full abd-ubm-pane-acts" style="justify-content:flex-end">
        <button type="button" class="abd-ubm-btn" data-act="cancel">${es ? 'Cancelar' : 'Cancel'}</button>
        <button type="submit" class="abd-ubm-btn is-primary">${es ? 'Crear' : 'Create'}</button>
      </div>
    </form>`;

  renderModels();
  dlg.body.querySelector('[data-el="nb-search"]')?.addEventListener('input', (e) => { query = e.target.value; renderModels(); });
  dlg.body.querySelector('[data-el="nb-list"]')?.addEventListener('click', (e) => {
    const row = e.target.closest?.('[data-nb-model]');
    if (!row) return;
    selectedId = row.dataset.nbModel;
    renderModels();
  });
  dlg.body.querySelector('[data-act="cancel"]')?.addEventListener('click', () => dlg.close());
  dlg.body.querySelector('[data-el="nb-form"]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const chosen = filteredCatalog.find((m) => m.modelId === selectedId) || filteredCatalog[0];
    const name = dlg.body.querySelector('[data-el="nb-name"]')?.value?.trim() || '';
    const origin = dlg.body.querySelector('[data-el="nb-origin"]')?.value || 'User';
    await onConfirm?.({ modelId: chosen.modelId, brand: chosen.brand, modelName: chosen.modelName, name, origin });
    dlg.close();
  });
  dlg.open();
  return dlg;
}

export function handleNewBankAction(view, target) {
  const { state, options } = view;
  const catalog = options.modelCatalog || [];
  if (state.activeModel !== 'all') return options.onNewBank?.({ modelId: state.activeModel });
  if (catalog.length <= 1) return target ? options.onNewBank?.(target) : options.onNewBank?.();
  return openNewBankModal({
    modelCatalog: catalog,
    contracts: options.hardwareContracts || [],
    lockedBrand: state.activeBrand !== 'all' ? state.activeBrand : '',
    locale: options.locale,
    onConfirm: (payload) => options.onNewBank?.(payload),
  });
}
