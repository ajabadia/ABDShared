import { fullyReleaseNote } from './keyboardCore.js';

export function handleGlobalPointerUp(ctx, e) {
  const { cfg, state: st } = ctx;
  if (st.destroyed) return;
  const pid = e && e.pointerId != null ? e.pointerId : null;
  if (pid != null) {
    ctx.activePointers.delete(pid);
  } else {
    ctx.activePointers.clear();
  }

  if (cfg.enableAftertouch && st.channelAftertouch > 0) {
    st.channelAftertouch = 0;
    if (ctx.onAftertouch) ctx.onAftertouch(-1, 0);
  }

  for (const [baseNote, entry] of Array.from(ctx.activeKeys.entries())) {
    if (entry.source === 'pointer' && entry.physicallyHeld) {
      if (pid != null && entry.pointerId != null && entry.pointerId !== pid) continue;
      entry.physicallyHeld = false;
      entry.pointerId = null;
      if (st.holdOn || entry.latched || ctx.latchedNotes.has(baseNote)) {
        entry.latched = true;
        ctx.latchedNotes.add(baseNote);
        if (entry.element) entry.element.classList.add('kbd-latched');
        continue;
      }
      if (st.sostenutoOn && ctx.sostenutoCaptured.has(baseNote)) continue;
      if (st.sustainOn) {
        entry.sustained = true;
        if (entry.element) entry.element.classList.add('kbd-sustained');
        continue;
      }
      fullyReleaseNote(ctx, baseNote, true);
    }
  }
}
