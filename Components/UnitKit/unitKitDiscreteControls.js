/**
 * ABDShared — Components/UnitKit/unitKitDiscreteControls.js
 * Select and segmented control mounters with discrete alias tracking.
 * Strictly < 200 lines.
 */

import { resolveUnitContext } from './unitKitRegistry.js';
import {
  getSpecDefault, kitRoundSym, resolveSpecKey, resolveSpecLabel, safeSetBridgeParam,
} from './unitKitParamMath.js';

function createCell(host, spec, labelText, variantClass = '') {
  const key = resolveSpecKey(spec);
  const cell = document.createElement('div');
  cell.className = `abd-kit-cell${variantClass ? ` ${variantClass}` : ''}${spec.disabled ? ' is-disabled' : ''}`;
  if (key && cell.dataset) cell.dataset.paramId = key;
  if (spec.id && spec.id !== key && cell.dataset) cell.dataset.cddId = spec.id;
  if (spec.disabled) cell.setAttribute('aria-disabled', 'true');
  const lbl = document.createElement('span');
  lbl.className = `abd-kit-label${labelText ? '' : ' abd-kit-label--blank'}`;
  if (labelText) { lbl.textContent = labelText; lbl.title = labelText; }
  else { lbl.textContent = '\u00A0'; lbl.setAttribute('aria-hidden', 'true'); }
  cell.appendChild(lbl);
  if (host) host.appendChild(cell);
  return cell;
}

function createCtrlSlot(cell) {
  const slot = document.createElement('div');
  slot.className = 'abd-kit-ctrl-slot';
  cell.appendChild(slot);
  return slot;
}

function appendValSpacer(cell) {
  const sp = document.createElement('span');
  sp.className = 'abd-kit-val-spacer';
  sp.setAttribute('aria-hidden', 'true');
  sp.textContent = '\u00A0';
  cell.appendChild(sp);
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
  const labelText = resolveSpecLabel(spec, locale, options.t);
  const cell = createCell(host, spec, labelText, 'abd-kit-cell--wide');
  const ctrlSlot = createCtrlSlot(cell);
  const SelectCtor = ctx.resolveComponent('select');
  const optsList = (spec.choices || spec.options || []).map((c, idx) => (
    typeof c === 'object'
      ? { value: c.value ?? idx, label: locale === 'es' ? (c.labelEs || c.label) : c.label, note: c.note }
      : { value: idx, label: String(c) }
  ));
  const tracker = createDiscreteAliasTracker(spec, optsList, bridge);
  let shownIdx = tracker.nearestIndex(tracker.noteRaw(kitRoundSym(getSpecDefault(spec))));
  const sel = new SelectCtor(ctrlSlot, {
    id: spec.domId, label: '', skin: ctx.skin,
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
  if (labelText) sel.field?.setAttribute?.('aria-label', labelText);
  appendValSpacer(cell);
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
  const labelText = resolveSpecLabel(spec, locale, options.t);
  const cell = createCell(host, spec, labelText, 'abd-kit-cell--wide');
  const ctrlSlot = createCtrlSlot(cell);
  const SegCtor = ctx.resolveComponent('segmented');
  const items = (spec.choices || spec.options || []).map((c, idx) => (
    typeof c === 'object'
      ? { value: c.value ?? idx, label: locale === 'es' ? (c.labelEs || c.label) : c.label, glyph: c.glyph || c.svg, disabled: c.disabled, note: c.note }
      : { value: idx, label: String(c) }
  ));
  const tracker = createDiscreteAliasTracker(spec, items, bridge);
  let shownIdx = tracker.nearestIndex(tracker.noteRaw(kitRoundSym(getSpecDefault(spec))));
  const seg = new SegCtor(ctrlSlot, {
    id: spec.domId, label: '', skin: ctx.skin, variant: options.variant || spec.variant,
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
  if (labelText) seg.group?.setAttribute?.('aria-label', labelText);
  appendValSpacer(cell);
  if (options.compact || spec.compact || options.variant === 'compact' || spec.variant === 'compact') {
    cell.classList.add('abd-segmented--compact');
  }
  scope?.register(key, seg, (raw) => {
    shownIdx = tracker.nearestIndex(tracker.noteRaw(raw));
    seg.setValue?.(shownIdx);
  });
  return { cell, control: seg };
}
