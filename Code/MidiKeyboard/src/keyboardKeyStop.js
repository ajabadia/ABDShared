import { fullyReleaseNote } from './keyboardCore.js';

export function makeStopNote(ctx, midiNote) {
  const { state: st } = ctx;
  return (e) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    const pid = e && e.pointerId != null ? e.pointerId : null;
    if (pid != null && ctx.suppressedPointerUp.has(pid)) {
      ctx.suppressedPointerUp.delete(pid);
      return;
    }
    if (pid != null && e && (e.type === 'pointerup' || e.type === 'pointercancel')) {
      ctx.activePointers.delete(pid);
    } else if (pid == null && e && (e.type === 'pointerup' || e.type === 'pointercancel' || e.type === 'touchend' || e.type === 'touchcancel')) {
      ctx.activePointers.delete(1);
    }
    if (!ctx.activeKeys.has(midiNote)) return;
    const state = ctx.activeKeys.get(midiNote);
    const { element, pointerId: heldPointerId } = state;

    // Multi-touch: only the pointer that started the note can stop it
    if (pid != null && heldPointerId != null && pid !== heldPointerId) return;

    state.physicallyHeld = false;
    state.pointerId = null;

    // Latch / Hold mode: keep note active until toggled off or Hold is disabled
    if (st.holdOn || state.latched || ctx.latchedNotes.has(midiNote)) {
      state.latched = true;
      ctx.latchedNotes.add(midiNote);
      if (element) {
        element.classList.add('kbd-latched');
        if (!state.retrigMuted) element.classList.add('active');
      }
      return;
    }

    // Sostenuto: if this note was captured, don't release until sostenuto is off
    if (st.sostenutoOn && ctx.sostenutoCaptured.has(midiNote)) return;

    // Sustain: hold notes in activeKeys until sustain is turned off
    if (st.sustainOn && e && (e.type === 'pointerup' || e.type === 'pointerleave' || e.type === 'pointerout' || e.type === 'pointercancel' || e.type === 'touchend' || e.type === 'touchcancel')) {
      state.sustained = true;
      if (element) {
        element.classList.add('kbd-sustained');
      }
      return;
    }

    fullyReleaseNote(ctx, midiNote, true);
  };
}
