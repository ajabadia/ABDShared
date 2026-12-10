/**
 * @file liveSysExEditor.js
 * @brief Controlador de edicion inline de bytes en la rejilla SysEx.
 * Strictly < 150 lines. 0 #hex/rgb literals.
 */

import { describeSysExByte, toHexByte } from './liveSysExCodec.js';

export function createByteEditorController(inspector) {
  let editing = null;

  function markInvalid(state) {
    if (!state?.input) return;
    state.input.classList.add('sysex-byte__editor--invalid');
    state.input.focus();
    state.input.select();
  }

  function cancel() {
    if (!editing) return false;
    const state = editing;
    editing = null;
    state.cell.classList.remove('sysex-byte--editing');
    state.cell.textContent = toHexByte(state.original);
    return true;
  }

  function commit() {
    if (!editing) return false;
    const state = editing;
    const raw = state.input.value.trim();
    if (!/^[0-9a-fA-F]{1,2}$/.test(raw)) {
      inspector.showFeedback('Byte rechazado: escribe dos dígitos hex (00-7F)');
      markInvalid(state);
      return false;
    }
    const parsed = parseInt(raw, 16);
    editing = null;
    const result = inspector.setByte(state.index, parsed);
    if (!result.ok) {
      editing = state;
      markInvalid(state);
      return false;
    }
    return true;
  }

  function begin(cell, index) {
    if (!cell || typeof document === 'undefined') return false;
    const meta = inspector.getByteMeta(index);
    if (!meta.editable) return false;
    cancel();

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'sysex-byte__editor';
    input.maxLength = 2;
    input.value = toHexByte(meta.value);
    input.spellcheck = false;
    input.setAttribute('inputmode', 'text');
    input.setAttribute('aria-label', `Valor hexadecimal para el byte ${index} (00-7F)`);

    cell.textContent = '';
    cell.appendChild(input);
    cell.classList.add('sysex-byte--editing');

    editing = { input, cell, index, original: meta.value };

    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        commit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
    });

    input.addEventListener('blur', () => {
      if (editing && editing.input === input) cancel();
    });

    input.focus();
    input.select();
    return true;
  }

  function updateFooterDescription(byteIdx) {
    if (!inspector.infoTextEl || byteIdx < 0 || byteIdx >= inspector.buffer.length) return;
    const val = inspector.buffer[byteIdx];
    const meta = inspector.getByteMeta(byteIdx);
    const desc = describeSysExByte(byteIdx, val, inspector.buffer, meta, inspector.options.describeByte);
    inspector.infoTextEl.textContent = desc.footer;
  }

  function bindGridEvents(bodyEl) {
    if (!bodyEl) return;
    bodyEl.addEventListener('click', (e) => {
      const cell = e.target.closest ? e.target.closest('.sysex-byte') : null;
      if (cell?.dataset?.offset !== undefined) updateFooterDescription(Number(cell.dataset.offset));
      if (editing || !cell || !cell.classList.contains('sysex-byte--editable')) return;
      begin(cell, Number(cell.dataset.offset));
    });
    bodyEl.addEventListener('keydown', (e) => {
      if (editing || (e.key !== 'Enter' && e.key !== 'F2')) return;
      const cell = e.target.closest ? e.target.closest('.sysex-byte--editable') : null;
      if (!cell) return;
      e.preventDefault();
      begin(cell, Number(cell.dataset.offset));
    });
    bodyEl.addEventListener('pointerover', (e) => {
      const cell = e.target.closest ? e.target.closest('.sysex-byte') : null;
      if (cell?.dataset?.offset !== undefined) updateFooterDescription(Number(cell.dataset.offset));
    });
  }

  return {
    isEditing: () => Boolean(editing),
    cancel,
    bindGridEvents,
  };
}
