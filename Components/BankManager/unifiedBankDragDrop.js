/**
 * @file unifiedBankDragDrop.js
 * @brief Drag-and-drop preset reorder and file drop handler for UnifiedBankView.
 */

import { runRecordedSwap } from './unifiedBankToolsAction.js';

const PRESET_MIME = 'application/x-abd-preset-slot';

export function bindDragAndDrop(view) {
  const { el, options } = view;
  el.addEventListener('dragstart', (e) => {
    const row = e.target.closest?.('.abd-ubm-preset-row[draggable="true"]');
    if (!row || !e.dataTransfer) return;
    e.dataTransfer.setData(PRESET_MIME, String(row.dataset.presetIdx));
  });
  el.addEventListener('dragover', (e) => {
    const row = e.target.closest?.('.abd-ubm-preset-row[draggable="true"]');
    if (row && e.dataTransfer?.types?.includes?.(PRESET_MIME)) {
      e.preventDefault(); row.classList.add('is-drop-target'); return;
    }
    if (options.onDropFiles) { e.preventDefault(); el.querySelector('.abd-ubm-root')?.classList.add('is-dragover'); }
  });
  el.addEventListener('dragleave', (e) => {
    e.target.closest?.('.abd-ubm-preset-row')?.classList.remove('is-drop-target');
    if (!el.contains(e.relatedTarget)) el.querySelector('.abd-ubm-root')?.classList.remove('is-dragover');
  });
  el.addEventListener('drop', async (e) => {
    el.querySelectorAll('.is-drop-target').forEach((n) => n.classList.remove('is-drop-target'));
    el.querySelector('.abd-ubm-root')?.classList.remove('is-dragover');
    const srcRaw = e.dataTransfer?.getData?.(PRESET_MIME);
    const dstRow = e.target.closest?.('.abd-ubm-preset-row[draggable="true"]');
    if (srcRaw && dstRow && options.onSwapPresets) {
      e.preventDefault();
      const fromIdx = Number(srcRaw), toIdx = Number(dstRow.dataset.presetIdx);
      const bank = view.getSelectedBank();
      if (bank && !bank.isBuiltIn && fromIdx !== toIdx) await runRecordedSwap(view, bank, fromIdx, toIdx);
      return;
    }
    if (!options.onDropFiles) return;
    e.preventDefault();
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length) await options.onDropFiles(files);
  });
}
