/**
 * @file unifiedBankFilters.js
 * @brief Bank filtering for UnifiedBankView.
 */

export function filterUnifiedBanks(state, options, { ignoreHierarchy = false } = {}) {
  const q = state.searchQuery.trim().toLowerCase();
  const brandMap = new Map((options.modelCatalog || []).map((m) => [m.modelId, m.brand]));
  return state.banks.filter((b) => {
    if (state.favBanksOnly && !state.favorites.has(b.relPath)) return false;
    if (!ignoreHierarchy && state.activeBrand !== 'all' && (b.brand || brandMap.get(b.modelId) || '') !== state.activeBrand) return false;
    if (!ignoreHierarchy && state.activeModel !== 'all' && b.modelId !== state.activeModel) return false;
    if (state.activeOrigin !== 'all' && String(b.origin || 'user').trim().toLowerCase() !== String(state.activeOrigin).trim().toLowerCase()) return false;
    if (state.selectedTags.length) {
      const bTags = new Set(b.tags || []);
      if (!state.selectedTags.every((t) => bTags.has(t))) return false;
    }
    if (!q) return true;
    const hay = `${b.name || ''} ${b.brand || ''} ${b.modelName || ''} ${b.author || ''} ${b.libraryName || ''} ${(b.tags || []).join(' ')} ${(b.presetNames || []).join(' ')}`.toLowerCase();
    return hay.includes(q) || ((b.relPath === state.selectedBankRel ? state.presets : b.presets) || []).some((p) => `${p?.name || ''} ${p?.category || ''}`.toLowerCase().includes(q));
  }).sort((a, b) => {
    const favA = state.favorites?.has?.(a.relPath) ? 1 : 0;
    const favB = state.favorites?.has?.(b.relPath) ? 1 : 0;
    if (favA !== favB) return favB - favA;
    const nameA = String(a.bankName || a.name || a.relPath || '');
    const nameB = String(b.bankName || b.name || b.relPath || '');
    return nameA.localeCompare(nameB, undefined, { numeric: true, sensitivity: 'base' });
  });
}
