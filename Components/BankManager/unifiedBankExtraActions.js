/**
 * @file unifiedBankExtraActions.js
 * @brief Acciones adicionales (Specs hardware, Detalle/Borrado de Preset, Menú de Descargables) para UnifiedBankView.
 */

import { openBankExportMenu } from './bankExportMenu.js';
import { openBrandModelModal } from './brandModelModal.js';
import { openHardwareSpecsModal } from './hardwareSpecsModal.js';
import { openPresetDetailModal } from './presetDetailModal.js';
import { bindSidebarSplitter } from './sidebarSplitter.js';
import { bindBankShortcuts, openBankShortcutsModal } from './bankShortcuts.js';
import { openPresetCompareModal } from './presetCompareModal.js';
import { getContractParameterSchema } from '../../Code/BankManager/Core/contractParameterCodec.js';
import { hasPresetParams, openHexForPreset, openParamsForPreset, resolvePresetBytes, runRecordedEdit } from './unifiedBankToolsAction.js';

export { bindSidebarSplitter, bindBankShortcuts, openBankShortcutsModal };

export function openCatalogEditorForView(view, act) {
  const { state, options } = view;
  const catalog = options.modelCatalog || [];
  const brands = Array.from(new Set(catalog.map((m) => m.brand).filter(Boolean)));
  if (act === 'edit-brand' && state.activeBrand && state.activeBrand !== 'all') {
    const sample = catalog.find((m) => m.brand === state.activeBrand) || null;
    return openBrandModelModal({
      mode: 'edit-brand', brand: state.activeBrand, model: sample, brands, existingBanks: state.banks,
      locale: options.locale, encodeCover: options.encodeCover, onSave: (p) => options.onSaveBrandMeta?.(p),
    });
  }
  if (act === 'edit-model' && state.activeModel && state.activeModel !== 'all') {
    const model = catalog.find((m) => m.modelId === state.activeModel) || { modelId: state.activeModel, modelName: state.activeModel, brand: state.activeBrand };
    const contract = (options.hardwareContracts || []).find((c) => c?.modelId === model.modelId) || null;
    return openBrandModelModal({
      mode: 'edit-model', brand: model.brand, model, contract, brands, existingBanks: state.banks,
      locale: options.locale, encodeCover: options.encodeCover, onSave: (p) => options.onSaveModelMeta?.(p),
    });
  }
  return openBrandModelModal({
    mode: 'new-model', brand: state.activeBrand !== 'all' ? state.activeBrand : '', brands, existingBanks: state.banks,
    locale: options.locale, encodeCover: options.encodeCover, onSave: (p) => options.onSaveModelMeta?.(p),
  });
}

function mergeHardwareSpecs(base = {}, override = {}) {
  const out = { ...(base || {}) };
  for (const [k, v] of Object.entries(override || {})) {
    if (k === 'links' && v && typeof v === 'object') {
      const links = Object.fromEntries(Object.entries(v).filter(([, u]) => String(u || '').trim()));
      if (Object.keys(links).length) out.links = { ...(base?.links || {}), ...links };
    } else if (v !== undefined && v !== null && String(v).trim() !== '') {
      out[k] = v;
    }
  }
  return out;
}

export function openSpecsForView(view, targetModelId = '') {
  const bank = view.getSelectedBank();
  const modelId = targetModelId || bank?.modelId || (view.state.activeModel !== 'all' ? view.state.activeModel : '') || view.options.modelId;
  if (!modelId || modelId === 'multi') return null;
  const contract = (view.options.hardwareContracts || []).find((c) => c?.modelId === modelId) || view.options.contract || null;
  const model = (view.options.modelCatalog || []).find((m) => m?.modelId === modelId) || null;
  const mergedSpecs = mergeHardwareSpecs(contract?.hardwareSpecs, model?.hardwareSpecs);
  const effectiveContract = (!contract && model)
    ? {
        modelId: model.modelId, manufacturer: model.brand, displayName: model.modelName,
        banksCount: model.banksCount, programsPerBank: model.programsPerBank,
        bankCapacity: model.bankCapacity || model.programsPerBank, hardwareSpecs: mergedSpecs,
      }
    : contract;
  return openHardwareSpecsModal({ modelId, contract: effectiveContract, spec: mergedSpecs, locale: view.options.locale });
}

export function openExportMenuForBank(view, bank, anchorEl) {
  if (!bank) return null;
  const opts = view.options;
  const hasEnhanced = Boolean(opts.onDownloadBankSource || opts.onExportBankArtifact || opts.onRestoreBankOriginal || bank.sources?.length);
  if (!hasEnhanced) return opts.onExportBank?.(bank, view.state.presets);
  return openBankExportMenu({
    anchorEl,
    bank,
    presets: view.state.presets,
    L: view.L,
    onExportAbdbank: typeof opts.onExportBank === 'function' ? () => opts.onExportBank(bank, view.state.presets) : null,
    onDownloadSource: typeof opts.onDownloadBankSource === 'function' ? (fileName) => opts.onDownloadBankSource(bank, fileName) : null,
    onExportSyx: typeof opts.onExportBankArtifact === 'function' ? () => opts.onExportBankArtifact(bank, view.state.presets, 'syx') : null,
    onExportMid: typeof opts.onExportBankArtifact === 'function' ? () => opts.onExportBankArtifact(bank, view.state.presets, 'mid') : null,
    onExportCsv: typeof opts.onExportBankArtifact === 'function' ? () => opts.onExportBankArtifact(bank, view.state.presets, 'csv') : null,
    onRestoreOriginal: typeof opts.onRestoreBankOriginal === 'function' ? () => opts.onRestoreBankOriginal(bank) : null,
  });
}

export function openDetailForPreset(view, bank, preset, slotIdx) {
  const bytes = resolvePresetBytes(view, preset, slotIdx, bank);
  const canEdit = Boolean(bank && !bank.isBuiltIn && typeof view.options.onEditPreset === 'function');
  const contract = (view.options.hardwareContracts || []).find((c) => c?.modelId === bank?.modelId) || view.options.contract || null;
  const categories = Array.from(new Set([
    ...(contract?.categories || []),
    ...view.state.presets.map((p) => String(p?.category || '').trim()).filter(Boolean),
  ]));
  return openPresetDetailModal({
    preset, slotIdx, bank, contract, categories, canEdit,
    hasHex: Boolean(bytes && bytes.length),
    hasParams: hasPresetParams(view, preset, bank),
    hasDelete: typeof view.options.onDeletePreset === 'function',
    L: view.L,
    onSave: async (nextFields) => {
      const before = {
        name: preset?.name || '', category: preset?.category || '',
        author: preset?.author || preset?.patchData?.author || '',
        notes: preset?.notes || preset?.patchData?.notes || '',
        isFavorite: Boolean(preset?.isFavorite),
      };
      await runRecordedEdit(view, bank, slotIdx, before, nextFields, `Edit -> ${nextFields.name}`);
      await view.loadSelectedBankPresets();
      view.render();
    },
    onDelete: typeof view.options.onDeletePreset === 'function' ? async () => {
      await view.options.onDeletePreset(bank, slotIdx);
      await view.loadSelectedBankPresets();
      view.render();
      view.setStatus(view.L.presetDeleted);
    } : null,
    onOpenHex: () => openHexForPreset(view, bank, preset, slotIdx),
    onOpenParams: () => openParamsForPreset(view, bank, preset, slotIdx),
  });
}

export function handleComparePresetAction(view, bank, preset, slotIdx) {
  const bytes = resolvePresetBytes(view, preset, slotIdx, bank);
  const item = { bank, preset, slotIdx, bytes };
  const a = view.state.compareSlotA;
  const same = a && a.bank?.relPath === bank?.relPath && a.slotIdx === slotIdx;
  if (!a || same) {
    view.state.compareSlotA = item;
    view.setStatus(view.options.locale === 'es' ? `A marcado: ${preset?.name || slotIdx + 1}` : `Marked A: ${preset?.name || slotIdx + 1}`);
    view.render();
    return null;
  }
  view.state.compareSlotA = null;
  view.render();
  const schemaA = view.options.parameterSchema || getContractParameterSchema(a.bank?.modelId || view.options.modelId);
  const schemaB = view.options.parameterSchema || getContractParameterSchema(bank?.modelId || view.options.modelId);
  const canEdit = typeof view.options.onEditPreset === 'function';
  return openPresetCompareModal({
    itemA: a, itemB: item, parameterSchemaA: schemaA, parameterSchemaB: schemaB,
    canCopyBToA: canEdit, locale: view.options.locale,
    onCopyBToA: canEdit ? async ({ target, source }) => {
      const before = { name: target.preset?.name || '', pastedPatch: target.preset?.patchData || target.preset };
      const next = { name: source.preset?.name || target.preset?.name || '', pastedPatch: source.preset?.patchData || source.preset };
      await runRecordedEdit(view, target.bank, target.slotIdx, before, next, `Copy ${source.preset?.name || ''} -> ${target.preset?.name || ''}`);
      await view.loadSelectedBankPresets(); view.render();
    } : null,
  });
}

export function handleTreeToggle(view, act, anchorEl) {
  if (act === 'toggle-sidebar') {
    view.state.sidebarCollapsed = !view.state.sidebarCollapsed;
    view.render();
    return undefined;
  }
  const key = act === 'toggle-brand' ? anchorEl?.dataset?.toggleBrand : anchorEl?.dataset?.toggleModel;
  if (!key) return undefined;
  const set = act === 'toggle-brand' ? view.state.collapsedBrands : view.state.collapsedModels;
  if (set.has(key)) set.delete(key); else set.add(key);
  view.render();
  return undefined;
}

export async function selectBankRow(view, rel) {
  const bank = view.state.banks.find((b) => b.relPath === rel);
  const qRaw = view.state.searchQuery.trim();
  const q = qRaw.toLowerCase();
  const matchedPreset = Boolean(q && (
    (bank?.presetNames || []).some((n) => String(n || '').toLowerCase().includes(q))
    || (bank?.presets || []).some((p) => `${p?.name || ''} ${p?.category || ''}`.toLowerCase().includes(q))
  ));
  Object.assign(view.state, {
    selectedBankRel: rel, activeCategory: 'all', favPresetsOnly: false,
    presetSearchQuery: matchedPreset ? qRaw : '', confirmDeleteRel: '',
  });
  await view.loadSelectedBankPresets();
  view.render();
}
