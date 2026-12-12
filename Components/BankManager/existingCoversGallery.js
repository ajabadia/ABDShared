/**
 * @file existingCoversGallery.js
 * @brief Galería deduplicada de portadas existentes en el workspace, ordenada por equipo > fabricante > otros.
 */

import { escAttr, escHtml } from '../../Utils/escape.js';

const norm = (v) => String(v || '').trim().toLowerCase();

export function collectExistingCovers(banks = [], currentBank = {}) {
  const curModel = norm(currentBank?.modelId);
  const curBrand = norm(currentBank?.brand);
  const byKey = new Map();

  for (const b of banks || []) {
    const url = String(b?.coverDataUrl || '');
    if (!/^data:image\//i.test(url)) continue;
    const key = b.coverHash || url;
    const m = norm(b.modelId);
    const br = norm(b.brand);
    const tier = curModel && m === curModel ? 0 : (curBrand && br === curBrand ? 1 : 2);
    const prev = byKey.get(key);
    if (prev) {
      prev.count += 1;
      if (tier < prev.tier) prev.tier = tier;
    } else {
      byKey.set(key, {
        key,
        coverHash: b.coverHash || '',
        coverDataUrl: url,
        count: 1,
        sampleName: String(b.name || b.modelName || 'Cover'),
        tier,
      });
    }
  }

  const all = Array.from(byKey.values());
  const sortFn = (a, b) => (b.count - a.count) || a.sampleName.localeCompare(b.sampleName);
  const tierMeta = [
    { tier: 0, id: 'sameModel', labelKey: 'coverGroupSameModel', fallback: 'Same model' },
    { tier: 1, id: 'sameBrand', labelKey: 'coverGroupSameBrand', fallback: 'Same brand' },
    { tier: 2, id: 'other', labelKey: 'coverGroupOther', fallback: 'Other banks' },
  ];
  const groups = tierMeta
    .map((tm) => ({ ...tm, items: all.filter((x) => x.tier === tm.tier).sort(sortFn) }))
    .filter((g) => g.items.length > 0);

  return { total: all.length, flatItems: groups.flatMap((g) => g.items), groups };
}

export function renderExistingCoversGalleryHtml({ groups = [], selectedCoverDataUrl = '', L = {} }) {
  if (!groups.length) return '';
  return groups.map((g) => {
    const title = L[g.labelKey] || g.fallback;
    const tiles = g.items.map((it) => {
      const active = selectedCoverDataUrl && it.coverDataUrl === selectedCoverDataUrl ? ' is-active' : '';
      const tip = it.count > 1 ? `${it.sampleName} (${it.count})` : it.sampleName;
      return `<button type="button" class="abd-ubm-cover-tile${active}" data-pick-cover="${escAttr(it.key)}" title="${escAttr(tip)}"><img src="${escAttr(it.coverDataUrl)}" alt="${escAttr(it.sampleName)}" /></button>`;
    }).join('');
    return `<div><div class="abd-ubm-cover-group-title">${escHtml(title)}</div><div class="abd-ubm-cover-tiles">${tiles}</div></div>`;
  }).join('');
}
