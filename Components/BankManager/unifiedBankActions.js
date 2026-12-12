/**
 * @file unifiedBankActions.js
 * @brief Dispatch de acciones, menu contextual de presets y drag-and-drop para UnifiedBankView.
 */

import { openCoverModal } from '../CoverPopup/coverPopup.js';
import { openBankPropertiesModal } from './bankPropertiesModal.js';
import { openUnclassifiedTrayModal } from './unclassifiedTrayModal.js';
import { openPresetMenu } from './presetContextMenu.js';
import { handleNewBankAction } from './newBankModal.js';
import {
  exportPresetMid, handleUndoRedoAction, hasPresetParams, openHardwareMidiForView, openHexForPreset,
  openParamsForPreset, openToolsForBank, resolvePresetBytes, runRecordedEdit, runRecordedSwap,
} from './unifiedBankToolsAction.js';
import { bindBankShortcuts, bindSidebarSplitter, handleComparePresetAction, handleTreeToggle, openCatalogEditorForView, openDetailForPreset, openExportMenuForBank, openSpecsForView, selectBankRow } from './unifiedBankExtraActions.js';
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

export async function dispatchUnifiedBankAction(view, act, rel, presetIdx, anchorEl) {
  const { state, options, L } = view;
  const findBank = () => state.banks.find((x) => x.relPath === rel) || view.getSelectedBank();
  const findPreset = (idx) => state.presets.find((p, i) => Number(p?.index ?? i) === idx) || state.presets[idx];
  const target = view.getSelectedTarget();

  if (act === 'load-preset') return view.triggerLoadPreset(Number(presetIdx));
  if (act === 'preset-menu') {
    const idx = Number(presetIdx), preset = findPreset(idx), bank = findBank();
    const cats = Array.from(new Set(state.presets.map((p) => String(p?.category || '').trim()).filter(Boolean)));
    const presetBytes = resolvePresetBytes(view, preset, idx, bank);
    openPresetMenu({
      anchorEl, preset, slotIdx: idx, bank, existingCategories: cats,
      hasExportPreset: typeof options.onExportPreset === 'function',
      hasProConvert: typeof options.onConvertExportSyx === 'function',
      hasEditPreset: typeof options.onEditPreset === 'function',
      hasDeletePreset: typeof options.onDeletePreset === 'function',
      hasClipboard: Boolean(state.copiedSlot), hasInspectHex: Boolean(presetBytes),
      hasInspectParams: hasPresetParams(view, preset, bank), hasExportMid: Boolean(presetBytes),
      compareLabel: options.locale === 'es' ? (state.compareSlotA ? 'Comparar con A...' : 'Comparar (Marcar A)') : (state.compareSlotA ? 'Compare with A...' : 'Compare (Mark A)'),
      L,
      onExportPreset: options.onExportPreset,
      onConvertExportSyx: options.onConvertExportSyx,
      onDetails: () => openDetailForPreset(view, bank, preset, idx),
      onDelete: () => options.onDeletePreset?.(bank, idx).then(() => view.loadSelectedBankPresets().then(() => view.render())),
      onRename: (name) => name && runRecordedEdit(view, bank, idx, { name: preset?.name || '' }, { name }, `Rename -> ${name}`),
      onSetCategory: (category) => runRecordedEdit(view, bank, idx, { category: preset?.category || '' }, { category }, `Category -> ${category || 'None'}`),
      onToggleFavorite: () => options.onEditPreset?.(bank, idx, { isFavorite: !preset?.isFavorite }),
      onCopy: () => { state.copiedSlot = { preset: preset?.patchData || preset, name: preset?.name }; view.setStatus(`Copied ${preset?.name || idx}`); },
      onPaste: () => state.copiedSlot && options.onEditPreset?.(bank, idx, { pastedPatch: state.copiedSlot.preset, name: state.copiedSlot.name }),
      onInspectParams: () => openParamsForPreset(view, bank, preset, idx),
      onInspectHex: () => openHexForPreset(view, bank, preset, idx),
      onExportMid: () => exportPresetMid(view, bank, preset, idx),
      onCompare: () => handleComparePresetAction(view, bank, preset, idx),
    });
    return undefined;
  }
  if (act === 'clear-compare') { state.compareSlotA = null; view.render(); return undefined; }
  if (act === 'open-specs') return openSpecsForView(view); else if (act === 'edit-brand' || act === 'edit-model' || act === 'new-model') return openCatalogEditorForView(view, act);
  if (act === 'open-hw-midi') return openHardwareMidiForView(view); else if (act === 'toggle-brand' || act === 'toggle-model' || act === 'toggle-sidebar') return handleTreeToggle(view, act, anchorEl);
  if (act === 'undo' || act === 'redo') return handleUndoRedoAction(view, act);
  if (act === 'bank-tools') return openToolsForBank(view, findBank());
  if (act === 'send-bank') { const b = findBank(); if (b) return target ? options.onLoadBank?.(b, target) : options.onLoadBank?.(b); return undefined; }
  if (act === 'send-hw') { const b = findBank(); if (b) return target ? options.onSendToHardware?.(b, target) : options.onSendToHardware?.(b); return undefined; }
  if (act === 'fetch-hw') return target ? options.onFetchFromHardware?.(target) : options.onFetchFromHardware?.();
  if (act === 'export-bank') return openExportMenuForBank(view, findBank(), anchorEl);
  if (act === 'new-bank') return handleNewBankAction(view, target);
  if (act === 'delete-bank' && rel) {
    const b = findBank();
    if (!b || b.isBuiltIn) return undefined;
    if (state.confirmDeleteRel !== rel) { state.confirmDeleteRel = rel; view.render(); return undefined; }
    state.confirmDeleteRel = '';
    return options.onDeleteBank?.(b);
  }
  if (act === 'fav' && rel) {
    if (state.favorites.has(rel)) state.favorites.delete(rel); else state.favorites.add(rel);
    options.onToggleFavorite?.(rel, state.favorites.has(rel)); view.render(); return undefined;
  }
  if (act === 'toggle-fav-banks') { state.favBanksOnly = !state.favBanksOnly; view.render(); return undefined; }
  if (act === 'toggle-fav-presets') { state.favPresetsOnly = !state.favPresetsOnly; view.render(); return undefined; }
  if (act === 'fav-preset') {
    const idx = Number(presetIdx), preset = findPreset(idx), bank = findBank();
    if (!bank) return undefined;
    const key = `${bank.relPath}::${idx}`;
    const nextFav = !(preset?.isFavorite || state.presetFavorites.has(key));
    if (nextFav) state.presetFavorites.add(key); else state.presetFavorites.delete(key);
    if (preset) preset.isFavorite = nextFav;
    options.onTogglePresetFavorite?.(bank, idx, nextFav);
    if (!bank.isBuiltIn && typeof options.onEditPreset === 'function') await options.onEditPreset(bank, idx, { isFavorite: nextFav });
    view.render(); return undefined;
  }
  if (act === 'zoom-cover' && rel) {
    const b = findBank();
    const coverUrl = b?.coverDataUrl || b?.libraryCoverDataUrl || options.modelCoverUrl || '';
    if (coverUrl) openCoverModal({ title: b?.name || L.title, subtitle: b?.author || b?.libraryName || '', description: b?.description || '', coverUrl });
    return undefined;
  }
  if (act === 'props' && rel) {
    const bank = findBank();
    if (bank && !bank.isBuiltIn) openBankPropertiesModal({
      bank, models: options.models || [], lockModel: Boolean(options.lockModel), existingBanks: state.banks,
      libraries: Array.from(new Set(state.banks.map((x) => x.libraryName).filter(Boolean))),
      recentTags: Array.from(new Set(state.banks.flatMap((x) => x.tags || []))),
      locale: options.locale, encodeCover: options.encodeCover,
      onSave: (payload, tgt) => options.onSaveProperties?.(payload, tgt), onDownloadSource: options.onDownloadBankSource ? (fn, tgt) => options.onDownloadBankSource(tgt, fn) : null, onRestoreOriginal: options.onRestoreBankOriginal ? (tgt) => options.onRestoreBankOriginal(tgt) : null,
    });
    return undefined;
  }
  if (act === 'open-unclassified') return openUnclassifiedTrayModal({ items: state.unclassified, models: options.models || [], locale: options.locale, onClassify: (item, meta) => options.onClassifyUnclassified?.(item, meta) });
  if (act === 'toggle-all-models') { state.showAllModels = !state.showAllModels; view.render(); return undefined; }
  if (act === 'open-settings') return (options.onOpenSettings || options.onPickFolder)?.();
  if (act === 'open-backup') return options.onOpenBackup?.();
  if (act === 'refresh') { await options.onRefresh?.(); return view.refreshHardwareStatus(); }
  if (act === 'pick-folder') return options.onPickFolder?.(); else if (act === 'import') return options.onImport?.();
  if (act === 'save') return target ? options.onSaveBank?.(target) : options.onSaveBank?.();
  if (act === 'organize') return options.onOrganize?.(state.banks.filter((b) => b.outOfPlace));
  return undefined;
}

export function bindUnifiedBankEvents(view) {
  const { el, state, options } = view;
  el.addEventListener('change', (e) => {
    if (e.target.matches?.('[data-el="hw-target"]')) {
      state.selectedTargetId = e.target.value; options.onTargetChange?.(view.getSelectedTarget()); view.render(); return;
    }
    options.onToolbarChange?.(e.target, el);
  });
  el.addEventListener('input', (e) => {
    if (e.target.matches?.('[data-el="search"]')) { state.searchQuery = e.target.value; view.render(); } else if (e.target.matches?.('[data-el="preset-search"]')) { state.presetSearchQuery = e.target.value; view.render(); }
  });
  bindDragAndDrop(view); bindSidebarSplitter(view); view._cleanupShortcuts = bindBankShortcuts(view);
  el.addEventListener('dblclick', (e) => {
    const presetRow = e.target.closest?.('.abd-ubm-preset-row');
    if (presetRow) { view.triggerLoadPreset(Number(presetRow.dataset.presetIdx)); return; }
    const bankRow = e.target.closest?.('.abd-ubm-bank-row');
    if (bankRow) {
      const bank = state.banks.find((b) => b.relPath === bankRow.dataset.rel), target = view.getSelectedTarget();
      if (bank) { if (target) options.onLoadBank?.(bank, target); else options.onLoadBank?.(bank); }
    }
  });
  el.addEventListener('click', async (e) => {
    const actEl = e.target.closest?.('[data-act]');
    if (actEl) { await dispatchUnifiedBankAction(view, actEl.dataset.act, actEl.dataset.rel, actEl.dataset.presetIdx, actEl); return; }
    const brandBtn = e.target.closest?.('[data-brand]');
    if (brandBtn) { state.activeBrand = brandBtn.dataset.brand; state.activeModel = 'all'; if (options.useTreeView) state.selectedBankRel = ''; view.render(); return; }
    const modelBtn = e.target.closest?.('[data-model-filter]');
    if (modelBtn) { state.activeModel = state.activeModel === modelBtn.dataset.modelFilter ? 'all' : modelBtn.dataset.modelFilter; if (state.activeModel !== 'all' && modelBtn.dataset.modelBrand) state.activeBrand = modelBtn.dataset.modelBrand; if (options.useTreeView) state.selectedBankRel = ''; view.render(); return; }
    const modelCard = e.target.closest?.('.abd-ubm-model-card');
    if (modelCard) { state.activeModel = modelCard.dataset.modelCard; state.selectedBankRel = ''; view.render(); return; }
    const originBtn = e.target.closest?.('[data-origin]');
    if (originBtn) { state.activeOrigin = originBtn.dataset.origin; state.favBanksOnly = false; view.render(); return; }
    const catBtn = e.target.closest?.('[data-cat]');
    if (catBtn) { state.activeCategory = catBtn.dataset.cat; state.favPresetsOnly = false; view.render(); return; }
    const tagBtn = e.target.closest?.('[data-tag]');
    if (tagBtn) {
      const tag = tagBtn.dataset.tag;
      state.selectedTags = state.selectedTags.includes(tag) ? state.selectedTags.filter((t) => t !== tag) : [...state.selectedTags, tag];
      view.render(); return;
    }
    const capBtn = e.target.closest?.('[data-cap]');
    if (capBtn) { options.onCapabilityAction?.(capBtn.dataset.cap); return; }
    const bankRow = e.target.closest?.('.abd-ubm-bank-row, .abd-ubm-bank-card');
    if (bankRow && bankRow.dataset.rel !== state.selectedBankRel) await selectBankRow(view, bankRow.dataset.rel);
  });
}
