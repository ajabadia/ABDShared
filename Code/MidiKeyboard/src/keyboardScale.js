import { SCALE_INTERVALS, isInScale } from './utils.js';
import { getAllKeyElements } from './keyboardAccessibility.js';
import { fullyReleaseNote } from './keyboardCore.js';

export function getScaleIntervals(ctx) {
  const st = ctx.state;
  return SCALE_INTERVALS[st.scaleType] || SCALE_INTERVALS.major;
}

export function applyScaleVisuals(ctx) {
  const { state: st } = ctx;
  if (!st.scaleEnabled) {
    getAllKeyElements(ctx).forEach((keyEl) => {
      keyEl.classList.remove('kbd-scale-in', 'kbd-scale-out');
    });
    return;
  }
  const intervals = getScaleIntervals(ctx);
  getAllKeyElements(ctx).forEach((keyEl) => {
    const midi = parseInt(keyEl.dataset.note, 10);
    const actualNote = Math.max(0, Math.min(127, midi + st.octaveShift));
    if (isInScale(actualNote, st.scaleRoot, intervals)) {
      keyEl.classList.remove('kbd-scale-out');
      keyEl.classList.add('kbd-scale-in');
    } else {
      keyEl.classList.remove('kbd-scale-in');
      keyEl.classList.add('kbd-scale-out');
    }
  });
}

export function setScaleFilter(ctx, type, root) {
  const st = ctx.state;
  if (type === null || type === undefined) {
    st.scaleEnabled = false;
    applyScaleVisuals(ctx);
    return;
  }
  st.scaleEnabled = true;
  st.scaleType = type;
  if (root !== undefined) st.scaleRoot = root;
  applyScaleVisuals(ctx);
}

export function isNotePlayable(ctx, actualNote) {
  const notes = ctx.state.playableNotes;
  return notes === null || notes.has(actualNote);
}

export function applyPlayableNotesVisuals(ctx) {
  const { state: st } = ctx;
  const keys = getAllKeyElements(ctx);
  if (!keys || keys.length === 0) return;
  keys.forEach((keyEl) => {
    const midi = parseInt(keyEl.dataset.note, 10);
    const actualNote = Math.max(0, Math.min(127, midi + st.octaveShift));
    if (st.playableNotes === null) {
      keyEl.classList.remove('kbd-key-disabled', 'kbd-key-assigned');
      if (keyEl.getAttribute('aria-disabled') === 'true') keyEl.removeAttribute('aria-disabled');
    } else if (st.playableNotes.has(actualNote)) {
      keyEl.classList.remove('kbd-key-disabled');
      keyEl.classList.add('kbd-key-assigned');
      keyEl.removeAttribute('aria-disabled');
    } else {
      keyEl.classList.add('kbd-key-disabled');
      keyEl.classList.remove('kbd-key-assigned');
      keyEl.setAttribute('aria-disabled', 'true');
    }
  });
}

export function setPlayableNotes(ctx, notes) {
  const st = ctx.state;
  if (notes === null || notes === undefined) {
    st.playableNotes = null;
  } else {
    st.playableNotes = new Set(Array.from(notes, Number).filter((n) => Number.isFinite(n)));
    for (const [baseNote, entry] of Array.from(ctx.activeKeys.entries())) {
      if (!st.playableNotes.has(entry.actualNote)) fullyReleaseNote(ctx, baseNote, true);
    }
  }
  applyPlayableNotesVisuals(ctx);
}

export function disableScaleFilter(ctx) {
  setScaleFilter(ctx, null);
}

export function setScaleSnapMode(ctx, mode) {
  ctx.state.scaleSnapMode = mode;
  ctx.cfg.scaleSnapMode = mode;
  applyScaleVisuals(ctx);
}
