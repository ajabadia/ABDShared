/**
 * @file unifiedBankTreeView.js
 * @brief Árbol lateral colapsable Marca > Modelo y canvas visual 3 niveles (Marca > Modelo > Banco) para Standalone.
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { BANK_ICONS } from '../bank/bankIcons.js';
import { highlightMatch } from './sidebarSplitter.js';

const CHEVRON_SVG = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 6 15 12 9 18"/></svg>';

export function renderTreeSidebarHtml({
  modelId = 'multi', banks = [], treeBanks = null, modelCatalog = [], activeBrand = 'all', activeModel = 'all',
  selectedBankRel = '', searchQuery = '', collapsedBrands = new Set(), collapsedModels = new Set(),
  showAllModels = false, isLightTheme = false, hasEditCatalog = false, L,
}) {
  const q = String(searchQuery || '').trim().toLowerCase();
  const visibleBanks = Array.isArray(treeBanks) ? treeBanks : banks;
  const banksByModel = new Map();
  for (const b of visibleBanks) {
    if (!b?.modelId) continue;
    if (!banksByModel.has(b.modelId)) banksByModel.set(b.modelId, []);
    banksByModel.get(b.modelId).push(b);
  }
  const brands = new Map();
  const ensureBrand = (brand, logo) => {
    if (!brands.has(brand)) brands.set(brand, { brand, logo: logo || '', total: 0, models: new Map() });
    const entry = brands.get(brand);
    if (!entry.logo && logo) entry.logo = logo;
    return entry;
  };
  for (const m of modelCatalog) {
    if (!m?.modelId) continue;
    const count = (banksByModel.get(m.modelId) || []).length;
    const matchText = q && `${m.brand || ''} ${m.modelName || ''}`.toLowerCase().includes(q);
    if (q ? (count === 0 && !matchText) : (!showAllModels && !m.custom && count === 0)) continue;
    const logo = isLightTheme ? (m.brandLogoLightUrl || m.brandLogoUrl) : m.brandLogoUrl;
    const grp = ensureBrand(m.brand || 'ABDSynths', logo);
    grp.models.set(m.modelId, { id: m.modelId, brand: m.brand || 'ABDSynths', name: m.modelName || m.modelId, count });
    grp.total += count;
  }
  for (const b of visibleBanks) {
    if (!b?.modelId) continue;
    const grp = ensureBrand(b.brand || 'Other', '');
    if (!grp.models.has(b.modelId)) {
      const cnt = (banksByModel.get(b.modelId) || []).length;
      grp.models.set(b.modelId, { id: b.modelId, brand: b.brand || 'Other', name: b.modelName || b.modelId, count: cnt });
      grp.total += cnt;
    }
  }
  const isMulti = !modelId || modelId === 'multi';
  const totalModels = Array.from(brands.values()).reduce((s, g) => s + g.models.size, 0);
  const showBrandLevel = isMulti || brands.size > 1;
  const showModelLevel = isMulti || totalModels > 1;

  const renderBankLeaf = (b) => `<button type="button" class="abd-ubm-bank-row abd-ubm-tree-bank${b.relPath === selectedBankRel ? ' is-selected' : ''}${q ? ' is-search-hit' : ''}" data-rel="${escAttr(b.relPath)}" title="${escAttr(b.name)}">${highlightMatch(b.name, q)}</button>`;

  const renderModelNode = (m) => {
    const modelBanks = banksByModel.get(m.id) || [];
    const isOpen = !collapsedModels.has(m.id);
    const chev = modelBanks.length
      ? `<button type="button" class="abd-ubm-tree-chev${isOpen ? ' is-open' : ''}" data-act="toggle-model" data-toggle-model="${escAttr(m.id)}" aria-expanded="${isOpen}">${CHEVRON_SVG}</button>`
      : '<span class="abd-ubm-tree-chev is-empty"></span>';
    const leaves = isOpen && modelBanks.length ? `<div class="abd-ubm-tree-banks">${modelBanks.map(renderBankLeaf).join('')}</div>` : '';
    return `
      <div class="abd-ubm-tree-model">
        <div class="abd-ubm-tree-node-row">${chev}<button type="button" class="abd-ubm-tree-item${activeModel === m.id ? ' is-active' : ''}" data-model-filter="${escAttr(m.id)}" data-model-brand="${escAttr(m.brand || '')}"><span>${highlightMatch(m.name, q)}</span><span class="abd-ubm-tree-cnt">${modelBanks.length}</span></button></div>
        ${leaves}
      </div>`;
  };

  let bodyHtml = '';
  if (showBrandLevel) {
    bodyHtml = Array.from(brands.values()).map((g) => {
      const logoImg = g.logo ? `<img class="abd-ubm-brand-logo" src="${escAttr(g.logo)}" alt="${escAttr(g.brand)}" />` : '';
      const isBrandAct = activeBrand === g.brand && activeModel === 'all';
      const isOpen = !collapsedBrands.has(g.brand);
      const modelsHtml = isOpen ? `<div class="abd-ubm-tree-models">${Array.from(g.models.values()).map(renderModelNode).join('')}</div>` : '';
      return `
        <div class="abd-ubm-tree-brand">
          <div class="abd-ubm-tree-node-row">
            <button type="button" class="abd-ubm-tree-chev${isOpen ? ' is-open' : ''}" data-act="toggle-brand" data-toggle-brand="${escAttr(g.brand)}" aria-expanded="${isOpen}">${CHEVRON_SVG}</button>
            <button type="button" class="abd-ubm-tree-brand-btn${isBrandAct ? ' is-active' : ''}" data-brand="${escAttr(g.brand)}">${logoImg}<span>${highlightMatch(g.brand, q)}</span></button>
            <span class="abd-ubm-tree-cnt">${g.total}</span>
          </div>${modelsHtml}
        </div>`;
    }).join('');
  } else if (showModelLevel) {
    bodyHtml = Array.from(brands.values()).flatMap((g) => Array.from(g.models.values())).map(renderModelNode).join('');
  } else {
    bodyHtml = visibleBanks.length
      ? `<div class="abd-ubm-tree-banks is-flat">${visibleBanks.map(renderBankLeaf).join('')}</div>`
      : '';
  }
  if (!bodyHtml) bodyHtml = `<div class="abd-ubm-empty">${escHtml(q ? (L.noResults || L.empty) : (L.emptyWorkspace || L.empty))}</div>`;

  const toggleLabel = showAllModels ? L.treeOnlyWithBanks : `${L.treeShowAll} (${modelCatalog.length})`;
  const newModelBtn = hasEditCatalog && isMulti ? `<button type="button" class="abd-ubm-mini-btn" data-act="new-model">${escHtml(L.newModelBtn)}</button>` : '';
  const showAllBtn = isMulti ? `<button type="button" class="abd-ubm-mini-btn" data-act="toggle-all-models">${escHtml(toggleLabel)}</button>` : '';
  const headHtml = (showBrandLevel || showModelLevel) ? `
    <div class="abd-ubm-tree-head">
      <button type="button" class="abd-ubm-chip${activeBrand === 'all' && activeModel === 'all' ? ' is-active' : ''}" data-brand="all">${escHtml(L.all)} (${visibleBanks.length})</button>
      <div class="abd-ubm-pane-acts">${newModelBtn}${showAllBtn}</div>
    </div>` : '';
  return `<div class="abd-ubm-tree">${headHtml}${bodyHtml}</div>`;
}

export function renderStandaloneCanvasHtml({
  banks = [], filteredBanks = [], modelCatalog = [], contracts = [], activeBrand = 'all', activeModel = 'all',
  searchQuery = '', showAllModels = false, outOfPlaceCount = 0, hasNewBank = true, hasEditCatalog = false, isLightTheme = false, L,
}) {
  const q = String(searchQuery || '').trim().toLowerCase();
  const newBtn = hasNewBank ? `<button type="button" class="abd-ubm-btn is-primary" data-act="new-bank">${escHtml(L.newBankBtn)}</button>` : '';
  const orgBtn = outOfPlaceCount > 0 ? `<button type="button" class="abd-ubm-btn is-warn" data-act="organize">${escHtml(L.organizeBtn)} (${outOfPlaceCount})</button>` : '';
  const commonActs = `${newBtn}<button type="button" class="abd-ubm-btn" data-act="import">${escHtml(L.importBtn)}</button>${orgBtn}<button type="button" class="abd-ubm-btn" data-act="refresh">${escHtml(L.refreshBtn)}</button>`;

  if (activeModel !== 'all') {
    const model = modelCatalog.find((m) => m.modelId === activeModel) || { modelId: activeModel, modelName: activeModel, brand: activeBrand };
    const c = contracts.find((x) => x?.modelId === activeModel);
    const thumb = model.modelCoverUrl ? `<img class="abd-ubm-thumb-img" src="${escAttr(model.modelCoverUrl)}" alt="${escAttr(model.modelName)}" />` : BANK_ICONS.database;
    const capTxt = c?.programsPerBank ? `${c.programsPerBank} ${L.presetsCount}` : '';
    const cards = filteredBanks.length
      ? filteredBanks.map((b) => {
          const cov = b.coverDataUrl || b.libraryCoverDataUrl || model.modelCoverUrl || '';
          const img = cov ? `<img src="${escAttr(cov)}" alt="${escAttr(b.name)}" />` : BANK_ICONS.database;
          const tags = (b.tags || []).slice(0, 4).map((t) => `<span class="abd-ubm-tag">${escHtml(t)}</span>`).join('');
          return `
            <button type="button" class="abd-ubm-bank-card" data-rel="${escAttr(b.relPath)}">
              <div class="abd-ubm-model-thumb">${img}</div>
              <strong class="abd-ubm-card-title">${highlightMatch(b.name, q)}</strong>
              <span class="abd-ubm-card-sub">${escHtml([b.author || b.libraryName, L[b.origin] || b.origin].filter(Boolean).join(' · '))}</span>
              ${tags ? `<div class="abd-ubm-ficha-tags">${tags}</div>` : ''}
            </button>`;
        }).join('')
      : `<div class="abd-ubm-empty">${escHtml(q ? (L.noResults || L.empty) : L.empty)}</div>`;
    const editModelBtn = hasEditCatalog ? `<button type="button" class="abd-ubm-btn" data-act="edit-model">${escHtml(L.editModelBtn)}</button>` : '';
    return `
      <div class="abd-ubm-ficha">
        <div class="abd-ubm-ficha-cover">${thumb}</div>
        <div class="abd-ubm-ficha-meta">
          <strong class="abd-ubm-pane-title">${escHtml(model.modelName)}</strong>
          <span class="abd-ubm-card-sub">${escHtml([model.brand, capTxt, `${filteredBanks.length} ${L.all}`].filter(Boolean).join(' · '))}</span>
        </div>
        <div class="abd-ubm-pane-acts"><button type="button" class="abd-ubm-btn" data-act="open-specs">${escHtml(L.specsBtn)}</button>${editModelBtn}${commonActs}</div>
      </div>
      <div class="abd-ubm-cards-grid">${cards}</div>`;
  }

  const counts = new Map();
  for (const b of (q ? filteredBanks : banks)) if (b?.modelId) counts.set(b.modelId, (counts.get(b.modelId) || 0) + 1);
  const models = modelCatalog.filter((m) => {
    if (activeBrand !== 'all' && m.brand !== activeBrand) return false;
    const cnt = counts.get(m.modelId) || 0;
    if (q) return cnt > 0 || `${m.brand || ''} ${m.modelName || ''}`.toLowerCase().includes(q);
    return showAllModels || m.custom || cnt > 0;
  });
  const cards = models.length
    ? models.map((m) => {
        const cnt = counts.get(m.modelId) || 0;
        const c = contracts.find((x) => x?.modelId === m.modelId);
        const cap = c?.programsPerBank ? `${c.programsPerBank}/${L.presetsCount}` : '';
        const img = m.modelCoverUrl ? `<img src="${escAttr(m.modelCoverUrl)}" alt="${escAttr(m.modelName)}" />` : BANK_ICONS.database;
        return `
          <button type="button" class="abd-ubm-model-card" data-model-card="${escAttr(m.modelId)}">
            <div class="abd-ubm-model-thumb">${img}</div>
            <strong class="abd-ubm-card-title">${highlightMatch(m.modelName, q)}</strong>
            <span class="abd-ubm-card-sub">${escHtml([m.brand, `${cnt} banks`, cap].filter(Boolean).join(' · '))}</span>
          </button>`;
      }).join('')
    : `<div class="abd-ubm-empty">${escHtml(q ? (L.noResults || L.empty) : L.empty)}</div>`;

  const brandSample = activeBrand !== 'all' ? modelCatalog.find((m) => m.brand === activeBrand) : null;
  const brandLogo = brandSample ? (isLightTheme ? (brandSample.brandLogoLightUrl || brandSample.brandLogoUrl) : brandSample.brandLogoUrl) : '';
  const brandThumb = brandLogo ? `<div class="abd-ubm-ficha-cover"><img class="abd-ubm-thumb-img" src="${escAttr(brandLogo)}" alt="${escAttr(activeBrand)}" /></div>` : '';
  const editBrandBtn = hasEditCatalog && activeBrand !== 'all' ? `<button type="button" class="abd-ubm-btn" data-act="edit-brand">${escHtml(L.editBrandBtn)}</button>` : '';
  const newModelBtn = hasEditCatalog ? `<button type="button" class="abd-ubm-btn" data-act="new-model">${escHtml(L.newModelBtn)}</button>` : '';

  return `
    <div class="abd-ubm-ficha">
      ${brandThumb}
      <div class="abd-ubm-ficha-meta">
        <strong class="abd-ubm-pane-title">${escHtml(activeBrand === 'all' ? L.title : activeBrand)}</strong>
        <span class="abd-ubm-card-sub">${models.length} models · ${filteredBanks.length} banks</span>
      </div>
      <div class="abd-ubm-pane-acts">${editBrandBtn}${newModelBtn}${commonActs}</div>
    </div>
    <div class="abd-ubm-cards-grid">${cards}</div>`;
}
