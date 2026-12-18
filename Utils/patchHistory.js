/**
 * ABDShared — Utils/patchHistory.js
 * Generic undo/redo history for synth patch state.
 * Agnostic of any concrete synth: talks to the bridge only through
 * getStateJson()/setEngineStateJson() (full-state snapshot), plus
 * getPresetName()/setPresetName() and getParam()/setParam() fallbacks.
 * Exported from @abdsynths/shared/utils as createPatchHistory.
 * Strictly < 200 lines.
 */

import { createHistoryManager } from './HistoryManager.js';

export function createPatchHistory(bridge, {
  maxSteps = 50,
  debounceMs = 350,
  onRestored,
  onStatus,
} = {}) {
  const history = createHistoryManager({ maxSteps, coalesceMs: debounceMs });
  let applying = false;

  const capture = () => ({
    presetName: bridge.getPresetName?.() || '',
    stateJson: bridge.getStateJson?.() ?? '',
  });

  let lastSnap = capture();
  history.init(lastSnap);

  const unsubStatus = history.onChange?.((st) => onStatus?.(st));

  const unsubBridge = bridge.onStateChange?.(() => {
    if (applying) return;
    const next = capture();
    const changed = next.stateJson !== lastSnap.stateJson ||
      next.presetName !== lastSnap.presetName;
    if (!changed) return;
    const label = next.presetName || 'patch';
    history.push(next, label);
    lastSnap = next;
  });

  const applySnapshot = (snap) => {
    if (!snap) return false;
    applying = true;
    try {
      if (snap.presetName && snap.presetName !== bridge.getPresetName?.()) {
        bridge.setPresetName?.(snap.presetName);
      }
      if (bridge.setEngineStateJson && snap.stateJson) {
        bridge.setEngineStateJson(snap.stateJson);
      }
      lastSnap = capture();
    } finally {
      applying = false;
    }
    onRestored?.();
    return true;
  };

  const undo = () => {
    const res = history.undo();
    return res ? applySnapshot(res.state) : false;
  };
  const redo = () => {
    const res = history.redo();
    return res ? applySnapshot(res.state) : false;
  };

  const onKeyDown = (e) => {
    const tag = e.target?.tagName?.toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toUpperCase() === 'Z') {
      e.preventDefault();
      redo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toUpperCase() === 'Z') {
      e.preventDefault();
      undo();
    }
  };
  if (typeof document !== 'undefined') document.addEventListener('keydown', onKeyDown);

  return {
    undo,
    redo,
    getStatus: () => history.getStatus(),
    destroy: () => {
      unsubStatus?.();
      if (typeof unsubBridge === 'function') unsubBridge();
      if (typeof document !== 'undefined') document.removeEventListener('keydown', onKeyDown);
    },
  };
}
