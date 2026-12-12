/**
 * @file unifiedBankToolsAction.js
 * @brief Integracion de Undo/Redo, Inspector Hex y Herramientas de Banco en UnifiedBankView.
 */

import { openBankToolsModal } from './bankToolsModal.js';
import { getContractParameterSchema, hasContractParameterSchema } from '../../Code/BankManager/Core/contractParameterCodec.js';
import { openPresetHexModal } from './presetHexModal.js';
import { openPresetParamsModal } from './presetParamsModal.js';
import { openHardwareMidiModal } from './hardwareMidiModal.js';
import { findCrossBankDuplicates } from '../../Code/BankManager/Core/deduplication.js';
import { planBankTransfer } from '../../Code/BankManager/Core/patchBulk.js';
import { encodeSysexToSmf } from '../../Code/BankManager/Core/midiSmfExport.js';

export function resolveBankSlotLimit(view, bank, contract = null) {
  return Number(bank?.slotLimit) || Number(view.options.bankSlotLimit) || Number(contract?.programsPerBank) || Number(view.options.slotCapacity) || 128;
}

export function resolvePresetBytes(view, preset, slotIdx, bank) {
  if (typeof view.options.getPresetBytes === 'function') {
    const res = view.options.getPresetBytes(preset, slotIdx, bank);
    if (res) return res;
  }
  return preset?.rawData || preset?.sysex || preset?.patchData?.rawData || preset?.patchData?.sysex || null;
}

export async function runRecordedEdit(view, bank, slotIdx, beforePatch, nextPatch, label) {
  const editFn = view.options.onEditPreset;
  if (typeof editFn !== 'function' || !bank || bank.isBuiltIn) return undefined;
  const res = await editFn(bank, slotIdx, nextPatch);
  await view.history?.record({
    label,
    undo: async () => { await editFn(bank, slotIdx, beforePatch); },
    redo: async () => { await editFn(bank, slotIdx, nextPatch); },
  });
  return res;
}

export async function runRecordedSwap(view, bank, fromIdx, toIdx) {
  const swapFn = view.options.onSwapPresets;
  if (typeof swapFn !== 'function' || !bank || bank.isBuiltIn || fromIdx === toIdx) return undefined;
  const res = await swapFn(bank, fromIdx, toIdx);
  await view.history?.record({
    label: `Swap ${fromIdx + 1} <-> ${toIdx + 1}`,
    undo: async () => { await swapFn(bank, toIdx, fromIdx); },
    redo: async () => { await swapFn(bank, fromIdx, toIdx); },
  });
  return res;
}

export async function runBulkRenameWithUndo(view, bank, updates = []) {
  const editFn = view.options.onEditPreset;
  if (typeof editFn !== 'function' || !bank || bank.isBuiltIn || !updates.length) return;
  for (const u of updates) {
    await editFn(bank, u.slotIdx, { name: u.name });
  }
  await view.history?.record({
    label: `Bulk rename (${updates.length})`,
    undo: async () => {
      for (const u of updates) await editFn(bank, u.slotIdx, { name: u.oldName });
    },
    redo: async () => {
      for (const u of updates) await editFn(bank, u.slotIdx, { name: u.name });
    },
  });
}

export async function handleUndoRedoAction(view, dir) {
  const { history, L } = view;
  if (!history) return;
  const res = dir === 'undo' ? await history.undo() : await history.redo();
  if (!res.success) {
    view.setStatus(dir === 'undo' ? L.nothingUndo : L.nothingRedo);
    return;
  }
  await view.loadSelectedBankPresets();
  view.render();
  view.setStatus(`${dir === 'undo' ? L.undoDone : L.redoDone}: ${res.label || ''}`);
}

export function openToolsForBank(view, bank) {
  const contract = view.options.contract || view.options.hardwareContracts?.[0] || null;
  const editFn = view.options.onEditPreset;
  const canEdit = Boolean(bank && !bank.isBuiltIn && typeof editFn === 'function');
  const readPresets = async (b) => (Array.isArray(b.presets) ? b.presets : (await view.options.getBankPresets?.(b)) || []);
  return openBankToolsModal({
    bank, presets: view.state.presets, allBanks: view.state.banks, contract, canEdit,
    getPresetBytes: (p, idx) => resolvePresetBytes(view, p, idx, bank), L: view.L,
    onApplyBulkRename: async (updates) => {
      await runBulkRenameWithUndo(view, bank, updates);
      await view.loadSelectedBankPresets(); view.render();
    },
    onScanCrossBankDuplicates: async () => {
      const entries = [];
      for (const b of view.state.banks) entries.push({ bank: b, presets: await readPresets(b) });
      return findCrossBankDuplicates(entries, contract);
    },
    onTransferPresets: typeof editFn === 'function' ? async ({ targetBank, selectedIndices, mode, targetOffset }) => {
      const targetPresets = await readPresets(targetBank);
      const cap = resolveBankSlotLimit(view, targetBank, contract);
      const plan = planBankTransfer({ sourcePresets: view.state.presets, targetPresets, selectedIndices, mode, targetOffset, capacity: cap });
      if (!plan.targetUpdates.length) return 0;
      const toPatch = (p) => (p ? { pastedPatch: p.patchData || p, name: p.name || 'Patch' } : { name: 'Init', pastedPatch: { name: 'Init' } });
      const apply = async () => {
        for (const u of plan.targetUpdates) await editFn(targetBank, u.slotIdx, toPatch(u.nextPreset));
        for (const c of plan.sourceClears) await editFn(bank, c.slotIdx, toPatch(null));
      };
      await apply();
      await view.history?.record({
        label: `${mode} -> ${targetBank.name} (${plan.targetUpdates.length})`,
        undo: async () => {
          for (const u of plan.targetUpdates) await editFn(targetBank, u.slotIdx, toPatch(u.oldPreset));
          for (const c of plan.sourceClears) await editFn(bank, c.slotIdx, toPatch(c.oldPreset));
        },
        redo: apply,
      });
      await view.loadSelectedBankPresets(); view.render();
      return plan.targetUpdates.length;
    } : null,
  });
}

export function exportPresetMid(view, bank, preset, slotIdx) {
  const bytes = resolvePresetBytes(view, preset, slotIdx, bank);
  if (!bytes || !bytes.length) { view.setStatus(view.L.noHexBytes); return; }
  const smf = encodeSysexToSmf(bytes);
  const url = URL.createObjectURL(new Blob([smf], { type: 'audio/midi' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${String((Number(slotIdx) || 0) + 1).padStart(3, '0')}_${String(preset?.name || 'patch').replace(/[^a-zA-Z0-9_-]+/g, '_')}.mid`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function openHexForPreset(view, bank, preset, slotIdx) {
  const bytes = resolvePresetBytes(view, preset, slotIdx, bank);
  const canEdit = Boolean(bank && !bank.isBuiltIn && typeof view.options.onEditPreset === 'function');
  return openPresetHexModal({
    preset, slotIdx, bank, bytes,
    contracts: view.options.hardwareContracts || [],
    canEdit, L: view.L,
    onSaveBytes: async (nextBytes) => {
      const origArr = bytes ? Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)) : [];
      await runRecordedEdit(view, bank, slotIdx, { rawData: origArr }, { rawData: Array.from(nextBytes) }, 'Edit Hex');
      await view.loadSelectedBankPresets();
      view.render();
    },
  });
}

export function hasPresetParams(view, preset, bank = null) {
  const modelId = bank?.modelId || view.getSelectedBank?.()?.modelId || view.options.modelId;
  return Boolean(
    view.options.parameterSchema
    || hasContractParameterSchema(modelId)
    || (preset?.patchData?.params && Object.keys(preset.patchData.params).length > 0),
  );
}

export function openParamsForPreset(view, bank, preset, slotIdx) {
  const bytes = resolvePresetBytes(view, preset, slotIdx, bank);
  const canEdit = Boolean(bank && !bank.isBuiltIn && typeof view.options.onEditPreset === 'function');
  const prevParams = preset?.patchData?.params ? { ...preset.patchData.params } : {};
  const schema = view.options.parameterSchema || getContractParameterSchema(bank?.modelId || view.options.modelId);
  return openPresetParamsModal({
    preset, slotIdx, bank, bytes, parameterSchema: schema || null, canEdit, L: view.L,
    onSaveParams: async ({ params }) => {
      if (!params || !Object.keys(params).length) return;
      const nextParams = { ...prevParams, ...params };
      await runRecordedEdit(view, bank, slotIdx, { params: prevParams }, { params: nextParams }, 'Edit Parameters');
      await view.loadSelectedBankPresets(); view.render();
    },
  });
}

export function openHardwareMidiForView(view) {
  const dropFn = view.options.onDropFiles;
  return openHardwareMidiModal({
    contracts: view.options.hardwareContracts || [],
    midiServiceFactory: view.options.midiServiceFactory || null,
    onStatusChange: (status) => view.setHardwareStatus(status),
    onReceiveSysex: typeof dropFn === 'function' ? async (bytes, header) => {
      const name = `${(header?.matchedModelId || 'capture').replace(/[^a-z0-9_-]+/gi, '-')}_${Date.now()}.syx`;
      await dropFn([{ name, arrayBuffer: async () => bytes.slice().buffer }]);
      view.setStatus(`${view.L.capturedSysex}: ${name}`);
    } : null,
    L: view.L,
  });
}
