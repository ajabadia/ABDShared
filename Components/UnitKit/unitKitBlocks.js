/**
 * ABDShared — Components/UnitKit/unitKitBlocks.js
 * Declarative block renderer with basic/expanded layers, reactive `when` conditions,
 * and host-agnostic theme/control mapping via UnitKit context.
 * Strictly < 185 lines. 0 #hex/rgb literals. Zero emojis.
 */

import { createKitCard } from './unitKitCards.js';
import { mountKitSpecCell } from './unitKitControls.js';
import { getSpecDefault, resolveSpecKey } from './unitKitParamMath.js';
import { resolveUnitContext } from './unitKitRegistry.js';

const CHEVRON_SVG = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';

export function evaluateWhen(when, state = {}) {
  if (when === undefined || when === null) return true;
  if (typeof when === 'function') return Boolean(when(state));
  if (typeof when !== 'object') return true;
  for (const [key, expected] of Object.entries(when)) {
    const actual = state[key];
    if (actual === undefined) continue;
    if (Array.isArray(expected)) {
      if (!expected.some((v) => Math.abs(Number(v) - Number(actual)) < 0.01)) return false;
    } else if (Math.abs(Number(expected) - Number(actual)) >= 0.01) {
      return false;
    }
  }
  return true;
}

export function mountKitBlock(host, scope, bridge, blockSpec = {}, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const basicSpecs = Array.isArray(blockSpec.basic) ? blockSpec.basic : (blockSpec.params || []);
  const expandedSpecs = Array.isArray(blockSpec.expanded) ? blockSpec.expanded : [];
  const hasExpanded = expandedSpecs.length > 0;

  const card = createKitCard(host, {
    id: options.cardId || blockSpec.id,
    title: locale === 'es' ? (blockSpec.titleEs || blockSpec.title) : blockSpec.title,
    hasHeaderActions: hasExpanded || Boolean(options.hasHeaderActions),
  });
  if (blockSpec.id) card.cardEl.dataset.block = blockSpec.id;
  if (options.cardClass) card.cardEl.classList.add(options.cardClass);

  const basicEl = document.createElement('div');
  basicEl.className = 'abd-kit-controls abd-kit-block-basic';
  card.bodyEl.className = 'abd-kit-block-body';
  card.bodyEl.appendChild(basicEl);

  const conditionalCells = [];
  const mountSpecList = (targetEl, list) => {
    for (const spec of list) {
      const res = mountKitSpecCell(targetEl, scope, bridge, spec, { ...options, context: ctx });
      if (spec.when && res?.cell) conditionalCells.push({ spec, cell: res.cell });
    }
  };
  mountSpecList(basicEl, basicSpecs);

  let expandedEl = null;
  let expandBtn = null;
  let expanded = ctx.expandMode === 'always' || Boolean(options.defaultExpanded);
  const api = { card, basicEl, expandedEl: null, setExpanded: null, isExpanded: () => expanded, evaluateConditions: null, destroy: null };

  function setExpanded(next) {
    expanded = Boolean(next);
    card.cardEl.dataset.expanded = expanded ? 'true' : 'false';
    if (expandedEl) expandedEl.hidden = !expanded;
    if (expandBtn) {
      expandBtn.setAttribute('aria-expanded', String(expanded));
      expandBtn.classList.toggle('is-active', expanded);
    }
    options.onExpandChange?.(expanded, blockSpec, api);
  }

  if (hasExpanded) {
    expandedEl = document.createElement('div');
    expandedEl.className = 'abd-kit-controls abd-kit-block-expanded';
    expandedEl.hidden = !expanded;
    card.bodyEl.appendChild(expandedEl);
    mountSpecList(expandedEl, expandedSpecs);
    api.expandedEl = expandedEl;

    expandBtn = document.createElement('button');
    expandBtn.type = 'button';
    expandBtn.className = 'btn btn-xs btn-outline abd-kit-block-expand-btn';
    expandBtn.dataset.blockExpand = String(blockSpec.id || '');
    const expandLabel = locale === 'es' ? (options.expandLabelEs || 'Expandir bloque') : (options.expandLabel || 'Expand block');
    expandBtn.setAttribute('aria-label', expandLabel);
    expandBtn.title = expandLabel;
    expandBtn.innerHTML = CHEVRON_SVG;
    expandBtn.setAttribute('aria-expanded', String(expanded));
    expandBtn.addEventListener('click', () => {
      if (ctx.expandMode === 'drawer' && typeof options.onOpenDrawer === 'function') {
        options.onOpenDrawer(blockSpec, api);
        return;
      }
      setExpanded(!expanded);
    });
    card.actionsEl?.appendChild(expandBtn);
  }

  card.cardEl.dataset.expanded = expanded ? 'true' : 'false';

  function evaluateConditions(state = {}) {
    const merged = { ...state };
    for (const s of [...basicSpecs, ...expandedSpecs]) {
      const k = resolveSpecKey(s);
      if (merged[k] === undefined) {
        const v = bridge?.getParam?.(k);
        merged[k] = Number.isFinite(v) ? v : getSpecDefault(s);
      }
    }
    for (const entry of conditionalCells) {
      const ok = evaluateWhen(entry.spec.when, merged);
      if (entry.spec.whenMode === 'disable') {
        entry.cell.classList.toggle('is-disabled', !ok);
        entry.cell.setAttribute('aria-disabled', String(!ok));
      } else {
        entry.cell.hidden = !ok;
      }
    }
  }

  api.setExpanded = setExpanded;
  api.evaluateConditions = evaluateConditions;
  api.destroy = () => card.cardEl.remove();
  evaluateConditions(options.initialState || {});
  return api;
}
