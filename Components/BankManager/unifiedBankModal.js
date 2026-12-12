/**
 * @file unifiedBankModal.js
 * @brief Shell unificado Zero-Iframe Master-Detail (Bancos + Presets) sobre WebFrame v2.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { createUndoHistory } from '../../Code/BankManager/Core/undoHistory.js';
import { BANK_ICONS } from '../bank/bankIcons.js';
import { detectHardwareStatus } from './contractBankHelper.js';
import { getUnifiedBankLabels } from './unifiedBankI18n.js';
import { applySidebarLayout, captureSearchFocus, renderUnifiedShellHtml } from './unifiedBankViews.js';
import { bindUnifiedBankEvents } from './unifiedBankActions.js';

export class UnifiedBankView {
  constructor(container, options = {}) {
    this.container = container; this.options = options; this.L = getUnifiedBankLabels(options.locale);
    const initialBanks = Array.isArray(options.banks) && options.banks.length ? options.banks : (Array.isArray(options.builtInBanks) ? options.builtInBanks : []);
    this.state = {
      banks: initialBanks, unclassified: Array.isArray(options.unclassified) ? options.unclassified : [],
      activeOrigin: options.activeOrigin || 'all', activeBrand: 'all', activeModel: 'all', activeCategory: 'all',
      selectedBankRel: options.selectedBankRel ?? (options.useTreeView ? '' : (initialBanks[0]?.relPath || '')),
      selectedPresetIndex: options.selectedIndex ?? -1, selectedTags: [], searchQuery: '', presetSearchQuery: '', presets: [],
      statusText: options.initialStatus || '', favorites: new Set(options.favorites || []),
      presetFavorites: new Set(options.presetFavorites || []),
      favBanksOnly: false, favPresetsOnly: false, confirmDeleteRel: '', copiedSlot: null,
      selectedTargetId: options.initialTargetId || options.hardwareTargets?.[0]?.id || '',
      hwStatus: options.hwStatus || { connected: false, deviceName: '' },
      workspaceReady: options.requireWorkspace ? Boolean(options.workspaceReady) : true, showAllModels: false, collapsedBrands: new Set(), collapsedModels: new Set(), sidebarCollapsed: false, sidebarWidth: 0,
    };
    this.history = createUndoHistory();
    this.el = document.createElement('div'); this.container.appendChild(this.el);
    this.history.onChange(() => this.render());
    this.loadSelectedBankPresets(); this.render(); this.bindEvents();
    this.refreshHardwareStatus();
  }

  getSelectedTarget() {
    const t = this.options.hardwareTargets;
    return Array.isArray(t) && t.length ? (t.find((x) => x.id === this.state.selectedTargetId) || t[0]) : null;
  }
  getSelectedBank() {
    return this.state.banks.find((b) => b.relPath === this.state.selectedBankRel) || this.getFilteredBanks()[0] || null;
  }

  getFilteredBanks({ ignoreHierarchy = false } = {}) {
    const q = this.state.searchQuery.trim().toLowerCase();
    const brandMap = new Map((this.options.modelCatalog || []).map((m) => [m.modelId, m.brand]));
    return this.state.banks.filter((b) => {
      if (this.state.favBanksOnly && !this.state.favorites.has(b.relPath)) return false;
      if (!ignoreHierarchy && this.state.activeBrand !== 'all' && (b.brand || brandMap.get(b.modelId) || '') !== this.state.activeBrand) return false;
      if (!ignoreHierarchy && this.state.activeModel !== 'all' && b.modelId !== this.state.activeModel) return false;
      if (this.state.activeOrigin !== 'all' && (b.origin || 'user') !== this.state.activeOrigin) return false;
      if (this.state.selectedTags.length) {
        const bTags = new Set(b.tags || []);
        if (!this.state.selectedTags.every((t) => bTags.has(t))) return false;
      }
      if (!q) return true;
      const hay = `${b.name || ''} ${b.brand || ''} ${b.modelName || ''} ${b.author || ''} ${b.libraryName || ''} ${(b.tags || []).join(' ')} ${(b.presetNames || []).join(' ')}`.toLowerCase();
      return hay.includes(q) || ((b.relPath === this.state.selectedBankRel ? this.state.presets : b.presets) || []).some((p) => `${p?.name || ''} ${p?.category || ''}`.toLowerCase().includes(q));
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
    const bank = this.state.banks.find((b) => b.relPath === this.state.selectedBankRel)
      || (this.options.useTreeView ? null : (this.state.banks[0] || null));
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

  setStatus(text = '') { this.state.statusText = String(text || ''); const el = this.el.querySelector('[data-el="status"]'); if (el) el.textContent = this.state.statusText; }

  async selectBank(relPath) {
    if (!relPath) return;
    Object.assign(this.state, { activeOrigin: 'all', activeBrand: 'all', activeModel: 'all', activeCategory: 'all', favPresetsOnly: false, presetSearchQuery: '', selectedBankRel: relPath, confirmDeleteRel: '' });
    await this.loadSelectedBankPresets(); this.render();
  }

  setWorkspaceReady(ready) { this.state.workspaceReady = Boolean(ready); this.render(); }
  setModelCatalog(catalog = []) {
    this.options.modelCatalog = Array.isArray(catalog) ? catalog : [];
    this.options.models = this.options.modelCatalog.map((m) => ({ id: m.modelId, name: `${m.brand} — ${m.modelName}` }));
    this.render();
  }

  setWorkspaceData({ banks = [], unclassified = [] } = {}) {
    if (this.options.requireWorkspace) this.state.workspaceReady = true;
    const builtIn = Array.isArray(this.options.builtInBanks) ? this.options.builtInBanks : [];
    const seen = new Set(banks.map((b) => b.relPath));
    this.state.banks = [...banks, ...builtIn.filter((b) => !seen.has(b.relPath))];
    this.state.unclassified = unclassified;
    if (!this.options.useTreeView && !this.state.banks.some((b) => b.relPath === this.state.selectedBankRel)) this.state.selectedBankRel = this.state.banks[0]?.relPath || '';
    if (this.state.selectedBankRel) this.loadSelectedBankPresets().then(() => this.render()); else this.render();
  }

  render() {
    const o = this.options, focusSnap = captureSearchFocus(this.el);
    const allTags = Array.from(new Set(this.state.banks.flatMap((b) => b.tags || []))).sort();
    const filteredBanks = this.getFilteredBanks();
    const selCand = this.state.banks.find((b) => b.relPath === this.state.selectedBankRel);
    const selectedBank = (selCand && (!this.state.searchQuery.trim() || filteredBanks.some((b) => b.relPath === selCand.relPath)) ? selCand : null) || (o.useTreeView ? null : (filteredBanks[0] || null));
    const matchedContract = (o.hardwareContracts || []).find((c) => c.modelId === selectedBank?.modelId) || (o.modelId && o.modelId !== 'multi' ? o.hardwareContracts?.[0] : null);
    const bankSlotLimit = Number(selectedBank?.slotLimit) || Number(o.bankSlotLimit) || Number(matchedContract?.programsPerBank) || 0;
    const isLightTheme = Boolean(typeof document !== 'undefined' && document.documentElement?.getAttribute('data-theme')?.includes('light'));
    this.el.innerHTML = renderUnifiedShellHtml({
      modelId: o.modelId, allBanks: this.state.banks, filteredBanks, selectedBank, bankSlotLimit, hardwareContracts: o.hardwareContracts || [],
      presets: this.state.presets, selectedPresetIndex: this.state.selectedPresetIndex, unclassifiedCount: this.state.unclassified.length,
      activeOrigin: this.state.activeOrigin, activeCategory: this.state.activeCategory, allTags, selectedTags: this.state.selectedTags,
      searchQuery: this.state.searchQuery, presetSearchQuery: this.state.presetSearchQuery, favorites: this.state.favorites, favBanksOnly: this.state.favBanksOnly,
      presetFavorites: this.state.presetFavorites, favPresetsOnly: this.state.favPresetsOnly, modelCatalog: o.modelCatalog || [],
      activeBrand: this.state.activeBrand, activeModel: this.state.activeModel, modelCoverUrl: o.modelCoverUrl || '',
      requireWorkspace: Boolean(o.requireWorkspace), workspaceReady: this.state.workspaceReady, useTreeView: Boolean(o.useTreeView),
      showAllModels: this.state.showAllModels, isLightTheme, treeBanks: o.useTreeView ? this.getFilteredBanks({ ignoreHierarchy: true }) : [], collapsedBrands: this.state.collapsedBrands, collapsedModels: this.state.collapsedModels, sidebarCollapsed: this.state.sidebarCollapsed, sidebarWidth: this.state.sidebarWidth, hasSaveBank: typeof o.onSaveBank === 'function',
      hasLoadBank: typeof o.onLoadBank === 'function', hasLoadSlot: typeof o.onLoadSlot === 'function', capabilities: o.capabilities || [],
      hasSendToHardware: typeof o.onSendToHardware === 'function', hasFetchFromHardware: typeof o.onFetchFromHardware === 'function',
      hasExportBank: typeof o.onExportBank === 'function', hasExportPreset: typeof o.onExportPreset === 'function',
      hasEditPreset: typeof o.onEditPreset === 'function', hasReorderPreset: typeof o.onSwapPresets === 'function',
      hasNewBank: typeof o.onNewBank === 'function', hasDeleteBank: typeof o.onDeleteBank === 'function', hasEditCatalog: Boolean(o.onSaveBrandMeta || o.onSaveModelMeta), hasBackup: typeof o.onOpenBackup === 'function',
      canUndo: this.history.canUndo(), canRedo: this.history.canRedo(), confirmDeleteRel: this.state.confirmDeleteRel,
      hardwareTargets: o.hardwareTargets || [], selectedTargetId: this.state.selectedTargetId, hwStatus: this.state.hwStatus,
      extraToolbarHtml: typeof o.renderToolbarExtra === 'function' ? o.renderToolbarExtra(this.L) : '',
      outOfPlaceCount: this.state.banks.filter((b) => b.outOfPlace).length, statusText: this.state.statusText, compareSlotA: this.state.compareSlotA || null, L: this.L,
    }); applySidebarLayout(this.el, this.state, focusSnap);
  }

  bindEvents() {
    bindUnifiedBankEvents(this);
    this.el.addEventListener('error', (e) => {
      const img = e.target;
      if (img?.tagName === 'IMG' && img.parentElement && !img.dataset.fallbackApplied) {
        img.dataset.fallbackApplied = '1';
        img.outerHTML = `<span class="abd-ubm-thumb-icon">${BANK_ICONS.database}</span>`;
      }
    }, true);
  }

  triggerLoadPreset(slotIdx) {
    const bank = this.getSelectedBank();
    const preset = this.state.presets.find((p, i) => Number(p?.index ?? i) === slotIdx) || this.state.presets[slotIdx];
    this.state.selectedPresetIndex = slotIdx;
    this.options.onLoadSlot?.(preset, slotIdx, bank);
    this.render();
  }

  destroy() { this._cleanupShortcuts?.(); this.el.remove(); }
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
  setWorkspaceReady(ready) { this.view?.setWorkspaceReady(ready); }
  setModelCatalog(catalog) { this.view?.setModelCatalog(catalog); }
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
