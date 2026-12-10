/**
 * @file unifiedBankTreeView.js
 * @brief Árbol lateral colapsable Marca > Modelo y canvas visual 3 niveles (Marca > Modelo > Banco) para Standalone.
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { BANK_ICONS } from '../bank/bankIcons.js';

export function renderTreeSidebarHtml({
  banks = [], modelCatalog = [], activeBrand = 'all', activeModel = 'all', showAllModels = false, isLightTheme = false, L,
}) {
  const countsByModel = new Map();
  for (const b of banks) if (b?.modelId) countsByModel.set(b.modelId, (countsByModel.get(b.modelId) || 0) + 1);
  const brands = new Map();
  const ensureBrand = (brand, logo) => {
    if (!brands.has(brand)) brands.set(brand, { brand, logo: logo || '', total: 0, models: new Map() });
    const entry = brands.get(brand);
    if (!entry.logo && logo) entry.logo = logo;
    return entry;
  };
  for (const m of modelCatalog) {
    if (!m?.modelId) continue;
    const count = countsByModel.get(m.modelId) || 0;
    if (!showAllModels && count === 0) continue;
    const logo = isLightTheme ? (m.brandLogoLightUrl || m.brandLogoUrl) : m.brandLogoUrl;
    const grp = ensureBrand(m.brand || 'ABDSynths', logo);
    grp.models.set(m.modelId, { id: m.modelId, name: m.modelName || m.modelId, count });
    grp.total += count;
  }
  for (const b of banks) {
    if (!b?.modelId) continue;
    const grp = ensureBrand(b.brand || 'Other', '');
    if (!grp.models.has(b.modelId)) {
      const cnt = countsByModel.get(b.modelId) || 0;
      grp.models.set(b.modelId, { id: b.modelId, name: b.modelName || b.modelId, count: cnt });
      grp.total += cnt;
    }
  }
  const toggleLabel = showAllModels ? L.treeOnlyWithBanks : `${L.treeShowAll} (${modelCatalog.length})`;
  const brandsHtml = Array.from(brands.values()).map((g) => {
    const logoImg = g.logo ? `<img class="abd-ubm-brand-logo" src="${escAttr(g.logo)}" alt="${escAttr(g.brand)}" />` : '';
    const isBrandAct = activeBrand === g.brand && activeModel === 'all';
    const modelsHtml = Array.from(g.models.values()).map((m) => `
      <button type="button" class="abd-ubm-tree-item${activeModel === m.id ? ' is-active' : ''}" data-model-filter="${escAttr(m.id)}">
        <span>${escHtml(m.name)}</span><span class="abd-ubm-tree-cnt">${m.count}</span>
      </button>`).join('');
    return `
      <details class="abd-ubm-tree-brand" open>
        <summary>
          <button type="button" class="abd-ubm-tree-brand-btn${isBrandAct ? ' is-active' : ''}" data-brand="${escAttr(g.brand)}">${logoImg}<span>${escHtml(g.brand)}</span></button>
          <span class="abd-ubm-tree-cnt">${g.total}</span>
        </summary>
        <div class="abd-ubm-tree-models">${modelsHtml}</div>
      </details>`;
  }).join('');
  return `
    <div class="abd-ubm-tree">
      <div class="abd-ubm-tree-head">
        <button type="button" class="abd-ubm-chip${activeBrand === 'all' && activeModel === 'all' ? ' is-active' : ''}" data-brand="all">${escHtml(L.all)} (${banks.length})</button>
        <button type="button" class="abd-ubm-mini-btn" data-act="toggle-all-models">${escHtml(toggleLabel)}</button>
      </div>
      ${brandsHtml}
    </div>`;
}

export function renderStandaloneCanvasHtml({
  banks = [], filteredBanks = [], modelCatalog = [], contracts = [], activeBrand = 'all', activeModel = 'all',
  showAllModels = false, outOfPlaceCount = 0, hasNewBank = true, L,
}) {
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
              <strong class="abd-ubm-card-title">${escHtml(b.name)}</strong>
              <span class="abd-ubm-card-sub">${escHtml([b.author || b.libraryName, L[b.origin] || b.origin].filter(Boolean).join(' · '))}</span>
              ${tags ? `<div class="abd-ubm-ficha-tags">${tags}</div>` : ''}
            </button>`;
        }).join('')
      : `<div class="abd-ubm-empty">${escHtml(L.empty)}</div>`;
    return `
      <div class="abd-ubm-ficha">
        <div class="abd-ubm-ficha-cover">${thumb}</div>
        <div class="abd-ubm-ficha-meta">
          <strong class="abd-ubm-pane-title">${escHtml(model.modelName)}</strong>
          <span class="abd-ubm-card-sub">${escHtml([model.brand, capTxt, `${filteredBanks.length} ${L.all}`].filter(Boolean).join(' · '))}</span>
        </div>
        <div class="abd-ubm-pane-acts">${commonActs}</div>
      </div>
      <div class="abd-ubm-cards-grid">${cards}</div>`;
  }

  const counts = new Map();
  for (const b of banks) if (b?.modelId) counts.set(b.modelId, (counts.get(b.modelId) || 0) + 1);
  const models = modelCatalog.filter((m) => (activeBrand === 'all' || m.brand === activeBrand) && (showAllModels || (counts.get(m.modelId) || 0) > 0));
  const cards = models.length
    ? models.map((m) => {
        const cnt = counts.get(m.modelId) || 0;
        const c = contracts.find((x) => x?.modelId === m.modelId);
        const cap = c?.programsPerBank ? `${c.programsPerBank}/${L.presetsCount}` : '';
        const img = m.modelCoverUrl ? `<img src="${escAttr(m.modelCoverUrl)}" alt="${escAttr(m.modelName)}" />` : BANK_ICONS.database;
        return `
          <button type="button" class="abd-ubm-model-card" data-model-card="${escAttr(m.modelId)}">
            <div class="abd-ubm-model-thumb">${img}</div>
            <strong class="abd-ubm-card-title">${escHtml(m.modelName)}</strong>
            <span class="abd-ubm-card-sub">${escHtml([m.brand, `${cnt} banks`, cap].filter(Boolean).join(' · '))}</span>
          </button>`;
      }).join('')
    : `<div class="abd-ubm-empty">${escHtml(L.empty)}</div>`;

  return `
    <div class="abd-ubm-ficha">
      <div class="abd-ubm-ficha-meta">
        <strong class="abd-ubm-pane-title">${escHtml(activeBrand === 'all' ? L.title : activeBrand)}</strong>
        <span class="abd-ubm-card-sub">${models.length} models · ${filteredBanks.length} banks</span>
      </div>
      <div class="abd-ubm-pane-acts">${commonActs}</div>
    </div>
    <div class="abd-ubm-cards-grid">${cards}</div>`;
}
