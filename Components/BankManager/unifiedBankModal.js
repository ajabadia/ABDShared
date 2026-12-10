/**
 * @file unifiedBankModal.js
 * @brief Shell unificado Zero-Iframe Master-Detail (Bancos + Presets) sobre WebFrame v2.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { createUndoHistory } from '../../Code/BankManager/Core/undoHistory.js';
import { detectHardwareStatus } from './contractBankHelper.js';
import { getUnifiedBankLabels } from './unifiedBankI18n.js';
import { renderUnifiedShellHtml } from './unifiedBankViews.js';
import { bindUnifiedBankEvents } from './unifiedBankActions.js';

export class UnifiedBankView {
  constructor(container, options = {}) {
    this.container = container; this.options = options; this.L = getUnifiedBankLabels(options.locale);
    const initialBanks = Array.isArray(options.banks) && options.banks.length ? options.banks : (Array.isArray(options.builtInBanks) ? options.builtInBanks : []);
    this.state = {
      banks: initialBanks, unclassified: Array.isArray(options.unclassified) ? options.unclassified : [],
      activeOrigin: options.activeOrigin || 'all', activeBrand: 'all', activeModel: 'all', activeCategory: 'all',
      selectedBankRel: options.selectedBankRel || initialBanks[0]?.relPath || '',
      selectedPresetIndex: options.selectedIndex ?? -1, selectedTags: [], searchQuery: '', presets: [],
      statusText: options.initialStatus || '', favorites: new Set(options.favorites || []),
      presetFavorites: new Set(options.presetFavorites || []),
      favBanksOnly: false, favPresetsOnly: false,
      confirmDeleteRel: '', copiedSlot: null,
      selectedTargetId: options.initialTargetId || options.hardwareTargets?.[0]?.id || '',
      hwStatus: options.hwStatus || { connected: false, deviceName: '' },
    };
    this.history = createUndoHistory();
    this.el = document.createElement('div'); this.container.appendChild(this.el);
    this.history.onChange(() => this.render());
    this.loadSelectedBankPresets(); this.render(); this.bindEvents();
    this.refreshHardwareStatus();
  }

  getSelectedTarget() {
    const targets = this.options.hardwareTargets;
    if (!Array.isArray(targets) || !targets.length) return null;
    return targets.find((t) => t.id === this.state.selectedTargetId) || targets[0];
  }

  getSelectedBank() {
    return this.state.banks.find((b) => b.relPath === this.state.selectedBankRel) || this.getFilteredBanks()[0] || null;
  }

  getFilteredBanks() {
    const q = this.state.searchQuery.trim().toLowerCase();
    const brandMap = new Map((this.options.modelCatalog || []).map((m) => [m.modelId, m.brand]));
    return this.state.banks.filter((b) => {
      if (this.state.favBanksOnly && !this.state.favorites.has(b.relPath)) return false;
      if (this.state.activeBrand !== 'all' && (b.brand || brandMap.get(b.modelId) || '') !== this.state.activeBrand) return false;
      if (this.state.activeModel !== 'all' && b.modelId !== this.state.activeModel) return false;
      if (this.state.activeOrigin !== 'all' && (b.origin || 'user') !== this.state.activeOrigin) return false;
      if (this.state.selectedTags.length) {
        const bTags = new Set(b.tags || []);
        if (!this.state.selectedTags.every((t) => bTags.has(t))) return false;
      }
      if (!q) return true;
      const hay = `${b.name || ''} ${b.brand || ''} ${b.modelName || ''} ${b.author || ''} ${b.libraryName || ''} ${(b.tags || []).join(' ')}`.toLowerCase();
      return hay.includes(q) || this.state.presets.some((p) => String(p?.name || '').toLowerCase().includes(q));
    });
  }

  async refreshHardwareStatus() {
    if (!this.options.getHardwareStatus && !this.options.useWebMidiFallback) return;
    const status = await detectHardwareStatus({
      modelIds: this.options.scopeModels || [this.options.modelId],
      contracts: this.options.hardwareContracts || [],
      getHardwareStatus: this.options.getHardwareStatus,
      useWebMidiFallback: Boolean(this.options.useWebMidiFallback),
    });
    this.setHardwareStatus(status);
  }

  setHardwareStatus(status = {}) {
    const next = { connected: Boolean(status.connected), deviceName: String(status.deviceName || '') };
    if (next.connected === this.state.hwStatus.connected && next.deviceName === this.state.hwStatus.deviceName) return;
    this.state.hwStatus = next;
    this.render();
  }

  async loadSelectedBankPresets() {
    const bank = this.state.banks.find((b) => b.relPath === this.state.selectedBankRel) || this.state.banks[0] || null;
    if (!bank) { this.state.presets = []; return; }
    this.state.selectedBankRel = bank.relPath;
    if (Array.isArray(bank.presets)) { this.state.presets = bank.presets; return; }
    if (typeof this.options.getBankPresets === 'function') {
      const list = await this.options.getBankPresets(bank);
      this.state.presets = Array.isArray(list) ? list : [];
      this.render(); return;
    }
    this.state.presets = [];
  }

  setStatus(text = '') {
    this.state.statusText = String(text || '');
    const el = this.el.querySelector('[data-el="status"]');
    if (el) el.textContent = this.state.statusText;
  }

  async selectBank(relPath) {
    if (!relPath) return;
    this.state.activeOrigin = 'all';
    this.state.activeBrand = 'all'; this.state.activeModel = 'all';
    this.state.activeCategory = 'all';
    this.state.favPresetsOnly = false;
    this.state.selectedBankRel = relPath;
    this.state.confirmDeleteRel = '';
    await this.loadSelectedBankPresets();
    this.render();
  }

  setWorkspaceData({ banks = [], unclassified = [] } = {}) {
    const builtIn = Array.isArray(this.options.builtInBanks) ? this.options.builtInBanks : [];
    const seen = new Set(banks.map((b) => b.relPath));
    this.state.banks = [...banks, ...builtIn.filter((b) => !seen.has(b.relPath))];
    this.state.unclassified = unclassified;
    if (!this.state.banks.some((b) => b.relPath === this.state.selectedBankRel)) this.state.selectedBankRel = this.state.banks[0]?.relPath || '';
    this.loadSelectedBankPresets().then(() => this.render());
  }

  render() {
    const allTags = Array.from(new Set(this.state.banks.flatMap((b) => b.tags || []))).sort();
    const filteredBanks = this.getFilteredBanks();
    const selectedBank = this.state.banks.find((b) => b.relPath === this.state.selectedBankRel) || filteredBanks[0] || null;
    this.el.innerHTML = renderUnifiedShellHtml({
      modelId: this.options.modelId, allBanks: this.state.banks, filteredBanks, selectedBank,
      presets: this.state.presets, selectedPresetIndex: this.state.selectedPresetIndex, unclassifiedCount: this.state.unclassified.length,
      activeOrigin: this.state.activeOrigin, activeCategory: this.state.activeCategory, allTags, selectedTags: this.state.selectedTags,
      searchQuery: this.state.searchQuery, favorites: this.state.favorites,
      favBanksOnly: this.state.favBanksOnly, presetFavorites: this.state.presetFavorites, favPresetsOnly: this.state.favPresetsOnly,
      modelCatalog: this.options.modelCatalog || [], activeBrand: this.state.activeBrand, activeModel: this.state.activeModel,
      modelCoverUrl: this.options.modelCoverUrl || '',
      capabilities: this.options.capabilities || [], hasPickFolder: typeof this.options.onPickFolder === 'function',
      hasSendToHardware: typeof this.options.onSendToHardware === 'function',
      hasFetchFromHardware: typeof this.options.onFetchFromHardware === 'function',
      hasExportBank: typeof this.options.onExportBank === 'function',
      hasExportPreset: typeof this.options.onExportPreset === 'function',
      hasProConvert: typeof this.options.onConvertExportSyx === 'function',
      hasEditPreset: typeof this.options.onEditPreset === 'function',
      hasReorderPreset: typeof this.options.onSwapPresets === 'function',
      hasNewBank: typeof this.options.onNewBank === 'function',
      hasDeleteBank: typeof this.options.onDeleteBank === 'function',
      canUndo: this.history.canUndo(), canRedo: this.history.canRedo(),
      confirmDeleteRel: this.state.confirmDeleteRel, hardwareTargets: this.options.hardwareTargets || [],
      selectedTargetId: this.state.selectedTargetId, hwStatus: this.state.hwStatus,
      extraToolbarHtml: typeof this.options.renderToolbarExtra === 'function' ? this.options.renderToolbarExtra(this.L) : '',
      outOfPlaceCount: this.state.banks.filter((b) => b.outOfPlace).length, statusText: this.state.statusText, L: this.L,
    });
  }

  bindEvents() {
    bindUnifiedBankEvents(this);
  }

  triggerLoadPreset(slotIdx) {
    const bank = this.getSelectedBank();
    const preset = this.state.presets.find((p, i) => Number(p?.index ?? i) === slotIdx) || this.state.presets[slotIdx];
    this.state.selectedPresetIndex = slotIdx;
    this.options.onLoadSlot?.(preset, slotIdx, bank);
    this.render();
  }

  destroy() { this.el.remove(); }
}

export class UnifiedBankModal {
  constructor(options = {}) { this.options = options; this.L = getUnifiedBankLabels(options.locale); this.dialog = null; this.view = null; }
  open() {
    if (this.dialog) return;
    this.dialog = createModalDialog({
      id: `abd-unified-bank-${this.options.modelId || 'multi'}`,
      badge: (this.options.modelId || this.L.badge).toUpperCase(),
      title: this.options.title || this.L.title,
      size: 'xl', mode: 'modal', closedby: 'any', closeLabel: this.L.close,
      onClose: () => this.close(),
    });
    this.view = new UnifiedBankView(this.dialog.body, this.options);
    this.dialog.open();
  }
  setWorkspaceData(data) { this.view?.setWorkspaceData(data); }
  selectBank(relPath) { return this.view?.selectBank(relPath); }
  setHardwareStatus(status) { this.view?.setHardwareStatus(status); }
  setStatus(text) { this.view?.setStatus(text); }
  close() {
    if (!this.dialog) return;
    const dlg = this.dialog; this.dialog = null;
    this.view?.destroy(); this.view = null;
    dlg.close(); dlg.destroy(); this.options.onClose?.();
  }
}
