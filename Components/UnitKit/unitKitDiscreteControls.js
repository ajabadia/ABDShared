/**
 * ABDShared — Components/UnitKit/unitKitDiscreteControls.js
 * Select and segmented control mounters with discrete alias tracking.
 * Strictly < 200 lines.
 */

import { resolveUnitContext } from './unitKitRegistry.js';
import {
  getSpecDefault, kitRoundSym, resolveSpecKey, resolveSpecLabel, safeSetBridgeParam,
} from './unitKitParamMath.js';

function createCell(host, spec, variantClass = '') {
  const key = resolveSpecKey(spec);
  const cell = document.createElement('div');
  cell.className = `abd-kit-cell${variantClass ? ` ${variantClass}` : ''}${spec.disabled ? ' is-disabled' : ''}`;
  if (key && cell.dataset) cell.dataset.paramId = key;
  if (spec.id && spec.id !== key && cell.dataset) cell.dataset.cddId = spec.id;
  if (spec.disabled) cell.setAttribute('aria-disabled', 'true');
  if (host) host.appendChild(cell);
  return cell;
}

function createDiscreteAliasTracker(spec, items, bridge) {
  const nearestIndex = (want) => {
    let bestIdx = 0;
    let bestDist = Infinity;
    items.forEach((o, i) => {
      const d = Math.abs(Number(o.value) - want);
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    });
    return bestIdx;
  };
  const resolveRaw = (raw) => Number(spec.aliases?.[Number(raw)] ?? raw);
  const aliasByte = new Map();
  let lastPatchRevision = null;
  const syncPatchRevision = () => {
    const revision = Number(bridge?.patchRevision);
    if (Number.isFinite(revision) && revision !== lastPatchRevision) {
      aliasByte.clear();
      lastPatchRevision = revision;
    }
  };
  const noteRaw = (raw) => {
    syncPatchRevision();
    const byte = Math.round(Number(raw));
    const shownVal = resolveRaw(byte);
    if (shownVal !== byte) aliasByte.set(shownVal, byte);
    return shownVal;
  };
  const writeValueFor = (idx) => {
    syncPatchRevision();
    const val = Number(items[idx]?.value ?? idx);
    return aliasByte.get(val) ?? val;
  };
  return { nearestIndex, noteRaw, writeValueFor };
}

export function mountKitSelect(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const key = resolveSpecKey(spec);
  const cell = createCell(host, spec, 'abd-kit-cell--wide');
  const SelectCtor = ctx.resolveComponent('select');
  const optsList = (spec.choices || spec.options || []).map((c, idx) => (
    typeof c === 'object'
      ? { value: c.value ?? idx, label: locale === 'es' ? (c.labelEs || c.label) : c.label, note: c.note }
      : { value: idx, label: String(c) }
  ));
  const tracker = createDiscreteAliasTracker(spec, optsList, bridge);
  let shownIdx = tracker.nearestIndex(tracker.noteRaw(kitRoundSym(getSpecDefault(spec))));
  const sel = new SelectCtor(cell, {
    id: spec.domId, label: resolveSpecLabel(spec, locale, options.t), skin: ctx.skin,
    options: optsList.map((o) => (o.note ? { label: o.label, note: o.note } : o.label)),
    value: shownIdx,
    onChange: (idx) => {
      if (idx === shownIdx) return;
      const write = tracker.writeValueFor(idx);
      shownIdx = idx;
      safeSetBridgeParam(bridge, key, write);
      options.onParamInput?.(key, write, spec);
    },
  });
  scope?.register(key, sel, (raw) => {
    shownIdx = tracker.nearestIndex(tracker.noteRaw(raw));
    sel.setValue?.(shownIdx);
  });
  return { cell, control: sel };
}

export function mountKitSegmented(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const key = resolveSpecKey(spec);
  const cell = createCell(host, spec, 'abd-kit-cell--wide');
  const SegCtor = ctx.resolveComponent('segmented');
  const items = (spec.choices || spec.options || []).map((c, idx) => (
    typeof c === 'object'
      ? { value: c.value ?? idx, label: locale === 'es' ? (c.labelEs || c.label) : c.label, glyph: c.glyph || c.svg, disabled: c.disabled, note: c.note }
      : { value: idx, label: String(c) }
  ));
  const tracker = createDiscreteAliasTracker(spec, items, bridge);
  let shownIdx = tracker.nearestIndex(tracker.noteRaw(kitRoundSym(getSpecDefault(spec))));
  const seg = new SegCtor(cell, {
    id: spec.domId, label: resolveSpecLabel(spec, locale, options.t), skin: ctx.skin, variant: options.variant || spec.variant,
    options: items.map((it) => (it.glyph || it.disabled || it.note ? { label: it.label, glyph: it.glyph, disabled: it.disabled, note: it.note } : it.label)),
    value: shownIdx,
    onChange: (idx) => {
      if (idx === shownIdx) return;
      const write = tracker.writeValueFor(idx);
      shownIdx = idx;
      safeSetBridgeParam(bridge, key, write);
      options.onParamInput?.(key, write, spec);
    },
  });
  if (options.compact || spec.compact || options.variant === 'compact' || spec.variant === 'compact') {
    cell.classList.add('abd-segmented--compact');
  }
  scope?.register(key, seg, (raw) => {
    shownIdx = tracker.nearestIndex(tracker.noteRaw(raw));
    seg.setValue?.(shownIdx);
  });
  return { cell, control: seg };
}
