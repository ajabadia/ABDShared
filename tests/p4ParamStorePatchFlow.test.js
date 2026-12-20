import { describe, expect, it, vi } from 'vitest';

import {
  createHistoryManager,
  createParamStore,
  createCompareManager,
  createWriteManager,
} from '../Utils/index.js';

describe('P4 WebUI Core Promotions (P4-08)', () => {
  it('P4-08: ParamStore (clamping, discreto, anti-eco, HistoryManager) y PatchFlow', () => {
    const hm = createHistoryManager();
    const sent = [];
    const store = createParamStore({
      history: hm,
      bridge: {
        setParameter: (id, norm) => sent.push([id, norm]),
        beginGesture: vi.fn(),
        endGesture: vi.fn(),
      },
      parameters: [
        { id: 'cutoff', min: 20, max: 20020, default: 1020 },
        { id: 'mode', min: 0, max: 3, default: 1, isDiscrete: true },
      ],
    });
    hm.init(store.getSnapshot());

    const ctrlA = { setValue: vi.fn() };
    const ctrlB = { setValue: vi.fn() };
    store.register('cutoff', ctrlA);
    store.register('cutoff', ctrlB);
    ctrlA.setValue.mockClear();
    ctrlB.setValue.mockClear();

    store.setParam('cutoff', 99999, { sourceControl: ctrlA, coalesceKey: 'c', nowMs: 1000 });
    expect(store.get('cutoff')).toBe(20020);
    expect(ctrlA.setValue).not.toHaveBeenCalled();
    expect(ctrlB.setValue).toHaveBeenCalledWith(1, false);
    expect(sent.at(-1)).toEqual(['cutoff', 1]);

    store.setParam('mode', 2.6, { coalesceKey: 'm', nowMs: 1200 });
    expect(store.get('mode')).toBe(3);

    // PatchFlow Compare + Write
    let currentSlot = 4;
    let editVal = 99;
    let savedToSlot = null;
    const compare = createCompareManager({
      readSnapshot: () => ({ slot: currentSlot, val: editVal }),
      loadSaved: () => { editVal = 10; },
      restore: (snap) => { editVal = snap.val; },
    });
    expect(compare.enter()).toBe(true);
    expect(editVal).toBe(10);
    expect(compare.exit()).toBe(true);
    expect(editVal).toBe(99);

    const writer = createWriteManager({
      slotCount: 64,
      nameMaxLen: 8,
      getCurrentSlot: () => currentSlot,
      seedName: (s) => `INIT_${s}`,
      cycleChar: (name) => name,
      savePreset: (slot, name) => { savedToSlot = { slot, name }; return true; },
    });
    writer.enter();
    writer.cycleSlot(true);
    writer.advanceToName();
    writer.setName('LEAD_TEST');
    expect(writer.commit()).toBe(true);
    expect(savedToSlot).toEqual({ slot: 5, name: 'LEAD_TES' });
  });
});
