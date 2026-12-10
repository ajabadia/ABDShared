/**
 * @file HistoryManager.js
 * @brief Generic Undo/Redo + Compare A/B snapshot manager with drag coalescing for ABDSynths WebUIs.
 */

export class HistoryManager {
  #maxSteps;
  #coalesceMs;
  #serialize;
  #deserialize;
  #undoStack = [];
  #redoStack = [];
  #current = { raw: '', label: 'initial' };
  #ready = false;
  #baselineRaw = null;
  #compareA = null;
  #compareB = null;
  #compareMode = 'A';
  #lastKey = null;
  #lastTime = Number.NEGATIVE_INFINITY;
  #listeners = new Set();

  constructor(opts = {}) {
    this.#maxSteps = Math.max(1, Math.floor(opts.maxSteps ?? 50));
    this.#coalesceMs = Math.max(0, Number(opts.coalesceMs ?? 350));
    this.#serialize = opts.serialize ?? ((s) => JSON.stringify(s));
    this.#deserialize = opts.deserialize ?? ((raw) => JSON.parse(raw));
  }

  #resetCoalescing() {
    this.#lastKey = null;
    this.#lastTime = Number.NEGATIVE_INFINITY;
  }

  #trim() {
    if (this.#undoStack.length > this.#maxSteps) {
      this.#undoStack.splice(0, this.#undoStack.length - this.#maxSteps);
    }
  }

  #notify() {
    const status = this.getStatus();
    for (const cb of this.#listeners) cb(status);
  }

  #setCompareSlot(mode, raw) {
    if (mode === 'A') this.#compareA = raw;
    else this.#compareB = raw;
  }

  #readCompareSlot(mode) {
    if (mode === 'A') return this.#compareA ?? this.#baselineRaw ?? this.#current.raw;
    return this.#compareB ?? this.#current.raw;
  }

  init(initialState, opts = {}) {
    const raw = this.#serialize(initialState);
    this.#current = { raw, label: 'initial' };
    this.#undoStack = [];
    this.#redoStack = [];
    this.#ready = true;
    this.#resetCoalescing();
    if (this.#baselineRaw === null || opts.resetBaseline) {
      this.#baselineRaw = raw;
    }
    this.#compareA = this.#baselineRaw;
    this.#compareB = null;
    this.#compareMode = 'A';
    this.#notify();
  }

  push(nextState, label = 'change', meta = {}) {
    if (!this.#ready) {
      this.init(nextState);
      return true;
    }
    const raw = this.#serialize(nextState);
    if (raw === this.#current.raw) return false;

    const now = Number.isFinite(meta.nowMs) ? meta.nowMs : Date.now();
    const key = meta.coalesceKey ?? null;
    const coalesce = key !== null && key === this.#lastKey &&
      (now - this.#lastTime) <= this.#coalesceMs && this.#undoStack.length > 0;

    if (coalesce) {
      this.#current = { raw, label };
    } else {
      this.#undoStack.push(this.#current);
      this.#current = { raw, label };
      this.#trim();
    }
    this.#redoStack = [];
    this.#lastKey = key;
    this.#lastTime = now;
    if (this.#baselineRaw !== null) {
      this.#setCompareSlot(this.#compareMode, raw);
    }
    this.#notify();
    return true;
  }

  undo() {
    if (!this.#undoStack.length) return null;
    const undone = this.#current;
    this.#current = this.#undoStack.pop();
    this.#redoStack.push(undone);
    if (this.#baselineRaw !== null) {
      this.#setCompareSlot(this.#compareMode, this.#current.raw);
    }
    this.#resetCoalescing();
    this.#notify();
    return { state: this.#deserialize(this.#current.raw), label: undone.label };
  }

  redo() {
    if (!this.#redoStack.length) return null;
    const redone = this.#redoStack.pop();
    this.#undoStack.push(this.#current);
    this.#current = redone;
    if (this.#baselineRaw !== null) {
      this.#setCompareSlot(this.#compareMode, this.#current.raw);
    }
    this.#trim();
    this.#resetCoalescing();
    this.#notify();
    return { state: this.#deserialize(this.#current.raw), label: redone.label };
  }

  /** Re-anchors the Compare A reference; both slots start from it. */
  captureCompareBaseline(state) {
    const raw = this.#serialize(state);
    this.#baselineRaw = raw;
    this.#compareA = raw;
    this.#compareB = null;
    this.#compareMode = 'A';
    if (!this.#ready) {
      this.#current = { raw, label: 'initial' };
      this.#ready = true;
    }
    this.#resetCoalescing();
    this.#notify();
  }

  /** Toggles between Compare A and Compare B, persisting edits made in the slot being left. */
  toggleCompare(currentState) {
    if (this.#baselineRaw === null) return null;
    const raw = this.#serialize(currentState);
    let next;
    if (this.#compareMode === 'A') {
      this.#compareA = raw;
      this.#compareB ??= raw;
      next = 'B';
    } else {
      this.#compareB = raw;
      this.#compareA ??= this.#baselineRaw;
      next = 'A';
    }
    this.#compareMode = next;
    const targetRaw = this.#readCompareSlot(next);
    this.#current = { raw: targetRaw, label: this.#current.label };
    this.#resetCoalescing();
    this.#notify();
    return { mode: next, state: this.#deserialize(targetRaw) };
  }

  /** Clears undo/redo stacks while keeping the Compare A baseline available. */
  clear() {
    this.#undoStack = [];
    this.#redoStack = [];
    this.#resetCoalescing();
    if (this.#baselineRaw !== null) {
      this.#current = { raw: this.#baselineRaw, label: 'initial' };
      this.#compareA = this.#baselineRaw;
      this.#compareB = null;
      this.#compareMode = 'A';
    }
    this.#notify();
  }

  getStatus() {
    const canUndo = this.#undoStack.length > 0;
    const canRedo = this.#redoStack.length > 0;
    return {
      canUndo,
      canRedo,
      undoCount: this.#undoStack.length,
      redoCount: this.#redoStack.length,
      compareMode: this.#compareMode,
      hasBaseline: this.#baselineRaw !== null,
      undoLabel: canUndo ? this.#current.label : undefined,
      redoLabel: canRedo ? this.#redoStack[this.#redoStack.length - 1].label : undefined,
    };
  }

  onChange(cb) {
    if (typeof cb !== 'function') return () => {};
    this.#listeners.add(cb);
    cb(this.getStatus());
    return () => this.#listeners.delete(cb);
  }
}

export function createHistoryManager(opts = {}) {
  return new HistoryManager(opts);
}
