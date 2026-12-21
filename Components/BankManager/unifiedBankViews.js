/**
 * @file unifiedBankViews.js
 * @brief Renderers HTML puros para UnifiedBankModal (Master-Detail estilo VST3: Bancos + Ficha + Presets).
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { BANK_ICONS } from '../bank/bankIcons.js';
import { applySidebarLayout, captureSearchFocus, highlightMatch } from './sidebarSplitter.js';
import { renderPresetsPane, renderStarSvg } from './unifiedBankPresetsView.js';
import { renderTreeSidebarHtml, renderStandaloneCanvasHtml } from './unifiedBankTreeView.js';

export { renderPresetsPane, applySidebarLayout, captureSearchFocus };
const SPLIT_CHEVRON = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
const PROPS_ICON_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>';

const CAP_LABEL_MAP = { 'tape-fsk-import': 'capTapeImport', 'tape-fsk-export': 'capTapeExport', 'hardware-syx': 'capHardwareSyx' };

export function renderCapabilityButtons(capabilities = [], L) {
  if (!Array.isArray(capabilities) || !capabilities.length) return '';
  return capabilities.map((cap) => `<button type="button" class="abd-ubm-btn" data-cap="${escAttr(cap)}">${escHtml(CAP_LABEL_MAP[cap] ? L[CAP_LABEL_MAP[cap]] : cap)}</button>`).join('');
}

export function renderOriginPills({ banks = [], unclassifiedCount = 0, activeOrigin = 'all', favorites = new Set(), favBanksOnly = false, L }) {
  const counts = new Map();
  let favCount = 0;
  for (const b of banks) {
    if (favorites.has(b.relPath)) favCount += 1;
    const o = String(b.origin || '').trim().toLowerCase();
    if (o) counts.set(o, (counts.get(o) || 0) + 1);
  }
  const realOrigins = Array.from(counts.keys()).sort((a, b) => a.localeCompare(b));
  const originLabel = (o) => L[o] || (o.charAt(0).toUpperCase() + o.slice(1));
  const pills = [
    `<button type="button" class="${activeOrigin === 'all' && !favBanksOnly ? 'abd-ubm-chip is-active' : 'abd-ubm-chip'}" data-origin="all">${escHtml(L.all)} (${banks.length})</button>`,
    `<button type="button" class="${favBanksOnly ? 'abd-ubm-chip is-active' : 'abd-ubm-chip'}" data-act="toggle-fav-banks">${renderStarSvg(favBanksOnly)} ${escHtml(L.favoritesFilter)} (${favCount})</button>`,
    ...realOrigins.map((o) => `<button type="button" class="${activeOrigin.toLowerCase() === o ? 'abd-ubm-chip is-active' : 'abd-ubm-chip'}" data-origin="${escAttr(o)}">${escHtml(originLabel(o))} (${counts.get(o)})</button>`),
  ];
  if (unclassifiedCount > 0) pills.push(`<button type="button" class="abd-ubm-chip is-warn" data-act="open-unclassified">${escHtml(L.unclassified)} (${unclassifiedCount})</button>`);
  return pills.join('');
}

function buildCatalogIndex(modelCatalog = [], banks = [], isLightTheme = false) {
  const brandByModel = new Map();
  const nameByModel = new Map();
  const coverByModel = new Map();
  const logoByBrand = new Map();
  for (const m of modelCatalog) {
    if (!m?.modelId) continue;
    if (m.brand) brandByModel.set(m.modelId, m.brand);
    if (m.modelName) nameByModel.set(m.modelId, m.modelName);
    if (m.modelCoverUrl) coverByModel.set(m.modelId, m.modelCoverUrl);
    const logo = isLightTheme ? (m.brandLogoLightUrl || m.brandLogoUrl) : m.brandLogoUrl;
    if (m.brand && logo) logoByBrand.set(m.brand, logo);
  }
  for (const b of banks) {
    if (b.modelId && b.brand && !brandByModel.has(b.modelId)) brandByModel.set(b.modelId, b.brand);
    if (b.modelId && b.modelName && !nameByModel.has(b.modelId)) nameByModel.set(b.modelId, b.modelName);
  }
  return { brandByModel, nameByModel, coverByModel, logoByBrand };
}

export function renderHierarchyBar({ banks = [], modelCatalog = [], activeBrand = 'all', activeModel = 'all', isLightTheme = false, L }) {
  const { brandByModel, nameByModel, logoByBrand } = buildCatalogIndex(modelCatalog, banks, isLightTheme);
  const brandCounts = new Map();
  const modelsMap = new Map();
  for (const m of modelCatalog) {
    if (m.brand && !brandCounts.has(m.brand)) brandCounts.set(m.brand, 0);
    if (m.modelId) modelsMap.set(m.modelId, { id: m.modelId, name: m.modelName || m.modelId, brand: m.brand || '', count: 0 });
  }
  for (const b of banks) {
    const br = b.brand || brandByModel.get(b.modelId) || '';
    const mn = b.modelName || nameByModel.get(b.modelId) || b.modelId;
    if (br) brandCounts.set(br, (brandCounts.get(br) || 0) + 1);
    const cur = modelsMap.get(b.modelId) || { id: b.modelId, name: mn, brand: br, count: 0 };
    cur.count += 1;
    modelsMap.set(b.modelId, cur);
  }
  if (brandCounts.size <= 1 && modelsMap.size <= 1) return '';
  const brandChips = [
    `<button type="button" class="abd-ubm-chip${activeBrand === 'all' ? ' is-active' : ''}" data-brand="all">${escHtml(L.all)}</button>`,
    ...Array.from(brandCounts.entries()).map(([br, cnt]) => {
      const logo = logoByBrand.get(br);
      const img = logo ? `<img class="abd-ubm-brand-logo" src="${escAttr(logo)}" alt="${escAttr(br)}" />` : '';
      return `<button type="button" class="abd-ubm-chip${activeBrand === br ? ' is-active' : ''}" data-brand="${escAttr(br)}">${img}${escHtml(br)} (${cnt})</button>`;
    }),
  ].join('');
  const visibleModels = Array.from(modelsMap.values()).filter((m) => activeBrand === 'all' || m.brand === activeBrand);
  const modelChips = visibleModels.map((m) => `<button type="button" class="abd-ubm-chip${activeModel === m.id ? ' is-active' : ''}" data-model-filter="${escAttr(m.id)}">${escHtml(m.name)} (${m.count})</button>`).join('');
  return `<div class="abd-ubm-hierarchy">${brandChips}${modelChips}</div>`;
}

export function renderBanksList({ banks = [], selectedBankRel = '', searchQuery = '', favorites = new Set(), modelCatalog = [], modelCoverUrl = '', L }) {
  if (!banks.length) return `<div class="abd-ubm-empty">${escHtml(L.emptyWorkspace || L.empty)}</div>`;
  const { brandByModel, nameByModel, coverByModel } = buildCatalogIndex(modelCatalog, banks);
  return banks.map((b) => {
    const cover = b.coverDataUrl || b.libraryCoverDataUrl || coverByModel.get(b.modelId) || modelCoverUrl || '';
    const thumb = cover
      ? `<img class="abd-ubm-thumb-img" src="${escAttr(cover)}" alt="${escAttr(b.name)}" loading="lazy" />`
      : `<div class="abd-ubm-thumb-icon">${BANK_ICONS.database}</div>`;
    const isSel = b.relPath === selectedBankRel;
    const isFav = favorites.has(b.relPath);
    const propsBtn = b.isBuiltIn ? '' : `<button type="button" class="abd-ubm-mini-btn abd-ubm-icon-btn" data-act="props" data-rel="${escAttr(b.relPath)}" title="${escAttr(L.editProps)}" aria-label="${escAttr(L.editProps)}">${PROPS_ICON_SVG}</button>`;
    const sub = [b.brand || brandByModel.get(b.modelId), b.modelName || nameByModel.get(b.modelId), b.libraryName || b.author || b.origin].filter(Boolean).slice(0, 3).join(' · ') || b.modelId;
    return `
      <div class="abd-ubm-bank-row${isSel ? ' is-selected' : ''}" data-rel="${escAttr(b.relPath)}" tabindex="0">
        <div class="abd-ubm-bank-thumb" data-act="zoom-cover" data-rel="${escAttr(b.relPath)}">${thumb}</div>
        <div class="abd-ubm-bank-info">
          <strong class="abd-ubm-card-title" title="${escAttr(b.name)}">${highlightMatch(b.name, searchQuery)}</strong>
          <span class="abd-ubm-card-sub">${escHtml(sub)}</span>
        </div>
        <div class="abd-ubm-bank-btns">
          <button type="button" class="abd-ubm-mini-btn abd-ubm-star-btn${isFav ? ' is-active' : ''}" data-act="fav" data-rel="${escAttr(b.relPath)}" title="${escAttr(L.favorite)}">${renderStarSvg(isFav)}</button>
          ${propsBtn}
        </div>
      </div>`;
  }).join('');
}

export function renderUnifiedShellHtml({
  modelId, allBanks = [], filteredBanks = [], selectedBank = null, presets = [], selectedPresetIndex = -1,
  unclassifiedCount = 0, activeOrigin = 'all', activeCategory = 'all', allTags = [], selectedTags = [],
  searchQuery = '', presetSearchQuery = '', favorites = new Set(), favBanksOnly = false, presetFavorites = new Set(), favPresetsOnly = false,
  modelCatalog = [], activeBrand = 'all', activeModel = 'all', modelCoverUrl = '', bankSlotLimit = 0, capabilities = [],
  hardwareContracts = [], requireWorkspace = false, workspaceReady = true, useTreeView = false, showAllModels = false, isLightTheme = false,
  treeBanks = [], collapsedBrands = new Set(), collapsedModels = new Set(), sidebarCollapsed = false, sidebarWidth = 0, presetViewMode = 'grid',
  hasSaveBank = false, hasLoadBank = true, hasLoadSlot = true, hasSendToHardware = false, hasFetchFromHardware = false,
  hasExportBank = false, hasExportPreset = false, hasEditPreset = false, hasReorderPreset = false, hasNewBank = false,
  hasDeleteBank = false, hasEditCatalog = false, hasBackup = false, confirmDeleteRel = '', canUndo = false, canRedo = false, hardwareTargets = [], compareSlotA = null,
  selectedTargetId = '', hwStatus = { connected: false, deviceName: '' }, extraToolbarHtml = '', outOfPlaceCount = 0, statusText = '', L,
}) {
  if (requireWorkspace && !workspaceReady) {
    return `
      <div class="abd-ubm-root" data-model="${escAttr(modelId || 'multi')}">
        <div class="abd-ubm-gate">
          <h3>${escHtml(L.noWorkspaceTitle)}</h3>
          <p class="abd-ubm-card-sub">${escHtml(L.noWorkspaceDesc)}</p>
          <button type="button" class="abd-ubm-btn is-primary" data-act="open-settings">${escHtml(L.configureWorkspaceBtn)}</button>
        </div>
        <div class="abd-ubm-status" data-el="status">${escHtml(statusText)}</div>
      </div>`;
  }
  const saveBtn = hasSaveBank ? `<button type="button" class="abd-ubm-btn is-primary" data-act="save" title="${escAttr(L.saveBtnTitle || '')}">${escHtml(L.saveBtn)}</button>` : '';
  const newBtn = hasNewBank ? `<button type="button" class="abd-ubm-btn" data-act="new-bank" title="${escAttr(L.newBankBtnTitle || '')}">${escHtml(L.newBankBtn)}</button>` : '';
  const orgBtn = outOfPlaceCount > 0 ? `<button type="button" class="abd-ubm-btn is-warn" data-act="organize">${escHtml(L.organizeBtn)} (${outOfPlaceCount})</button>` : '';
  const undoRedoHtml = (hasEditPreset || hasReorderPreset)
    ? `<button type="button" class="abd-ubm-btn" data-act="undo"${canUndo ? '' : ' disabled'}>${escHtml(L.undoBtn)}</button><button type="button" class="abd-ubm-btn" data-act="redo"${canRedo ? '' : ' disabled'}>${escHtml(L.redoBtn)}</button>`
    : '';
  const targetSelect = Array.isArray(hardwareTargets) && hardwareTargets.length > 1
    ? `<select class="abd-ubm-input" data-el="hw-target" title="${escAttr(L.hwTargetLabel)}">${hardwareTargets.map((t) => `<option value="${escAttr(t.id)}"${t.id === selectedTargetId ? ' selected' : ''}>${escHtml(t.label)}</option>`).join('')}</select>`
    : '';
  const hwPill = (hasSendToHardware || hasFetchFromHardware)
    ? `<button type="button" class="abd-ubm-hw-pill${hwStatus?.connected ? ' is-online' : ''}" data-act="open-hw-midi" title="${escAttr(hwStatus?.deviceName || (hwStatus?.connected ? L.hwConnected : L.hwDisconnected))}">${escHtml(hwStatus?.connected ? L.hwConnected : L.hwDisconnected)}</button>`
    : '';
  const selectedTarget = Array.isArray(hardwareTargets) ? (hardwareTargets.find((t) => t.id === selectedTargetId) || hardwareTargets[0] || null) : null;
  const tagChips = allTags.map((t) => `<button type="button" class="abd-ubm-chip${selectedTags.includes(t) ? ' is-active' : ''}" data-tag="${escAttr(t)}">${escHtml(t)}</button>`).join('');
  const { coverByModel, nameByModel } = buildCatalogIndex(modelCatalog, allBanks, isLightTheme);
  const selectedModelCover = coverByModel.get(selectedBank?.modelId) || modelCoverUrl;
  const selContract = hardwareContracts.find((c) => c?.modelId === selectedBank?.modelId);
  const compatibleNames = (selContract?.compatibleModels || []).map((id) => nameByModel.get(id) || id).filter(Boolean);
  const originsHtml = `<div class="abd-ubm-filters">${renderOriginPills({ banks: allBanks, unclassifiedCount, activeOrigin, favorites, favBanksOnly, L })}${tagChips}</div>`;
  const bkBtn = hasBackup ? `<button type="button" class="abd-ubm-btn" data-act="open-backup">${escHtml(L.backupBtn || 'Backup')}</button>` : '';
  const leftActsHtml = useTreeView ? '' : `<div class="abd-ubm-left-acts">${saveBtn}${newBtn}<button type="button" class="abd-ubm-btn" data-act="import">${escHtml(L.importBtn)}</button>${orgBtn}${bkBtn}<button type="button" class="abd-ubm-btn" data-act="refresh">${escHtml(L.refreshBtn)}</button>${undoRedoHtml}${renderCapabilityButtons(capabilities, L)}${targetSelect}${hwPill}${extraToolbarHtml}</div>`;
  const treeHtml = useTreeView
    ? `${originsHtml}${renderTreeSidebarHtml({ modelId, banks: allBanks, treeBanks, modelCatalog, activeBrand, activeModel, selectedBankRel: selectedBank?.relPath || '', searchQuery, collapsedBrands, collapsedModels, showAllModels, isLightTheme, hasEditCatalog, L })}`
    : '';
  const topHierarchyHtml = useTreeView
    ? ''
    : `${renderHierarchyBar({ banks: allBanks, modelCatalog, activeBrand, activeModel, isLightTheme, L })}${originsHtml}`;
  const sidebarBodyHtml = useTreeView ? treeHtml : renderBanksList({ banks: filteredBanks, selectedBankRel: selectedBank?.relPath || '', searchQuery, favorites, modelCatalog, modelCoverUrl, L });
  const isBankFavorite = Boolean(selectedBank && favorites.has(selectedBank.relPath));
  const rightPaneHtml = useTreeView && !selectedBank
    ? renderStandaloneCanvasHtml({ banks: allBanks, filteredBanks, modelCatalog, contracts: hardwareContracts, activeBrand, activeModel, searchQuery, showAllModels, outOfPlaceCount, hasNewBank, hasEditCatalog, isLightTheme, L })
    : renderPresetsPane({
        selectedBank, presets, selectedPresetIndex, searchQuery, presetSearchQuery, activeCategory, presetFavorites, isBankFavorite, favPresetsOnly,
        modelCoverUrl: selectedModelCover, bankSlotLimit, compatibleNames, compareSlotA, hasSendToHardware, hasFetchFromHardware, hasExportBank, hasExportPreset,
        hasLoadBank, hasLoadSlot, hasEditPreset, hasReorderPreset, hasDeleteBank, confirmDeleteRel, hwStatus, selectedTarget, presetViewMode, L,
      });

  const splitCls = `abd-ubm-split${sidebarCollapsed ? ' is-sidebar-collapsed' : ''}`;
  const splitStyle = sidebarWidth > 0 ? ` style="--ubm-sidebar-w:${Number(sidebarWidth)}px"` : '';
  return `
    <div class="abd-ubm-root" data-model="${escAttr(modelId || 'multi')}">
      ${topHierarchyHtml}
      <div class="${splitCls}"${splitStyle}>
        <aside class="abd-ubm-banks-col">
          <div class="abd-ubm-left-head">
            <input type="search" class="abd-ubm-search" data-el="search" value="${escAttr(searchQuery)}" placeholder="${escAttr(L.searchPlaceholder)}" />
            ${leftActsHtml}
          </div>
          ${sidebarBodyHtml}
        </aside>
        <div class="abd-ubm-splitter" data-el="splitter">
          <button type="button" class="abd-ubm-splitter-btn" data-act="toggle-sidebar" aria-expanded="${!sidebarCollapsed}">${SPLIT_CHEVRON}</button>
        </div>
        <section class="abd-ubm-presets-col">${rightPaneHtml}</section>
      </div>
      <div class="abd-ubm-status" data-el="status">${escHtml(statusText)}</div>
    </div>`;
}
