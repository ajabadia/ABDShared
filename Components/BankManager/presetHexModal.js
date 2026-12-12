/**
 * @file presetHexModal.js
 * @brief Visor/Editor Hexadecimal editable con analizador de cabecera SysEx y exportacion .mid.
 */

import { escHtml } from '../../Utils/escape.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { byteCount, spacedHex } from '../../Code/BankManager/Core/hexDump.js';
import { analyzeSysexHeader } from '../../Code/BankManager/Core/sysexAnalyzer.js';
import { encodeSysexToSmf } from '../../Code/BankManager/Core/midiSmfExport.js';

const toHex = (b) => b.toString(16).padStart(2, '0').toUpperCase();

function downloadMid(filename, bytes) {
  const smf = encodeSysexToSmf(bytes);
  const url = URL.createObjectURL(new Blob([smf], { type: 'audio/midi' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderHeaderChips(info, modSize, L) {
  const chips = [
    info.isSysex ? L.validSysex : L.rawData,
    `${info.byteLength} ${L.bytesLabel}`,
    info.manufacturerName,
    info.matchedDisplayName,
    info.deviceId !== null ? `Dev ${toHex(info.deviceId)}` : '',
    info.commandByte !== null ? `Cmd ${toHex(info.commandByte)}` : '',
    info.invalidOffsets.length ? `${info.invalidOffsets.length} ${L.invalidMidiBytes}` : '',
    modSize ? `${modSize} ${L.modifiedBytes}` : '',
  ].filter(Boolean);
  return chips.map((c) => `<span class="abd-ubm-tag">${escHtml(c)}</span>`).join('');
}

function renderHexRows(working, modified, badSet, canEdit) {
  const rows = [];
  for (let start = 0; start < working.length; start += 16) {
    const off = start.toString(16).toUpperCase().padStart(8, '0');
    let cells = '';
    let ascii = '';
    for (let i = 0; i < 16 && start + i < working.length; i += 1) {
      const idx = start + i;
      const b = working[idx];
      const cls = `abd-ubm-hex-cell${i === 7 ? ' is-mid-gap' : ''}${modified.has(idx) ? ' is-mod' : ''}${badSet.has(idx) ? ' is-bad' : ''}`;
      const editAttr = canEdit ? ' contenteditable="true" spellcheck="false"' : '';
      cells += `<span class="${cls}" data-offset="${idx}"${editAttr}>${toHex(b)}</span>`;
      ascii += b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.';
    }
    rows.push(`<div class="abd-ubm-hex-row"><span class="abd-ubm-hex-off">${off}</span><span class="abd-ubm-hex-bytes">${cells}</span><span class="abd-ubm-hex-ascii">|${escHtml(ascii)}|</span></div>`);
  }
  return rows.join('');
}

export function openPresetHexModal({ preset, slotIdx = 0, bank, bytes, contracts = [], canEdit = false, onSaveBytes = null, L }) {
  const orig = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const label = preset?.slotLabel || String(slotIdx + 1).padStart(3, '0');
  const titleName = preset?.name || `Patch ${slotIdx + 1}`;
  const dlg = createModalDialog({
    id: `abd-preset-hex-${Date.now()}`, badge: 'HEX', size: 'lg', mode: 'modal', closedby: 'any',
    title: `${L.hexTitle}: ${label} ${titleName}`, closeLabel: L.close, onClose: () => dlg.destroy(),
  });

  if (!byteCount(orig)) {
    dlg.body.innerHTML = `<div class="abd-ubm-empty">${escHtml(L.noHexBytes)}</div>`;
    dlg.open();
    return dlg;
  }

  const working = new Uint8Array(orig);
  const modified = new Set();

  const render = (statusMsg = '') => {
    const info = analyzeSysexHeader(working, contracts);
    const badSet = new Set(info.invalidOffsets);
    const editBtns = canEdit
      ? `<button type="button" class="abd-ubm-btn" data-act="paste-hex">${escHtml(L.pasteHex)}</button>`
        + `<button type="button" class="abd-ubm-btn" data-act="revert-hex"${modified.size ? '' : ' disabled'}>${escHtml(L.revertHex)}</button>`
        + `<button type="button" class="abd-ubm-btn is-primary" data-act="save-hex"${modified.size ? '' : ' disabled'}>${escHtml(L.saveHex)}</button>`
      : '';
    dlg.body.innerHTML = `
      <div class="abd-ubm-field">
        <div class="abd-ubm-ficha">
          <div class="abd-ubm-ficha-meta">
            <strong>${escHtml(bank?.name || '')} · ${escHtml(label)}</strong>
            <div class="abd-ubm-ficha-tags">${renderHeaderChips(info, modified.size, L)}</div>
          </div>
          <div class="abd-ubm-pane-acts">
            <button type="button" class="abd-ubm-btn" data-act="select-all-hex">Select all</button>
            <button type="button" class="abd-ubm-btn" data-act="copy-hex">${escHtml(L.copyHex)}</button>
            <button type="button" class="abd-ubm-btn" data-act="export-mid">${escHtml(L.exportMid)}</button>
            ${editBtns}
          </div>
        </div>
        <div class="abd-ubm-hex-grid">${renderHexRows(working, modified, badSet, canEdit)}</div>
        <div class="abd-ubm-status" data-el="hex-status">${escHtml(statusMsg)}</div>
      </div>`;
  };

  dlg.body.addEventListener('click', async (ev) => {
    const act = ev.target.closest?.('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'select-all-hex') {
      const grid = dlg.body.querySelector('.abd-ubm-hex-grid');
      if (grid && typeof window !== 'undefined' && window.getSelection) window.getSelection().selectAllChildren(grid);
    } else if (act === 'copy-hex') {
      const sp = spacedHex(working);
      try { await navigator.clipboard?.writeText(sp); render(L.copiedHex); } catch { render(sp.slice(0, 80)); }
    } else if (act === 'export-mid') {
      const slug = `${label}_${String(titleName).replace(/[^a-zA-Z0-9_-]+/g, '_')}`;
      downloadMid(`${slug}.mid`, working);
    } else if (act === 'revert-hex') {
      working.set(orig); modified.clear(); render('');
    } else if (act === 'paste-hex') {
      try {
        const cleaned = (await navigator.clipboard?.readText())?.replace(/[^0-9a-fA-F]/g, '') || '';
        for (let i = 0; i + 1 < cleaned.length && i / 2 < working.length; i += 2) {
          const val = parseInt(cleaned.slice(i, i + 2), 16) & 0x7f;
          const idx = i / 2;
          if (val !== working[idx]) { working[idx] = val; modified.add(idx); }
        }
        render('');
      } catch { /* ignore clipboard failure */ }
    } else if (act === 'save-hex' && onSaveBytes) {
      await onSaveBytes(new Uint8Array(working));
      orig.set(working); modified.clear();
      render(L.hexSaved);
    }
  });

  if (canEdit) {
    dlg.body.addEventListener('focusout', (ev) => {
      const cell = ev.target.closest?.('[data-offset]');
      if (!cell) return;
      const idx = Number(cell.dataset.offset);
      const val = parseInt(cell.textContent.trim(), 16);
      if (Number.isNaN(val) || val < 0 || val > 255) { cell.textContent = toHex(working[idx]); return; }
      if (val !== working[idx]) { working[idx] = val; if (val === orig[idx]) modified.delete(idx); else modified.add(idx); render(''); }
      else cell.textContent = toHex(val);
    });
    dlg.body.addEventListener('keydown', (ev) => {
      const cell = ev.target.closest?.('[data-offset]');
      if (!cell) return;
      const idx = Number(cell.dataset.offset);
      const jump = { ArrowRight: idx + 1, ArrowLeft: idx - 1, ArrowDown: idx + 16, ArrowUp: idx - 16, Tab: ev.shiftKey ? idx - 1 : idx + 1 };
      if (ev.key === 'Enter') { ev.preventDefault(); cell.blur(); return; }
      if (ev.key in jump) {
        ev.preventDefault();
        dlg.body.querySelector(`[data-offset="${jump[ev.key]}"]`)?.focus();
      }
    });
  }

  render('');
  dlg.open();
  return dlg;
}
