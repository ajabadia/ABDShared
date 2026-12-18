import { midiToName } from './utils.js';

export function announce(ctx, message) {
  const { cfg, state: st } = ctx;
  if (!cfg.enableAccessibility || !st.liveRegion) return;
  st.liveRegion.textContent = message;
}

export function getAllKeyElements(ctx) {
  const { state: st, container } = ctx;
  return Array.from((st.keysWrapper || container).querySelectorAll('.kbd-white-key, .kbd-black-key'));
}

export function applyKeyAria(keyEl, midiNote) {
  keyEl.setAttribute('role', 'button');
  keyEl.setAttribute('tabindex', '-1');
  keyEl.setAttribute('aria-label', `Note ${midiToName(midiNote)} (MIDI ${midiNote})`);
  keyEl.setAttribute('aria-pressed', 'false');
}

export function updateKeyAriaPressed(ctx, midiNote, pressed) {
  const { state: st, container } = ctx;
  const keyEl = (st.keysWrapper || container).querySelector(`[data-note="${midiNote}"]`);
  if (keyEl) keyEl.setAttribute('aria-pressed', pressed ? 'true' : 'false');
}

export function focusKey(ctx, index) {
  const st = ctx.state;
  const keys = getAllKeyElements(ctx);
  if (keys.length === 0) return;
  if (st.focusedKeyIndex >= 0 && st.focusedKeyIndex < keys.length) {
    keys[st.focusedKeyIndex].setAttribute('tabindex', '-1');
  }
  st.focusedKeyIndex = Math.max(0, Math.min(keys.length - 1, index));
  keys[st.focusedKeyIndex].setAttribute('tabindex', '0');
  keys[st.focusedKeyIndex].focus();
}

export function announceNote(ctx, keyEl) {
  if (!keyEl) return;
  const midiNote = parseInt(keyEl.dataset.note, 10);
  announce(ctx, `${midiToName(midiNote)}, MIDI ${midiNote}${ctx.activeKeys.has(midiNote) ? ', playing' : ''}`);
}

export function handleA11yKeyNav(ctx, e) {
  const { cfg, state: st } = ctx;
  if (!cfg.enableAccessibility) return;
  const keys = getAllKeyElements(ctx);
  if (keys.length === 0) return;
  switch (e.key) {
    case 'ArrowRight': e.preventDefault(); focusKey(ctx, st.focusedKeyIndex + 1); announceNote(ctx, keys[st.focusedKeyIndex]); break;
    case 'ArrowLeft': e.preventDefault(); focusKey(ctx, st.focusedKeyIndex - 1); announceNote(ctx, keys[st.focusedKeyIndex]); break;
    case 'ArrowUp': e.preventDefault(); focusKey(ctx, Math.max(0, st.focusedKeyIndex - 7)); announceNote(ctx, keys[st.focusedKeyIndex]); break;
    case 'ArrowDown': e.preventDefault(); focusKey(ctx, Math.min(keys.length - 1, st.focusedKeyIndex + 7)); announceNote(ctx, keys[st.focusedKeyIndex]); break;
    case 'Home': e.preventDefault(); focusKey(ctx, 0); announceNote(ctx, keys[0]); break;
    case 'End': e.preventDefault(); focusKey(ctx, keys.length - 1); announceNote(ctx, keys[keys.length - 1]); break;
  }
}

export function setupAccessibility(ctx) {
  const { cfg, container, state: st } = ctx;
  if (!cfg.enableAccessibility) return;
  st.liveRegion = document.createElement('div');
  st.liveRegion.setAttribute('role', 'status');
  st.liveRegion.setAttribute('aria-live', 'polite');
  st.liveRegion.setAttribute('aria-atomic', 'true');
  st.liveRegion.className = 'kbd-sr-only';
  container.appendChild(st.liveRegion);
  container.setAttribute('role', 'group');
  container.setAttribute('aria-label', 'Virtual piano keyboard');
  getAllKeyElements(ctx).forEach((keyEl) => {
    applyKeyAria(keyEl, parseInt(keyEl.dataset.note, 10));
  });
  const keys = getAllKeyElements(ctx);
  if (keys.length > 0) { keys[0].setAttribute('tabindex', '0'); st.focusedKeyIndex = 0; }
  ctx.handlers.a11yKeyNav = (e) => handleA11yKeyNav(ctx, e);
  container.addEventListener('keydown', ctx.handlers.a11yKeyNav);
}
