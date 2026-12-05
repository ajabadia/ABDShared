/**
 * ABDShared — PerformanceDeck/performanceDeckPickers.js
 * Slot (multi-target + undo) & XY parameter picker adapters for PerformanceDeck.
 */

import { getGroupedParameters } from '../../Contracts/parameterSpecCatalog.js';
import {
  assignMacroSlot, assignXyAxis, disableMacroSlot,
  removeMacroTarget, setMacroSlotEnabled, setXyPadEnabled,
} from './performanceMapStore.js';

export const buildUsedParamMap = (map, skipSlotIdx = -1, skipXyAxis = '') => {
  const used = new Map();
  (map?.macros || []).forEach((m, i) => {
    if (i === skipSlotIdx || !m?.enabled) return;
    for (const t of m.targets || []) {
      if (t?.paramId && !used.has(t.paramId)) used.set(t.paramId, `S${i + 1}`);
    }
  });
  if (map?.xyPad?.enabled) {
    if (skipXyAxis !== 'x' && map.xyPad.x?.paramId && !used.has(map.xyPad.x.paramId)) used.set(map.xyPad.x.paramId, 'XY X');
    if (skipXyAxis !== 'y' && map.xyPad.y?.paramId && !used.has(map.xyPad.y.paramId)) used.set(map.xyPad.y.paramId, 'XY Y');
  }
  return used;
};
export function formatTargetChip(t, groupedParams) {
  let label = t.paramId;
  for (const g of groupedParams || []) {
    const p = g.params?.find((x) => x.id === t.paramId);
    if (p) { label = p.shortName || p.name || t.paramId; break; }
  }
  const r = `${Math.round((t.min ?? 0) * 100)}→${Math.round((t.max ?? 1) * 100)}%${t.invert ? ' INV' : ''}`;
  return `${label} (${r})`;
}

export const buildTargetChipsHtml = (cfg, esc) => {
  if (cfg?.target?.kind !== 'macro') return '';
  const tgts = cfg?.slotTargets || [];
  const chips = tgts.map((t, i) => `<span class="abd-perf-tgt-chip${i === (cfg.activeTargetIdx || 0) ? ' is-active' : ''}" data-target-idx="${i}" title="Click to edit range or replace">${esc(formatTargetChip(t, cfg.groupedParams))} <b data-remove-target="${esc(t.paramId)}" title="Remove">×</b></span>`).join('');
  const addTxt = cfg.addMode ? 'Click a parameter below…' : '+ Add Target';
  return `${chips}${tgts.length ? `<button type="button" class="abd-kit-btn${cfg.addMode ? ' is-active' : ''}" data-picker-act="add-mode">${addTxt}</button>` : ''}`;
};

export function openDeckSlotPicker(deck, slotIdx) {
  if (!deck.map) return;
  const snapshot = JSON.stringify(deck.map);
  const grouped = deck.spec ? getGroupedParameters(deck.spec, true) : [];
  let tgtIdx = 0;
  let addMode = false;
  const getState = () => {
    const ms = deck.map.macros[slotIdx] || { index: slotIdx, enabled: false, label: '', targets: [] };
    const tgts = Array.isArray(ms.targets) ? ms.targets : [];
    if (tgtIdx >= tgts.length) tgtIdx = Math.max(0, tgts.length - 1);
    return { ms, tgts, cur: tgts[tgtIdx] || null };
  };
  const sync = () => {
    const { ms, tgts, cur } = getState();
    deck.picker.refresh({
      enabled: Boolean(ms.enabled && tgts.length > 0),
      currentTarget: cur, slotTargets: tgts, activeTargetIdx: tgtIdx,
      addMode, canUndo: JSON.stringify(deck.map) !== snapshot, usedByOthers: buildUsedParamMap(deck.map, slotIdx),
    });
  };
  const { ms, tgts, cur } = getState();
  deck.picker.open({
    target: { kind: 'macro', slotIdx },
    title: `SLOT ${slotIdx + 1} — ${ms.label || 'PARAMETER'}`,
    enabled: Boolean(ms.enabled && tgts.length > 0),
    currentTarget: cur, slotTargets: tgts, activeTargetIdx: tgtIdx,
    addMode, canUndo: false, groupedParams: grouped, formatTargetChip, usedByOthers: buildUsedParamMap(deck.map, slotIdx),
    learning: deck.learnTarget?.kind === 'macro' && deck.learnTarget.slotIdx === slotIdx,
    accentColorVar: deck.options.accentColorVar,
    onLearn: (tgt) => deck.setLearnTarget(tgt),
    onToggleAddMode: () => { addMode = !addMode; sync(); },
    onSelectTargetIdx: (i) => { tgtIdx = i; addMode = false; sync(); },
    onRemoveTarget: (paramId) => { deck._updateMap(removeMacroTarget(deck.map, slotIdx, paramId), 'remove-target'); sync(); },
    onUndo: () => { deck._updateMap(JSON.parse(snapshot), 'undo-slot'); addMode = false; tgtIdx = 0; sync(); },
    onToggleEnabled: () => {
      if (!deck.map) return;
      deck._updateMap(setMacroSlotEnabled(deck.map, slotIdx, !deck.map.macros[slotIdx]?.enabled), 'toggle-slot');
      sync();
    },
    onUpdateRange: ({ min, max, invert }) => {
      const { ms: cMs, cur: cTgt } = getState();
      if (!deck.map || !cTgt) return;
      deck._updateMap(assignMacroSlot(deck.map, slotIdx, { paramId: cTgt.paramId, min, max, invert }, cMs.label, deck.spec, { targetIdx: tgtIdx }), 'edit-range');
      sync();
    },
    onSelectParam: (id) => {
      if (!deck.map) return;
      if (!id) { deck._updateMap(disableMacroSlot(deck.map, slotIdx), 'assign-macro'); sync(); return; }
      const append = addMode;
      const existing = tgts.findIndex((t) => t.paramId === id);
      if (existing >= 0) { tgtIdx = existing; addMode = false; sync(); return; }
      deck._updateMap(assignMacroSlot(deck.map, slotIdx, { paramId: id, min: 0, max: 1, invert: false }, null, deck.spec, { append, targetIdx: append ? undefined : tgtIdx }), 'assign-macro');
      if (append) { addMode = false; tgtIdx = Math.max(0, (deck.map.macros[slotIdx]?.targets?.length || 1) - 1); }
      sync();
    },
  });
}

export function openDeckXyPicker(deck, axis = 'x') {
  if (!deck.map) return;
  const xy = deck.map.xyPad || { enabled: false, x: null, y: null };
  deck.picker.open({
    target: { kind: 'xy', axis },
    title: 'XY VECTOR PAD',
    enabled: Boolean(xy.enabled),
    xyState: xy,
    groupedParams: deck.spec ? getGroupedParameters(deck.spec, true) : [],
    usedByOthers: buildUsedParamMap(deck.map, -1, axis),
    learning: deck.learnTarget?.kind === 'xy' && deck.learnTarget.axis === axis,
    accentColorVar: deck.options.accentColorVar,
    onLearn: (tgt) => deck.setLearnTarget(tgt),
    onSwitchXyAxis: (nextAx) => deck.picker.refresh({ usedByOthers: buildUsedParamMap(deck.map, -1, nextAx), learning: deck.learnTarget?.kind === 'xy' && deck.learnTarget.axis === nextAx }),
    onToggleEnabled: () => {
      if (!deck.map) return;
      deck._updateMap(setXyPadEnabled(deck.map, !deck.map.xyPad?.enabled), 'toggle-xy');
      deck.picker.refresh({ enabled: Boolean(deck.map.xyPad?.enabled), xyState: deck.map.xyPad });
    },
    onUpdateRange: ({ min, max, invert }, tgt) => {
      const ax = tgt?.axis || 'x', cur = deck.map?.xyPad?.[ax];
      if (!deck.map || !cur) return;
      deck._updateMap(assignXyAxis(deck.map, ax, { paramId: cur.paramId, min, max, invert }, deck.spec), 'assign-xy');
      deck.picker.refresh({ xyState: deck.map.xyPad });
    },
    onSelectParam: (id, tgt) => {
      const ax = tgt?.axis || 'x';
      if (!deck.map) return;
      deck._updateMap(assignXyAxis(deck.map, ax, id ? { paramId: id, min: 0, max: 1, invert: false } : null, deck.spec), 'assign-xy');
      deck.picker.refresh({ enabled: Boolean(deck.map.xyPad?.enabled), xyState: deck.map.xyPad });
    },
  });
}
