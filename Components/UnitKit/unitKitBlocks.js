/**
 * ABDShared — Components/UnitKit/unitKitBlocks.js
 * Declarative UnitKit v2 block renderer with sub-instances, 2-state tune-sliders SVG,
 * reactive `when` conditions, and host-agnostic control mapping.
 * Strictly < 185 lines. 0 #hex/rgb literals. Zero emojis.
 */

import { createKitCard } from './unitKitCards.js';
import { mountKitSpecCell } from './unitKitControls.js';
import { getSpecDefault, resolveSpecKey } from './unitKitParamMath.js';
import { resolveUnitContext } from './unitKitRegistry.js';
const TUNE_CLOSED_SVG = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><line x1="2" y1="4" x2="14" y2="4"/><line x1="2" y1="8" x2="14" y2="8"/><line x1="2" y1="12" x2="14" y2="12"/><circle cx="6" cy="4" r="1.6" fill="var(--color-panel-bg,currentColor)"/><circle cx="10" cy="8" r="1.6" fill="var(--color-panel-bg,currentColor)"/><circle cx="6" cy="12" r="1.6" fill="var(--color-panel-bg,currentColor)"/></svg>';
const TUNE_OPEN_SVG = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><line x1="2" y1="4" x2="14" y2="4"/><line x1="2" y1="8" x2="14" y2="8"/><line x1="2" y1="12" x2="14" y2="12"/><circle cx="11" cy="4" r="2" fill="currentColor"/><circle cx="5" cy="8" r="2" fill="currentColor"/><circle cx="10" cy="12" r="2" fill="currentColor"/></svg>';
export function evaluateWhen(when, state = {}) {
  if (when === undefined || when === null) return true;
  if (typeof when === 'function') return Boolean(when(state));
  if (typeof when !== 'object') return true;
  for (const [key, expected] of Object.entries(when)) {
    const actual = state[key];
    if (actual === undefined) continue;
    if (Array.isArray(expected)) {
      if (!expected.some((v) => Math.abs(Number(v) - Number(actual)) < 0.01)) return false;
    } else if (Math.abs(Number(expected) - Number(actual)) >= 0.01) return false;
  }
  return true;
}
const collectAllSpecs = (b) => [
  ...(Array.isArray(b.basic) ? b.basic : (b.params || [])), ...(b.sharedBasic || []),
  ...(b.expanded || []), ...(b.sharedExpanded || []),
  ...((b.instances || []).flatMap((i) => [...(i.basic || []), ...(i.expanded || [])])),
];
export function mountKitBlock(host, scope, bridge, blockSpec = {}, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const instances = Array.isArray(blockSpec.instances) && blockSpec.instances.length > 0 ? blockSpec.instances : null;
  const flatBasic = Array.isArray(blockSpec.basic) ? blockSpec.basic : (blockSpec.params || []);
  const sharedBasic = Array.isArray(blockSpec.sharedBasic) ? blockSpec.sharedBasic : [];
  const flatExpanded = Array.isArray(blockSpec.expanded) ? blockSpec.expanded : [];
  const sharedExpanded = Array.isArray(blockSpec.sharedExpanded) ? blockSpec.sharedExpanded : [];
  const hasAnyExpanded = instances
    ? instances.some((i) => i.expanded?.length) || sharedExpanded.length > 0
    : flatExpanded.length > 0 || sharedExpanded.length > 0;

  const card = createKitCard(host, {
    id: options.cardId || blockSpec.id,
    title: locale === 'es' ? (blockSpec.titleEs || blockSpec.title) : blockSpec.title,
    hasHeaderActions: hasAnyExpanded || Boolean(options.hasHeaderActions),
  });
  if (blockSpec.id) card.cardEl.dataset.block = blockSpec.id;
  if (options.cardClass) card.cardEl.classList.add(options.cardClass);
  card.bodyEl.className = 'abd-kit-block-body';
  const isBtnKind = (s, z) => !['fader', 'knob', 'slider'].includes(ctx.resolveControlKind(s, z));
  const conditionalCells = [];
  const mountList = (targetEl, list, zone = 'basic') => {
    const faderMode = ctx.controlMap?.continuous === 'fader';
    const sliders = faderMode ? list.filter((s) => !isBtnKind(s, zone)) : list;
    const buttons = faderMode ? list.filter((s) => isBtnKind(s, zone)) : [];
    const mountOne = (spec) => {
      const size = zone === 'basic' && spec.cardSize ? { size: spec.cardSize } : {};
      const res = mountKitSpecCell(targetEl, scope, bridge, spec, { ...options, context: ctx, zone, ...size });
      if (spec.when && res?.cell) conditionalCells.push({ spec, cell: res.cell });
    };
    sliders.forEach(mountOne);
    if (sliders.length && buttons.length) {
      const br = document.createElement('span');
      br.className = 'abd-kit-row-break'; br.setAttribute('aria-hidden', 'true');
      targetEl.appendChild(br);
    }
    buttons.forEach(mountOne);
  };
  let activeInstId = instances ? (options.initialInstanceId || instances[0].id) : '';
  const instButtons = new Map(), basicPanes = new Map(), expandedPanes = new Map();
  if (instances && instances.length > 1) {
    const bar = document.createElement('div');
    bar.className = 'abd-kit-block-instances';
    bar.setAttribute('role', 'tablist');
    for (const inst of instances) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'abd-kit-inst-btn';
      btn.dataset.instanceId = String(inst.id);
      btn.textContent = locale === 'es' ? (inst.labelEs || inst.label) : inst.label;
      btn.addEventListener('click', () => setActiveInstance(inst.id));
      bar.appendChild(btn); instButtons.set(inst.id, btn);
    }
    card.bodyEl.appendChild(bar);
  }
  const basicEl = document.createElement('div');
  basicEl.className = 'abd-kit-controls abd-kit-block-basic';
  card.bodyEl.appendChild(basicEl);
  if (instances) {
    for (const inst of instances) {
      const pane = document.createElement('div');
      pane.className = 'abd-kit-controls abd-kit-inst-pane';
      pane.dataset.instancePane = String(inst.id);
      mountList(pane, inst.basic || [], 'basic');
      basicEl.appendChild(pane); basicPanes.set(inst.id, pane);
    }
    if (sharedBasic.length) {
      const sharedEl = document.createElement('div'); sharedEl.className = 'abd-kit-block-shared';
      const lbl = document.createElement('span'); lbl.className = 'abd-kit-shared-label';
      lbl.textContent = locale === 'es' ? (blockSpec.sharedLabelEs || blockSpec.sharedLabel || 'Común') : (blockSpec.sharedLabel || 'Shared');
      const grid = document.createElement('div'); grid.className = 'abd-kit-controls';
      mountList(grid, sharedBasic, 'basic'); sharedEl.append(lbl, grid); card.bodyEl.appendChild(sharedEl);
    }
  } else mountList(basicEl, [...flatBasic, ...sharedBasic], 'basic');
  let expandedEl = null, expandBtn = null;
  let expanded = ctx.expandMode === 'always' || Boolean(options.defaultExpanded);
  const getActiveInstance = () => (instances ? (instances.find((i) => i.id === activeInstId) || instances[0]) : null);
  const api = {
    card, basicEl, expandedEl: null, getActiveInstance, setActiveInstance: null,
    setExpanded: null, isExpanded: () => expanded, evaluateConditions: null, destroy: null,
  };

  function setExpanded(next) {
    expanded = Boolean(next);
    card.cardEl.dataset.expanded = expanded ? 'true' : 'false';
    if (expandedEl) expandedEl.hidden = !expanded;
    if (expandBtn) {
      expandBtn.setAttribute('aria-expanded', String(expanded));
      expandBtn.dataset.iconState = expanded ? 'open' : 'closed';
      expandBtn.innerHTML = expanded ? TUNE_OPEN_SVG : TUNE_CLOSED_SVG;
      expandBtn.classList.toggle('is-active', expanded);
    }
    options.onExpandChange?.(expanded, blockSpec, api);
  }
  if (hasAnyExpanded) {
    expandedEl = document.createElement('div');
    expandedEl.className = 'abd-kit-controls abd-kit-block-expanded';
    expandedEl.hidden = !expanded;
    card.bodyEl.appendChild(expandedEl);
    if (instances) {
      for (const inst of instances) {
        const ep = document.createElement('div');
        ep.className = 'abd-kit-controls abd-kit-inst-pane';
        ep.dataset.instanceExpanded = String(inst.id);
        mountList(ep, inst.expanded || [], 'expanded');
        expandedEl.appendChild(ep); expandedPanes.set(inst.id, ep);
      }
      mountList(expandedEl, sharedExpanded, 'expanded');
    } else mountList(expandedEl, [...flatExpanded, ...sharedExpanded], 'expanded');
    api.expandedEl = expandedEl;

    expandBtn = document.createElement('button');
    expandBtn.type = 'button'; expandBtn.className = 'btn btn-xs btn-outline abd-kit-block-expand-btn';
    expandBtn.dataset.blockExpand = String(blockSpec.id || '');
    const lbl = locale === 'es' ? (options.expandLabelEs || 'Ajuste fino') : (options.expandLabel || 'Detail edit');
    expandBtn.setAttribute('aria-label', lbl); expandBtn.title = lbl;
    expandBtn.addEventListener('click', () => {
      if (ctx.expandMode === 'drawer' && typeof options.onOpenDrawer === 'function') {
        options.onOpenDrawer(blockSpec, api, getActiveInstance());
        return;
      }
      setExpanded(!expanded);
    });
    card.actionsEl?.appendChild(expandBtn); setExpanded(expanded);
  }
  function setActiveInstance(nextId) {
    if (!instances || !instances.some((i) => i.id === nextId)) return;
    activeInstId = nextId;
    card.cardEl.dataset.activeInstance = activeInstId;
    for (const [id, btn] of instButtons.entries()) {
      const active = id === activeInstId;
      btn.classList.toggle('is-active', active); btn.setAttribute('aria-pressed', String(active));
    }
    for (const [id, p] of basicPanes.entries()) p.hidden = id !== activeInstId;
    for (const [id, p] of expandedPanes.entries()) p.hidden = id !== activeInstId;
    const cur = getActiveInstance();
    if (expandBtn) expandBtn.hidden = !((cur?.expanded?.length || 0) + sharedExpanded.length > 0);
    evaluateConditions(); options.onInstanceChange?.(cur, blockSpec, api);
  }
  function evaluateConditions(state = {}) {
    const merged = { ...state };
    for (const s of collectAllSpecs(blockSpec)) {
      const k = resolveSpecKey(s);
      if (merged[k] === undefined) {
        const v = bridge?.getParam?.(k);
        merged[k] = Number.isFinite(v) ? v : getSpecDefault(s);
      }
    }
    for (const entry of conditionalCells) {
      const ok = evaluateWhen(entry.spec.when, merged);
      if (entry.spec.whenMode === 'disable') {
        entry.cell.classList.toggle('is-disabled', !ok); entry.cell.setAttribute('aria-disabled', String(!ok));
      } else entry.cell.hidden = !ok;
    }
  }
  if (instances) setActiveInstance(activeInstId);
  else evaluateConditions(options.initialState || {});
  card.cardEl.dataset.expanded = expanded ? 'true' : 'false';
  api.setActiveInstance = setActiveInstance; api.setExpanded = setExpanded;
  api.evaluateConditions = evaluateConditions; api.destroy = () => card.cardEl.remove();
  return api;
}
