import { cleanupKeyVisuals } from './keyboardCore.js';

export function highlightKey(ctx, midiNote, velocity) {
  const { cfg, container, state: st } = ctx;
  const keyEl = (st.keysWrapper || container).querySelector(`[data-note="${midiNote}"]`);
  if (keyEl) {
    keyEl.classList.add('active');
    keyEl.style.setProperty('--kbd-led-color', cfg.ledColor || 'var(--color-accent)');
    if (velocity != null) keyEl.style.setProperty('--kbd-velocity', velocity.toFixed(3));
  }
}

export function releaseKey(ctx, midiNote) {
  const { container, state: st } = ctx;
  for (const [baseNote, { actualNote, element }] of ctx.activeKeys) {
    if (actualNote === midiNote) {
      ctx.latchedNotes.delete(baseNote);
      cleanupKeyVisuals(ctx, element, true);
      ctx.activeKeys.delete(baseNote);
      return;
    }
  }
  ctx.latchedNotes.delete(midiNote);
  const keyEl = (st.keysWrapper || container).querySelector(`[data-note="${midiNote}"]`);
  if (keyEl) cleanupKeyVisuals(ctx, keyEl, true);
}
