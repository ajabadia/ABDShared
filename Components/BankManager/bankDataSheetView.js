/**
 * ABDShared — Components/BankManager/bankDataSheetView.js
 * Visual DataSheet matrix for bank slot manipulation (64/128 slots).
 * Supports slot navigation, inline renaming, auditioning, copy/paste and drag-drop reordering.
 * Strict line limit: < 250 lines.
 */

import { getBankCategoryLabel } from '../bank/bankCategories.js';

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class BankDataSheetView {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.modelId = options.modelId || 'generic';
    this.slotCapacity = Number(options.slotCapacity) || 64;
    this.slotPrefix = options.slotPrefix || '';
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.patches = Array.isArray(options.patches) ? [...options.patches] : [];
    this.selectedIndex = options.selectedIndex ?? 0;
    this.clipboardPatch = null;

    this.el = document.createElement('div');
    this.el.className = 'abd-bank-datasheet';
    this.render();
    this.container.appendChild(this.el);
    this.bindEvents();
  }

  setPatches(patches) {
    this.patches = Array.isArray(patches) ? [...patches] : [];
    this.render();
  }

  getSlotLabel(index) {
    if (typeof this.options.formatSlotLabel === 'function') {
      return this.options.formatSlotLabel(index);
    }
    // Default MS2000 style (A11..B88) if 128 slots and prefix is 'ms2000'
    if (this.modelId === 'korg-ms2000' || this.slotPrefix === 'ms2000') {
      const bank = index < 64 ? 'A' : 'B';
      const offset = index % 64;
      const group = Math.floor(offset / 8) + 1;
      const slot = (offset % 8) + 1;
      return `${bank}${group}${slot}`;
    }
    return String(index + 1).padStart(2, '0');
  }

  render() {
    const es = this.locale === 'es';
    const slots = [];
    for (let i = 0; i < this.slotCapacity; i++) {
      const p = this.patches[i] || null;
      const name = p?.name || (es ? '(Vacío)' : '(Empty)');
      const catId = typeof p?.categoryId === 'number' ? p.categoryId : 0;
      const catLabel = getBankCategoryLabel(catId, this.locale);
      const isSelected = i === this.selectedIndex;
      const label = this.getSlotLabel(i);

      slots.push(`
        <div class="abd-ds-row${isSelected ? ' is-selected' : ''}${!p ? ' is-empty' : ''}" data-slot-idx="${i}" draggable="true">
          <span class="abd-ds-num">${escHtml(label)}</span>
          <span class="abd-ds-name" data-act="rename" title="${es ? 'Doble clic para renombrar' : 'Double click to rename'}">${escHtml(name)}</span>
          <span class="abd-ds-cat cat-${catId}" title="${escHtml(catLabel)}">${escHtml(catLabel)}</span>
          <div class="abd-ds-actions">
            <button type="button" class="abd-ds-btn" data-act="load" title="${es ? 'Cargar slot' : 'Load slot'}">${es ? 'Cargar' : 'Load'}</button>
            <button type="button" class="abd-ds-btn" data-act="copy" title="${es ? 'Copiar slot' : 'Copy slot'}">${es ? 'Copiar' : 'Copy'}</button>
            <button type="button" class="abd-ds-btn" data-act="paste" title="${es ? 'Pegar slot' : 'Paste slot'}" ${!this.clipboardPatch ? 'disabled' : ''}>${es ? 'Pegar' : 'Paste'}</button>
          </div>
        </div>
      `);
    }

    this.el.innerHTML = `
      <div class="abd-ds-toolbar">
        <span class="abd-ds-count">${this.patches.filter(Boolean).length} / ${this.slotCapacity} ${es ? 'Slots Ocupados' : 'Slots Filled'}</span>
        <div class="abd-ds-toolbar-right">
          <button type="button" class="abd-ds-tool-btn" data-act="clear-all">${es ? 'Limpiar Todo' : 'Clear All'}</button>
          <button type="button" class="abd-ds-tool-btn" data-act="sort-name">${es ? 'Ordenar A-Z' : 'Sort A-Z'}</button>
        </div>
      </div>
      <div class="abd-ds-grid">
        ${slots.join('')}
      </div>
    `;
  }

  bindEvents() {
    this.el.addEventListener('click', (e) => {
      const row = e.target.closest?.('[data-slot-idx]');
      if (!row) return;
      const idx = Number(row.dataset.slotIdx);
      const act = e.target.closest?.('[data-act]')?.dataset.act;

      if (act === 'load') {
        e.stopPropagation();
        this.options.onSelect?.(this.patches[idx], idx);
      } else if (act === 'audition') {
        e.stopPropagation();
        this.options.onAudition?.(this.patches[idx], idx);
      } else if (act === 'copy') {
        e.stopPropagation();
        if (this.patches[idx]) {
          this.clipboardPatch = JSON.parse(JSON.stringify(this.patches[idx]));
          this.render();
        }
      } else if (act === 'paste') {
        e.stopPropagation();
        if (this.clipboardPatch) {
          this.patches[idx] = JSON.parse(JSON.stringify(this.clipboardPatch));
          this.options.onChange?.(this.patches);
          this.render();
        }
      } else {
        this.selectSlot(idx);
      }
    });

    this.el.addEventListener('dblclick', (e) => {
      const nameEl = e.target.closest?.('.abd-ds-name');
      const row = e.target.closest?.('[data-slot-idx]');
      if (!nameEl || !row) return;
      const idx = Number(row.dataset.slotIdx);
      this.beginRename(nameEl, idx);
    });

    // Drag and Drop reordering
    let draggedIdx = -1;
    this.el.addEventListener('dragstart', (e) => {
      const row = e.target.closest?.('[data-slot-idx]');
      if (row) {
        draggedIdx = Number(row.dataset.slotIdx);
        e.dataTransfer.effectAllowed = 'move';
        row.classList.add('is-dragging');
      }
    });

    this.el.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    });

    this.el.addEventListener('drop', (e) => {
      e.preventDefault();
      const targetRow = e.target.closest?.('[data-slot-idx]');
      if (targetRow && draggedIdx >= 0) {
        const dropIdx = Number(targetRow.dataset.slotIdx);
        if (dropIdx !== draggedIdx) {
          const temp = this.patches[draggedIdx];
          this.patches[draggedIdx] = this.patches[dropIdx];
          this.patches[dropIdx] = temp;
          this.selectedIndex = dropIdx;
          this.options.onChange?.(this.patches);
          this.render();
        }
      }
      this.el.querySelectorAll('.is-dragging').forEach((r) => r.classList.remove('is-dragging'));
      draggedIdx = -1;
    });

    this.el.addEventListener('dragend', () => {
      this.el.querySelectorAll('.is-dragging').forEach((r) => r.classList.remove('is-dragging'));
      draggedIdx = -1;
    });
  }

  selectSlot(index) {
    this.selectedIndex = index;
    this.el.querySelectorAll('.abd-ds-row').forEach((r, i) => {
      r.classList.toggle('is-selected', i === index);
    });
    this.options.onSelect?.(this.patches[index], index);
  }

  beginRename(element, index) {
    const currentName = this.patches[index]?.name || '';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'abd-ds-name-input';
    input.value = currentName;
    element.replaceWith(input);
    input.focus();
    input.select();

    const finish = () => {
      const newName = input.value.trim() || currentName || 'Untitled';
      if (!this.patches[index]) {
        this.patches[index] = { name: newName, categoryId: 0 };
      } else {
        this.patches[index].name = newName;
      }
      this.options.onChange?.(this.patches);
      this.render();
    };

    input.addEventListener('blur', finish, { once: true });
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); input.blur(); }
      else if (ev.key === 'Escape') { input.value = currentName; input.blur(); }
    });
  }

  destroy() {
    this.el.remove();
  }
}
