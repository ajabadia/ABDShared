import { updateKeyAriaPressed } from './keyboardAccessibility.js';

export function later(ctx, fn, ms) {
  const id = setTimeout(() => {
    ctx.timeoutIds.delete(id);
    if (!ctx.state.destroyed) fn();
  }, ms);
  ctx.timeoutIds.add(id);
  return id;
}

export function clearTimers(ctx) {
  for (const id of ctx.timeoutIds) clearTimeout(id);
  ctx.timeoutIds.clear();
  if (ctx.state.panicFlashIntervalId) {
    clearInterval(ctx.state.panicFlashIntervalId);
    ctx.state.panicFlashIntervalId = null;
  }
}

export function cleanupKeyVisuals(ctx, element, immediate = false) {
  if (!element) return;
  const { cfg } = ctx;
  element.classList.remove('active', 'kbd-sustained', 'kbd-latched', 'kbd-retrig-gate-off');
  element.style.removeProperty('--kbd-velocity');
  if (immediate) {
    element.classList.remove('kbd-pressure-release', 'kbd-pressured', 'kbd-pitch-bent');
    element.style.removeProperty('--kbd-pressure');
    element.style.removeProperty('--kbd-mw-pressure');
    element.style.removeProperty('--kbd-pb-offset');
    return;
  }
  if (cfg.enablePressureDisplay &&
      (element.classList.contains('kbd-pressured') || element.classList.contains('kbd-pitch-bent'))) {
    element.style.setProperty('--kbd-pressure', '0');
    element.style.setProperty('--kbd-mw-pressure', '0');
    element.classList.add('kbd-pressure-release');
    const onEnd = () => {
      element.classList.remove('kbd-pressure-release', 'kbd-pressured', 'kbd-pitch-bent');
      element.style.removeProperty('--kbd-pressure');
      element.style.removeProperty('--kbd-mw-pressure');
      element.style.removeProperty('--kbd-pb-offset');
    };
    element.addEventListener('transitionend', onEnd, { once: true });
    later(ctx, () => { if (element.classList.contains('kbd-pressure-release')) onEnd(); }, 500);
  }
}

export function fullyReleaseNote(ctx, midiNote, fireNoteOff = true) {
  const { cfg, state: st } = ctx;
  ctx.latchedNotes.delete(midiNote);
  for (const [pid, note] of ctx.activePointers) {
    if (note === midiNote) ctx.activePointers.delete(pid);
  }
  if (!ctx.activeKeys.has(midiNote)) return;
  const state = ctx.activeKeys.get(midiNote);
  const { actualNote, element, retrigMuted } = state;

  if (cfg.enableAftertouch && ctx.onAftertouch) {
    if (cfg.aftertouchMode === 'polyphonic') {
      ctx.onAftertouch(actualNote, 0);
    } else if (st.channelAftertouch > 0) {
      st.channelAftertouch = 0;
      ctx.onAftertouch(-1, 0);
    }
  }

  ctx.activeKeys.delete(midiNote);
  cleanupKeyVisuals(ctx, element);
  if (cfg.enableAccessibility) updateKeyAriaPressed(ctx, midiNote, false);
  if (fireNoteOff && !retrigMuted) {
    ctx.onNoteOff(actualNote);
  }
}

export function sweep(ctx, direction = 'right', speedMs = 12) {
  const { container, state: st } = ctx;
  if (st.destroyed) return;
  const keys = Array.from((st.keysWrapper || container).querySelectorAll('.kbd-white-key, .kbd-black-key'));
  if (!keys.length) return;
  const ordered = direction === 'left' ? [...keys].reverse() : keys;
  ordered.forEach((key, i) => {
    later(ctx, () => {
      key.classList.add('kbd-led-sweep');
      later(ctx, () => key.classList.remove('kbd-led-sweep'), 180);
    }, i * speedMs);
  });
}

export function stopPanicFlash(ctx) {
  const { container, state: st } = ctx;
  if (st.panicFlashIntervalId) {
    clearInterval(st.panicFlashIntervalId);
    st.panicFlashIntervalId = null;
  }
  Array.from((st.keysWrapper || container).querySelectorAll('.kbd-led-panic')).forEach((k) => k.classList.remove('kbd-led-panic'));
  const led = container.querySelector('.kbd-panic-led');
  if (led) led.classList.remove('kbd-panic-flash-on', 'kbd-panic-flash-off');
}

export function panicFlash(ctx) {
  const { container, state: st } = ctx;
  if (st.destroyed) return;
  stopPanicFlash(ctx);
  const keys = Array.from((st.keysWrapper || container).querySelectorAll('.kbd-white-key, .kbd-black-key'));
  const panicLed = container.querySelector('.kbd-panic-led');
  if (!keys.length && !panicLed) return;

  let flashes = 0;
  st.panicFlashIntervalId = setInterval(() => {
    if (st.destroyed) { stopPanicFlash(ctx); return; }
    keys.forEach((k) => k.classList.toggle('kbd-led-panic'));
    if (panicLed) {
      const on = flashes % 2 === 0;
      panicLed.classList.toggle('kbd-panic-flash-on', on);
      panicLed.classList.toggle('kbd-panic-flash-off', !on);
    }
    flashes++;
    if (flashes >= 6) stopPanicFlash(ctx);
  }, 90);
}
