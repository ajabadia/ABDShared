/**
 * @file unifiedBankPresetsView.js
 * @brief Renderer HTML de la ficha del banco seleccionado y la rejilla de presets con categorías y favoritos.
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { BANK_ICONS } from '../bank/bankIcons.js';
import { highlightMatch } from './sidebarSplitter.js';

export function renderStarSvg(filled) {
  const fill = filled ? 'currentColor' : 'none';
  return `<svg class="abd-ubm-star" viewBox="0 0 16 16" fill="${fill}" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><polygon points="8,1.5 10,5.8 14.7,6.3 11.2,9.5 12.1,14.2 8,11.8 3.9,14.2 4.8,9.5 1.3,6.3 6,5.8"/></svg>`;
}

function isPresetFavorited(p, slotIdx, bankRel, presetFavorites) {
  return Boolean(p?.isFavorite || presetFavorites?.has?.(`${bankRel}::${slotIdx}`));
}

function collectDynamicCategories(presets = []) {
  const counts = new Map();
  for (const p of presets) {
    const cat = String(p?.category || '').trim();
    if (!cat) continue;
    counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, count]) => ({ name, count }));
}

const VIEW_GRID_SVG = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="1.5" y="1.5" width="5.5" height="5.5" rx="1"/><rect x="9" y="1.5" width="5.5" height="5.5" rx="1"/><rect x="1.5" y="9" width="5.5" height="5.5" rx="1"/><rect x="9" y="9" width="5.5" height="5.5" rx="1"/></svg>';
const VIEW_LIST_SVG = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><line x1="2" y1="3.5" x2="14" y2="3.5"/><line x1="2" y1="8" x2="14" y2="8"/><line x1="2" y1="12.5" x2="14" y2="12.5"/></svg>';

function renderCategoryBar({ presets, categories, activeCategory, favCount, favPresetsOnly, presetSearchQuery = '', presetViewMode = 'grid', L }) {
  if (!presets.length) return '';
  const searchInp = `<input type="search" class="abd-ubm-search abd-ubm-preset-search" data-el="preset-search" value="${escAttr(presetSearchQuery)}" placeholder="${escAttr(L.searchPresetsPlaceholder || L.searchPlaceholder)}" />`;
  const favChip = `<button type="button" class="abd-ubm-chip${favPresetsOnly ? ' is-active' : ''}" data-act="toggle-fav-presets">${renderStarSvg(favPresetsOnly)} ${escHtml(L.favoritesFilter)} (${favCount})</button>`;
  const viewToggle = `<div class="abd-ubm-view-toggle" role="group" aria-label="View mode">
    <button type="button" class="abd-ubm-mini-btn abd-ubm-icon-btn${presetViewMode !== 'list' ? ' is-active' : ''}" data-act="preset-view-mode" data-view="grid" title="${escAttr(L.viewGridTitle || 'Vista Matriz / Grid View')}" aria-pressed="${presetViewMode !== 'list'}">${VIEW_GRID_SVG}</button>
    <button type="button" class="abd-ubm-mini-btn abd-ubm-icon-btn${presetViewMode === 'list' ? ' is-active' : ''}" data-act="preset-view-mode" data-view="list" title="${escAttr(L.viewListTitle || 'Vista Lista / List View')}" aria-pressed="${presetViewMode === 'list'}">${VIEW_LIST_SVG}</button>
  </div>`;
  if (!categories.length) return `<div class="abd-ubm-cat-bar">${searchInp}${favChip}${viewToggle}</div>`;
  const allChip = `<button type="button" class="abd-ubm-chip${activeCategory === 'all' && !favPresetsOnly ? ' is-active' : ''}" data-cat="all">${escHtml(L.allCategories)} (${presets.length})</button>`;
  const catChips = categories.map((c) => {
    const cls = activeCategory === c.name ? 'abd-ubm-chip is-active' : 'abd-ubm-chip';
    return `<button type="button" class="${cls}" data-cat="${escAttr(c.name)}">${escHtml(c.name)} (${c.count})</button>`;
  }).join('');
  return `<div class="abd-ubm-cat-bar">${searchInp}${favChip}${allChip}${catChips}${viewToggle}</div>`;
}

function renderFichaActions({
  selectedBank, presetCount = 0, isBankFavorite = false, hasDeleteBank, confirmDeleteRel, hasExportBank, hasLoadBank = true,
  hasFetchFromHardware, hasSendToHardware, hwStatus, selectedTarget, L,
}) {
  const rel = escAttr(selectedBank.relPath);
  const isConfirmDel = confirmDeleteRel === selectedBank.relPath;
  const favBankBtn = `<button type="button" class="abd-ubm-btn abd-ubm-star-btn${isBankFavorite ? ' is-active' : ''}" data-act="fav" data-rel="${rel}" title="${escAttr(L.favorite)}">${renderStarSvg(isBankFavorite)}</button>`;
  const propsBtn = selectedBank.isBuiltIn ? '' : `<button type="button" class="abd-ubm-btn" data-act="props" data-rel="${rel}">${escHtml(L.editProps)}</button>`;
  const delBtn = (!selectedBank.isBuiltIn && hasDeleteBank)
    ? `<button type="button" class="abd-ubm-btn${isConfirmDel ? ' is-danger' : ''}" data-act="delete-bank" data-rel="${rel}">${escHtml(isConfirmDel ? L.confirmDeleteBtn : L.deleteBankBtn)}</button>`
    : '';
  const expBtn = hasExportBank ? `<button type="button" class="abd-ubm-btn" data-act="export-bank" data-rel="${rel}">${escHtml(L.exportBankBtn)}</button>` : '';
  const specsBtn = selectedBank.modelId ? `<button type="button" class="abd-ubm-btn" data-act="open-specs" data-rel="${rel}">${escHtml(L.specsBtn)}</button>` : '';
  const toolsBtn = presetCount > 0 ? `<button type="button" class="abd-ubm-btn" data-act="bank-tools" data-rel="${rel}">${escHtml(L.toolsBtn)}</button>` : '';
  const hwOnline = Boolean(hwStatus?.connected);
  const hwTitle = hwOnline ? (hwStatus.deviceName || L.hwConnected) : L.hwDisconnected;
  const fetchBtn = hasFetchFromHardware
    ? `<button type="button" class="abd-ubm-btn" data-act="fetch-hw"${hwOnline ? '' : ' disabled'} title="${escAttr(hwTitle)}">${escHtml(L.fetchHwBtn)}</button>`
    : '';
  const canWriteTarget = selectedTarget ? selectedTarget.writable !== false : true;
  const sendHwDisabled = !hwOnline || !canWriteTarget;
  const sendHwBtn = hasSendToHardware
    ? `<button type="button" class="abd-ubm-btn" data-act="send-hw" data-rel="${rel}"${sendHwDisabled ? ' disabled' : ''} title="${escAttr(hwTitle)}">${escHtml(L.sendHwBtn)}</button>`
    : '';
  const sendBankBtn = hasLoadBank
    ? `<button type="button" class="abd-ubm-btn is-primary" data-act="send-bank" data-rel="${rel}">${escHtml(L.sendBankBtn)}</button>`
    : '';
  return `${favBankBtn}${propsBtn}${delBtn}${expBtn}${specsBtn}${toolsBtn}${fetchBtn}${sendHwBtn}${sendBankBtn}`;
}

export function renderPresetsPane({
  selectedBank, presets = [], selectedPresetIndex = -1, searchQuery = '', presetSearchQuery = '', activeCategory = 'all', presetViewMode = 'grid',
  presetFavorites = new Set(), isBankFavorite = false, favPresetsOnly = false, modelCoverUrl = '', bankSlotLimit = 0, compatibleNames = [],
  compareSlotA = null, hasSendToHardware = false, hasFetchFromHardware = false,
  hasExportBank = false, hasExportPreset = false, hasLoadBank = true, hasLoadSlot = true,
  hasEditPreset = false, hasReorderPreset = false, hasDeleteBank = false,
  confirmDeleteRel = '', hwStatus = { connected: false, deviceName: '' }, selectedTarget = null, L,
}) {
  if (!selectedBank) return `<div class="abd-ubm-empty">${escHtml(L.selectBankHint)}</div>`;
  const categories = collectDynamicCategories(presets);
  const effectiveCat = activeCategory !== 'all' && categories.some((c) => c.name === activeCategory) ? activeCategory : 'all';
  const q = String(presetSearchQuery || '').trim().toLowerCase();
  const hlQuery = String(presetSearchQuery || searchQuery || '').trim();
  const hlLow = hlQuery.toLowerCase();
  let favCount = 0;
  const filtered = presets.filter((p, idx) => {
    const slotIdx = Number.isFinite(Number(p?.index)) ? Number(p.index) : idx;
    const isFav = isPresetFavorited(p, slotIdx, selectedBank.relPath, presetFavorites);
    if (isFav) favCount += 1;
    if (favPresetsOnly && !isFav) return false;
    if (effectiveCat !== 'all' && String(p?.category || '').trim() !== effectiveCat) return false;
    if (!q) return true;
    const hay = `${p?.name || ''} ${p?.category || ''} ${p?.author || p?.patchData?.author || ''} ${p?.notes || p?.patchData?.notes || ''} ${p?.slotLabel || ''}`.toLowerCase();
    return hay.includes(q);
  });

  const cover = selectedBank.coverDataUrl || selectedBank.libraryCoverDataUrl || modelCoverUrl || '';
  const coverHtml = cover
    ? `<img class="abd-ubm-thumb-img" src="${escAttr(cover)}" alt="${escAttr(selectedBank.name)}" />`
    : `<div class="abd-ubm-thumb-icon">${BANK_ICONS.database}</div>`;
  const subParts = [selectedBank.author, selectedBank.libraryName, L[selectedBank.origin] || selectedBank.origin].filter(Boolean);
  const fmtBadge = selectedBank.presetFormat === 'native' ? 'NATIVE PRO' : (selectedBank.presetFormat === 'sysex' ? 'SYSEX' : '');
  const tagsHtml = [
    ...(fmtBadge ? [`<span class="abd-ubm-tag">${fmtBadge}</span>`] : []),
    ...(selectedBank.tags || []).map((t) => `<span class="abd-ubm-tag">${escHtml(t)}</span>`),
  ].join('');
  const actionsHtml = renderFichaActions({
    selectedBank, presetCount: presets.length, isBankFavorite, hasDeleteBank, confirmDeleteRel, hasExportBank, hasLoadBank,
    hasFetchFromHardware, hasSendToHardware, hwStatus, selectedTarget, L,
  });

  const canMenu = presets.length > 0 || hasExportPreset || (!selectedBank.isBuiltIn && hasEditPreset);
  const canDrag = !selectedBank.isBuiltIn && hasReorderPreset;
  const rows = filtered.length
    ? filtered.map((p, idx) => {
        const slotIdx = Number.isFinite(Number(p.index)) ? Number(p.index) : idx;
        const label = p.slotLabel || String(slotIdx + 1).padStart(3, '0');
        const isCur = slotIdx === selectedPresetIndex;
        const isCmpA = Boolean(compareSlotA && compareSlotA.bank?.relPath === selectedBank.relPath && compareSlotA.slotIdx === slotIdx);
        const isFav = isPresetFavorited(p, slotIdx, selectedBank.relPath, presetFavorites);
        const favBtn = `<button type="button" class="abd-ubm-mini-btn abd-ubm-star-btn${isFav ? ' is-active' : ''}" data-act="fav-preset" data-preset-idx="${slotIdx}" title="${escAttr(L.favorite)}">${renderStarSvg(isFav)}</button>`;
        const proHtml = p.isPro ? `<span class="abd-ubm-tag is-pro">${escHtml(L.proBadge)}</span>` : '';
        const catHtml = p.category ? `<span class="abd-ubm-tag">${highlightMatch(p.category, hlQuery)}</span>` : '';
        const rowHay = `${p?.name || ''} ${p?.category || ''} ${p?.author || p?.patchData?.author || ''} ${p?.notes || p?.patchData?.notes || ''} ${label}`.toLowerCase();
        const isHit = isCmpA || Boolean(hlLow && rowHay.includes(hlLow));
        const menuHtml = canMenu
          ? `<button type="button" class="abd-ubm-mini-btn" data-act="preset-menu" data-preset-idx="${slotIdx}">${escHtml(L.presetMenuBtn)}</button>`
          : '';
        const loadHtml = hasLoadSlot
          ? `<button type="button" class="abd-ubm-mini-btn${isCur ? ' is-active' : ''}" data-act="load-preset" data-preset-idx="${slotIdx}">${escHtml(L.loadPresetBtn)}</button>`
          : '';
        const metaSub = presetViewMode === 'list' ? String(p.author || p.patchData?.author || p.notes || p.patchData?.notes || '').trim() : '';
        const metaSubHtml = metaSub ? `<span class="abd-ds-sub">${escHtml(metaSub)}</span>` : '';
        return `
          <div class="abd-ubm-preset-row${isCur ? ' is-selected' : ''}${isHit ? ' is-search-hit' : ''}" data-preset-idx="${slotIdx}"${canDrag ? ' draggable="true"' : ''}>
            <span class="abd-ds-num">${escHtml(label)}</span>
            ${favBtn}${proHtml}
            <span class="abd-ds-name" title="${escAttr(p.name)}">${highlightMatch(p.name || `Patch ${slotIdx + 1}`, hlQuery)}</span>
            ${metaSubHtml}${catHtml}${menuHtml}${loadHtml}
          </div>`;
      }).join('')
    : `<div class="abd-ubm-empty">${escHtml(q ? (L.noResults || L.empty) : L.empty)}</div>`;

  const compareBarHtml = compareSlotA
    ? `<div class="abd-ubm-compare-bar" data-el="compare-bar"><span><strong>A:</strong> ${escHtml(compareSlotA.preset?.name || `Patch ${compareSlotA.slotIdx + 1}`)} · <em>${escHtml(L.compareSelectBHint || 'Pick second preset (⋯ → Compare with A)')}</em></span><button type="button" class="abd-ubm-mini-btn" data-act="clear-compare">${escHtml(L.cancelBtn || 'Cancel')}</button></div>`
    : '';

  return `
    <div class="abd-ubm-ficha">
      <div class="abd-ubm-ficha-cover" data-act="zoom-cover" data-rel="${escAttr(selectedBank.relPath)}" title="${escAttr(selectedBank.name)}">${coverHtml}</div>
      <div class="abd-ubm-ficha-meta">
        <div><strong class="abd-ubm-pane-title">${escHtml(selectedBank.name)}</strong><span class="abd-ubm-card-sub"> (${bankSlotLimit > 0 ? `${presets.length}/${bankSlotLimit}` : presets.length} ${escHtml(L.presetsCount)})</span></div>
        ${subParts.length ? `<span class="abd-ubm-card-sub">${escHtml(subParts.join(' · '))}</span>` : ''}
        ${compatibleNames.length ? `<span class="abd-ubm-card-sub">${escHtml(L.compatibleWith)}: ${escHtml(compatibleNames.join(', '))}</span>` : ''}
        ${selectedBank.description ? `<p class="abd-ubm-ficha-desc">${escHtml(selectedBank.description)}</p>` : ''}
        ${tagsHtml ? `<div class="abd-ubm-ficha-tags">${tagsHtml}</div>` : ''}
      </div>
      <div class="abd-ubm-pane-acts">${actionsHtml}</div>
    </div>
    ${compareBarHtml}
    ${renderCategoryBar({ presets, categories, activeCategory: effectiveCat, favCount, favPresetsOnly, presetSearchQuery, presetViewMode, L })}
    <div class="abd-ubm-presets-grid${presetViewMode === 'list' ? ' is-list' : ''}">${rows}</div>`;
}
