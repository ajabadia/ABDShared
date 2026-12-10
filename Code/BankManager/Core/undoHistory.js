/**
 * @file undoHistory.js
 * @brief Historial Undo/Redo en memoria (max 50 pasos) para operaciones de bancos y presets.
 */

const MAX_STEPS = 50;

export class UndoHistory {
  constructor() {
    this.undoStack = [];
    this.redoStack = [];
    this.listeners = [];
  }

  /**
   * Registra una operacion reversible: { label, undo: async () => void, redo: async () => void }.
   */
  async record(entry) {
    this.undoStack.push(entry);
    if (this.undoStack.length > MAX_STEPS) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    this._notify();
  }

  /**
   * Deshace la ultima operacion registrada.
   * @returns {Promise<{ success: boolean, label?: string }>}
   */
  async undo() {
    if (this.undoStack.length === 0) return { success: false };
    const entry = this.undoStack.pop();
    try {
      await entry.undo();
      this.redoStack.push(entry);
      this._notify();
      return { success: true, label: entry.label };
    } catch (err) {
      console.error('[Undo] Failed:', err);
      this.undoStack.push(entry);
      return { success: false };
    }
  }

  /**
   * Rehace la ultima operacion deshecha.
   * @returns {Promise<{ success: boolean, label?: string }>}
   */
  async redo() {
    if (this.redoStack.length === 0) return { success: false };
    const entry = this.redoStack.pop();
    try {
      await entry.redo();
      this.undoStack.push(entry);
      this._notify();
      return { success: true, label: entry.label };
    } catch (err) {
      console.error('[Redo] Failed:', err);
      this.redoStack.push(entry);
      return { success: false };
    }
  }

  canUndo() { return this.undoStack.length > 0; }
  canRedo() { return this.redoStack.length > 0; }

  onChange(callback) {
    this.listeners.push(callback);
    return () => { this.listeners = this.listeners.filter((l) => l !== callback); };
  }

  _notify() {
    for (const l of this.listeners) {
      try {
        l({ canUndo: this.canUndo(), canRedo: this.canRedo() });
      } catch {
        // Ignorar fallos aislados de listeners
      }
    }
  }

  clear() {
    this.undoStack = [];
    this.redoStack = [];
    this._notify();
  }
}

export function createUndoHistory() {
  return new UndoHistory();
}

export const undoHistory = new UndoHistory();
