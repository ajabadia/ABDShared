/**
 * ABDShared — tests/patchHistory.test.js
 * Generic undo/redo history for synth patch state (createPatchHistory).
 */

import { createPatchHistory } from '../Utils/patchHistory.js';

function makeBridge(initial) {
  const state = { ...initial };
  let presetName = 'Init Saw';
  const listeners = [];
  const notify = () => listeners.forEach((cb) => cb());
  return {
    getPresetName: () => presetName,
    setPresetName: (n) => { presetName = String(n); notify(); },
    getStateJson: () => JSON.stringify({ presetName, params: { ...state } }),
    setEngineStateJson: (json) => {
      const parsed = JSON.parse(json);
      presetName = parsed.presetName ?? presetName;
      Object.assign(state, parsed.params ?? {});
    },
    getParam: (k) => state[k] ?? 0,
    setParam: (k, v) => { state[k] = Number(v); listeners.forEach((cb) => cb()); },
    onStateChange: (cb) => listeners.push(cb),
  };
}

describe('createPatchHistory (generic undo/redo)', () => {
  it('undo/redo a param change through the bridge', () => {
    const bridge = makeBridge({ filterCutoff: 60, filterResonance: 0 });
    const hist = createPatchHistory(bridge);

    expect(hist.getStatus().canUndo).toBe(false);
    expect(bridge.getParam('filterCutoff')).toBe(60);

    // User turns cutoff to 80; the bridge notifies state change.
    bridge.setParam('filterCutoff', 80);
    expect(hist.getStatus().canUndo).toBe(true);

    // Undo restores 60.
    expect(hist.undo()).toBe(true);
    expect(bridge.getParam('filterCutoff')).toBe(60);
    expect(hist.getStatus().canRedo).toBe(true);

    // Redo restores 80.
    expect(hist.redo()).toBe(true);
    expect(bridge.getParam('filterCutoff')).toBe(80);
    expect(hist.getStatus().canUndo).toBe(true);
    expect(hist.getStatus().canRedo).toBe(false);

    hist.destroy();
  });

  it('preset name round-trips through undo/redo', () => {
    const bridge = makeBridge({ filterCutoff: 40 });
    bridge.setPresetName('Init Saw');
    const hist = createPatchHistory(bridge);

    bridge.setPresetName('My Patch');
    expect(hist.undo()).toBe(true);
    expect(bridge.getPresetName()).toBe('Init Saw');
    expect(hist.redo()).toBe(true);
    expect(bridge.getPresetName()).toBe('My Patch');

    hist.destroy();
  });

  it('no-op when nothing changed', () => {
    const bridge = makeBridge({ filterCutoff: 10 });
    const hist = createPatchHistory(bridge);
    expect(hist.undo()).toBe(false);
    expect(hist.redo()).toBe(false);
    hist.destroy();
  });
});
