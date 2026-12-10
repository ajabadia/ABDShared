import { describe, expect, it, vi } from 'vitest';
import { HistoryManager, createHistoryManager } from './HistoryManager.js';

describe('HistoryManager (ABDShared)', () => {
  it('gestiona init, push, duplicados no-op y undo/redo', () => {
    const hm = createHistoryManager({ maxSteps: 10 });
    expect(hm).toBeInstanceOf(HistoryManager);
    hm.init({ cutoff: 64 });
    expect(hm.getStatus()).toMatchObject({ canUndo: false, canRedo: false, undoCount: 0, redoCount: 0 });

    expect(hm.push({ cutoff: 64 }, 'same')).toBe(false);
    expect(hm.push({ cutoff: 90 }, 'cutoff')).toBe(true);
    expect(hm.push({ cutoff: 110 }, 'cutoff2')).toBe(true);
    expect(hm.getStatus()).toMatchObject({ canUndo: true, canRedo: false, undoCount: 2, undoLabel: 'cutoff2' });

    const u1 = hm.undo();
    expect(u1).toEqual({ state: { cutoff: 90 }, label: 'cutoff2' });
    expect(hm.getStatus()).toMatchObject({ canUndo: true, canRedo: true, undoCount: 1, redoCount: 1, redoLabel: 'cutoff2' });

    const u2 = hm.undo();
    expect(u2).toEqual({ state: { cutoff: 64 }, label: 'cutoff' });
    expect(hm.undo()).toBeNull();

    const r1 = hm.redo();
    expect(r1).toEqual({ state: { cutoff: 90 }, label: 'cutoff' });
    expect(hm.push({ cutoff: 40 }, 'reset-branch')).toBe(true);
    expect(hm.getStatus().canRedo).toBe(false);
  });

  it('agrupa arrastres seguidos (coalesceKey) dentro de coalesceMs y crea paso nuevo fuera de ventana o con otra clave', () => {
    const hm = createHistoryManager({ coalesceMs: 350 });
    hm.init({ a: 0, b: 0 });
    hm.push({ a: 10, b: 0 }, 'a', { coalesceKey: 'a', nowMs: 1000 });
    hm.push({ a: 20, b: 0 }, 'a', { coalesceKey: 'a', nowMs: 1100 });
    hm.push({ a: 30, b: 0 }, 'a', { coalesceKey: 'a', nowMs: 1200 });
    expect(hm.getStatus().undoCount).toBe(1);
    expect(hm.undo().state).toEqual({ a: 0, b: 0 });

    hm.push({ a: 40, b: 0 }, 'a', { coalesceKey: 'a', nowMs: 2000 });
    hm.push({ a: 50, b: 0 }, 'a', { coalesceKey: 'a', nowMs: 2500 });
    hm.push({ a: 50, b: 80 }, 'b', { coalesceKey: 'b', nowMs: 2600 });
    expect(hm.getStatus().undoCount).toBe(3);
  });

  it('respeta maxSteps y notifica onChange al cambiar estado', () => {
    const hm = createHistoryManager({ maxSteps: 2 });
    const events = [];
    const unsub = hm.onChange(vi.fn((st) => events.push({ canUndo: st.canUndo, undoCount: st.undoCount })));

    hm.init({ v: 0 });
    hm.push({ v: 1 });
    hm.push({ v: 2 });
    hm.push({ v: 3 });
    expect(hm.getStatus().undoCount).toBe(2);
    expect(hm.undo().state).toEqual({ v: 2 });
    expect(hm.undo().state).toEqual({ v: 1 });
    expect(hm.undo()).toBeNull();
    unsub();
    expect(events.length).toBeGreaterThanOrEqual(5);
  });

  it('soporta Compare A/B independiente y clear preservando baseline', () => {
    const hm = createHistoryManager();
    hm.init({ cutoff: 50, res: 10 });
    expect(hm.getStatus()).toMatchObject({ compareMode: 'A', hasBaseline: true });

    hm.push({ cutoff: 80, res: 10 }, 'editA');
    const swB = hm.toggleCompare({ cutoff: 80, res: 10 });
    expect(swB).toEqual({ mode: 'B', state: { cutoff: 80, res: 10 } });

    hm.push({ cutoff: 25, res: 90 }, 'editB');
    const swA = hm.toggleCompare({ cutoff: 25, res: 90 });
    expect(swA).toEqual({ mode: 'A', state: { cutoff: 80, res: 10 } });

    const swB2 = hm.toggleCompare({ cutoff: 80, res: 10 });
    expect(swB2).toEqual({ mode: 'B', state: { cutoff: 25, res: 90 } });

    hm.captureCompareBaseline({ cutoff: 64, res: 32 });
    expect(hm.getStatus()).toMatchObject({ compareMode: 'A', hasBaseline: true });
    hm.push({ cutoff: 99, res: 32 }, 'postBase');
    hm.clear();
    expect(hm.getStatus()).toMatchObject({ canUndo: false, canRedo: false, compareMode: 'A', hasBaseline: true });
    expect(hm.toggleCompare({ cutoff: 64, res: 32 })).toEqual({ mode: 'B', state: { cutoff: 64, res: 32 } });
  });
});
