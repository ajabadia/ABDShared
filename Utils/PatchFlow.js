/**
 * @file PatchFlow.js
 * @brief Máquinas de estado Compare A/B y modo Write LCD (WRT -> slot -> name -> commit).
 */

export function createCompareManager(deps) {
  let active = null; // { slot, params, envelopes, ... } | null

  return {
    get isActive() { return active !== null; },
    get slot() { return active ? active.slot : null; },

    enter() {
      const snap = deps.readSnapshot();
      if (!snap) return false;
      active = snap;
      deps.loadSaved(snap.slot);
      return true;
    },

    exit() {
      if (!active) return false;
      const snap = active;
      active = null;
      deps.restore(snap);
      return true;
    },

    clear() {
      active = null;
    },
  };
}

export function createWriteManager(deps) {
  const { slotCount = 64, nameMaxLen = 12 } = deps;
  const state = {
    active: false,
    phase: 'slot', // 'slot' | 'name'
    targetSlot: -1,
    name: '',
    cursor: 0,
  };

  return {
    get state() { return state; },
    get isActive() { return state.active; },

    enter() {
      let slot = deps.getCurrentSlot();
      if (!Number.isInteger(slot) || slot < 0) slot = 0;
      state.active = true;
      state.phase = 'slot';
      state.targetSlot = Math.min(slotCount - 1, slot);
      state.name = '';
      state.cursor = 0;
    },

    exit() {
      state.active = false;
      state.phase = 'slot';
      state.targetSlot = -1;
      state.name = '';
      state.cursor = 0;
    },

    cycleSlot(isUp) {
      if (!state.active || state.phase !== 'slot') return;
      state.targetSlot = isUp
        ? Math.min(slotCount - 1, state.targetSlot + 1)
        : Math.max(0, state.targetSlot - 1);
    },

    advanceToName() {
      if (!state.active || state.phase !== 'slot') return;
      state.name = deps.seedName(state.targetSlot);
      state.cursor = Math.min(state.name.length, nameMaxLen - 1);
      state.phase = 'name';
    },

    moveCursor(delta) {
      if (!state.active || state.phase !== 'name') return;
      state.cursor = Math.max(0, Math.min(nameMaxLen - 1, state.cursor + delta));
    },

    cycleChar(isUp) {
      if (!state.active || state.phase !== 'name') return;
      state.name = deps.cycleChar(state.name, state.cursor, isUp);
    },

    setName(raw) {
      if (!state.active || state.phase !== 'name') return;
      state.name = deps.sanitizeName
        ? deps.sanitizeName(raw)
        : String(raw == null ? '' : raw).toUpperCase().slice(0, nameMaxLen);
      state.cursor = Math.min(state.name.length, nameMaxLen - 1);
    },

    commit() {
      if (!state.active) return true;
      const index = state.targetSlot;
      const name = state.name.trim() || `Slot ${index + 1}`;
      this.exit();
      return deps.savePreset(index, name) !== false;
    },
  };
}
