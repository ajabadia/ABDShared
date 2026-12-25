export function createCanonicalPatchHistory(bridge, { onRestored, onStatus, maxDepth = 40 } = {}) {
  const undoStack = [];
  const redoStack = [];
  let lastSnap = bridge.getStateJson?.() || '';
  let restoring = false;

  const emitStatus = () => onStatus?.({ canUndo: undoStack.length > 0, canRedo: redoStack.length > 0 });
  const unsub = bridge.onStateChange?.(() => {
    if (restoring) return;
    const cur = bridge.getStateJson?.() || '';
    if (cur && cur !== lastSnap) {
      if (lastSnap) undoStack.push(lastSnap);
      if (undoStack.length > maxDepth) undoStack.shift();
      redoStack.length = 0;
      lastSnap = cur;
      emitStatus();
    }
  });

  const applySnap = async (snap) => {
    if (!snap) return;
    restoring = true;
    try { await bridge.setStateJson?.(snap); lastSnap = snap; onRestored?.(); }
    finally { restoring = false; emitStatus(); }
  };

  return {
    undo: () => {
      if (!undoStack.length) return false;
      const prev = undoStack.pop();
      if (lastSnap) redoStack.push(lastSnap);
      void applySnap(prev);
      return true;
    },
    redo: () => {
      if (!redoStack.length) return false;
      const next = redoStack.pop();
      if (lastSnap) undoStack.push(lastSnap);
      void applySnap(next);
      return true;
    },
    getCounts: () => ({ undo: undoStack.length, redo: redoStack.length }),
    destroy: () => { unsub?.(); undoStack.length = 0; redoStack.length = 0; },
  };
}

export function createCanonicalCompareController(bridge, displayBus) {
  let savedA = null;
  let activeB = false;
  return {
    isCompareActive: () => activeB,
    toggle: (btn) => {
      if (!activeB) {
        savedA = bridge.getStateJson?.() || '';
        activeB = true;
      } else if (savedA) {
        void bridge.setStateJson?.(savedA);
        activeB = false;
      }
      if (btn) btn.setAttribute('aria-pressed', String(activeB));
      displayBus?.showNotice?.('Compare', activeB ? 'Buffer B' : 'Buffer A');
      return activeB;
    },
  };
}

export function randomizeCanonicalPatch(bridge, displayBus, paramRanges = []) {
  for (const item of paramRanges) {
    const val = item.min + Math.random() * (item.max - item.min);
    bridge.setParam?.(item.key, item.step ? Math.round(val / item.step) * item.step : val);
  }
  displayBus?.showNotice?.('Randomize', 'Patch Updated');
}
