/**
 * @file bankShortcuts.js
 * @brief Atajos de teclado globales, ayuda interactiva (?) y pegado Hex (Ctrl+V) para UnifiedBankView.
 */

import { escHtml } from '../../Utils/escape.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { handleUndoRedoAction, openHardwareMidiForView } from './unifiedBankToolsAction.js';
import { openDetailForPreset, openExportMenuForBank } from './unifiedBankExtraActions.js';

const SHORTCUTS = {
  en: [
    ['Ctrl + F', 'Focus preset/bank search'],
    ['Ctrl + I', 'Import / Drop files'],
    ['Ctrl + E', 'Export selected bank'],
    ['Ctrl + M', 'Open MIDI Hardware panel'],
    ['Ctrl + V', 'Paste SysEx hex (to Hex editor or import as .syx)'],
    ['Ctrl + Z / Ctrl + Y', 'Undo / Redo preset edit'],
    ['Up / Down', 'Select previous / next visible preset'],
    ['Enter', 'Open selected preset details'],
    ['Delete', 'Delete selected preset (press twice to confirm)'],
    ['Esc', 'Close menus or clear selection'],
    ['?', 'Show keyboard shortcuts'],
  ],
  es: [
    ['Ctrl + F', 'Enfocar búsqueda de presets / bancos'],
    ['Ctrl + I', 'Importar archivos'],
    ['Ctrl + E', 'Exportar banco seleccionado'],
    ['Ctrl + M', 'Abrir panel MIDI Hardware'],
    ['Ctrl + V', 'Pegar Hex (en editor Hex o importar como .syx)'],
    ['Ctrl + Z / Ctrl + Y', 'Deshacer / Rehacer edición de preset'],
    ['↑ / ↓', 'Seleccionar preset anterior / siguiente'],
    ['Enter', 'Abrir detalle del preset seleccionado'],
    ['Supr', 'Borrar preset seleccionado (pulsar 2 veces)'],
    ['Esc', 'Cerrar menús o limpiar selección'],
    ['?', 'Mostrar esta ayuda de atajos'],
  ],
};

/**
 * Parsea un bloque de texto hexadecimal (con espacios, comas, saltos o prefijos 0x) en bytes SysEx/binarios.
 * @param {string} text
 * @returns {Uint8Array|null}
 */
export function parseClipboardHexBytes(text) {
  if (typeof text !== 'string') return null;
  const trimmed = text.trim();
  if (!trimmed) return null;
  // Requerir que todo el texto sean tokens hexadecimales separados o continuos, nunca texto libre
  const tokens = trimmed.replace(/0x/gi, ' ').split(/[\s,;:-]+/).filter(Boolean);
  if (!tokens.length || !tokens.every((t) => /^[0-9a-fA-F]+$/.test(t) && t.length % 2 === 0)) return null;
  const hex = tokens.join('');
  if (hex.length < 4 || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16) & 0xff;
  const looksSysex = out[0] === 0xf0 && out[out.length - 1] === 0xf7;
  return looksSysex || out.length >= 4 ? out : null;
}

export function openBankShortcutsModal({ locale = 'en' } = {}) {
  const isEs = locale === 'es';
  const rows = (isEs ? SHORTCUTS.es : SHORTCUTS.en).map(([keys, desc]) =>
    `<div class="abd-ubm-preset-row"><span class="abd-ubm-tag">${escHtml(keys)}</span><span class="abd-ds-name">${escHtml(desc)}</span></div>`,
  ).join('');
  const dlg = createModalDialog({
    id: `abd-bank-shortcuts-${Date.now()}`, badge: 'KEYS', size: 'md', mode: 'modal', closedby: 'any',
    title: isEs ? 'Atajos de teclado' : 'Keyboard Shortcuts', closeLabel: isEs ? 'Cerrar' : 'Close',
    onClose: () => dlg.destroy(),
  });
  dlg.body.innerHTML = `<div class="abd-ubm-field" style="gap:6px">${rows}</div>`;
  dlg.open();
  return dlg;
}

async function handleClipboardPasteHex(view) {
  const txt = await navigator.clipboard?.readText?.().catch(() => '');
  const bytes = parseClipboardHexBytes(txt);
  if (!bytes || typeof view.options.onDropFiles !== 'function') {
    view.setStatus(view.options.locale === 'es' ? 'Portapapeles sin Hex SysEx válido' : 'Clipboard has no valid Hex bytes');
    return;
  }
  const name = `clipboard_${Date.now()}.syx`;
  const fileObj = typeof File === 'function'
    ? new File([bytes], name, { type: 'application/octet-stream' })
    : { name, arrayBuffer: async () => bytes.slice().buffer };
  await view.options.onDropFiles([fileObj]);
  view.setStatus(view.options.locale === 'es' ? `Hex pegado (${bytes.length} B)` : `Pasted Hex (${bytes.length} B)`);
}

function stepVisiblePreset(view, dir) {
  const rows = Array.from(view.el.querySelectorAll('.abd-ubm-preset-row')).map((n) => Number(n.dataset.presetIdx)).filter(Number.isFinite);
  if (!rows.length) return;
  const cur = rows.indexOf(view.state.selectedPresetIndex);
  const nextPos = cur < 0 ? (dir > 0 ? 0 : rows.length - 1) : Math.max(0, Math.min(rows.length - 1, cur + dir));
  view.state.selectedPresetIndex = rows[nextPos];
  view.state.confirmDeletePresetIdx = -1;
  view.render();
  view.el.querySelector('.abd-ubm-preset-row.is-selected')?.scrollIntoView?.({ block: 'nearest' });
}

export function bindBankShortcuts(view) {
  const onKeyDown = async (e) => {
    if (!view.el.isConnected) return;
    const tag = e.target?.tagName;
    const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable;
    if (e.key === 'Escape' && isInput) { e.target.blur?.(); return; }
    if (isInput) return;

    const openDlgs = Array.from(document.querySelectorAll('dialog[open]'));
    const topDlg = openDlgs[openDlgs.length - 1] || null;
    const ownDlg = view.el.closest?.('dialog[open]') || null;
    const ctrl = e.ctrlKey || e.metaKey;
    const key = String(e.key || '').toLowerCase();

    if (topDlg && topDlg !== ownDlg) {
      if (ctrl && key === 'v' && topDlg.id?.startsWith('abd-preset-hex-')) {
        topDlg.querySelector('[data-act="paste-hex"]')?.click?.();
      }
      return;
    }

    if (ctrl && key === 'f') {
      e.preventDefault();
      (view.el.querySelector('[data-el="preset-search"]') || view.el.querySelector('[data-el="search"]'))?.focus?.();
    } else if (ctrl && key === 'z' && !e.shiftKey) {
      e.preventDefault(); await handleUndoRedoAction(view, 'undo');
    } else if (ctrl && (key === 'y' || (key === 'z' && e.shiftKey))) {
      e.preventDefault(); await handleUndoRedoAction(view, 'redo');
    } else if (ctrl && key === 'i') {
      e.preventDefault(); view.options.onImport?.();
    } else if (ctrl && key === 'e') {
      const bank = view.getSelectedBank();
      if (bank) { e.preventDefault(); openExportMenuForBank(view, bank, view.el.querySelector('[data-act="export-bank"]')); }
    } else if (ctrl && key === 'm') {
      e.preventDefault(); openHardwareMidiForView(view);
    } else if (ctrl && key === 'v') {
      e.preventDefault(); await handleClipboardPasteHex(view);
    } else if (!ctrl && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault(); stepVisiblePreset(view, e.key === 'ArrowDown' ? 1 : -1);
    } else if (!ctrl && e.key === 'Enter') {
      const bank = view.getSelectedBank(), idx = view.state.selectedPresetIndex;
      const preset = view.state.presets.find((p, i) => Number(p?.index ?? i) === idx) || view.state.presets[idx];
      if (bank && preset) { e.preventDefault(); openDetailForPreset(view, bank, preset, idx); }
    } else if (!ctrl && e.key === 'Delete') {
      const bank = view.getSelectedBank(), idx = view.state.selectedPresetIndex;
      if (!bank || bank.isBuiltIn || idx < 0 || typeof view.options.onDeletePreset !== 'function') return;
      e.preventDefault();
      if (view.state.confirmDeletePresetIdx !== idx) {
        view.state.confirmDeletePresetIdx = idx;
        view.setStatus(view.options.locale === 'es' ? 'Pulsa Supr de nuevo para borrar el preset' : 'Press Delete again to delete preset');
      } else {
        view.state.confirmDeletePresetIdx = -1;
        await view.options.onDeletePreset(bank, idx);
        await view.loadSelectedBankPresets(); view.render();
      }
    } else if (!ctrl && e.key === 'Escape') {
      document.querySelectorAll('.abd-ubm-menu').forEach((n) => n.remove());
      const hadCmp = Boolean(view.state.compareSlotA);
      view.state.confirmDeleteRel = ''; view.state.confirmDeletePresetIdx = -1; view.state.compareSlotA = null;
      if (hadCmp || view.state.selectedPresetIndex >= 0) { view.state.selectedPresetIndex = -1; view.render(); }
    } else if (!ctrl && e.key === '?') {
      e.preventDefault(); openBankShortcutsModal({ locale: view.options.locale });
    }
  };
  document.addEventListener('keydown', onKeyDown);
  return () => document.removeEventListener('keydown', onKeyDown);
}
