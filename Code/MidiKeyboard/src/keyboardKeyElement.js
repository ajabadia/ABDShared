import { applyIvoryTexture, applyVintageWear, getQwertyLabelForNote } from './utils.js';
import { applyKeyAria } from './keyboardAccessibility.js';
import { makePlayNote } from './keyboardKeyPlay.js';
import { makeStopNote } from './keyboardKeyStop.js';

export function createKeyElement(ctx, midiNote, isBlack) {
  const { cfg, state: st } = ctx;
  const key = document.createElement('div');
  key.className = isBlack ? 'kbd-black-key' : 'kbd-white-key';
  key.dataset.note = midiNote;
  if (cfg.enableIvoryTexture && !isBlack) applyIvoryTexture(key, midiNote);
  if (cfg.enableVintageWear) applyVintageWear(key, midiNote, isBlack);
  if (cfg.enableAccessibility) applyKeyAria(key, midiNote);

  const qwertyLabel = getQwertyLabelForNote(midiNote, cfg.startNote);
  if (qwertyLabel) {
    key.dataset.qwerty = qwertyLabel;
    if (cfg.enableQwerty) {
      const labelSpan = document.createElement('span');
      labelSpan.className = 'kbd-qwerty-label';
      labelSpan.setAttribute('aria-hidden', 'true');
      labelSpan.textContent = qwertyLabel;
      key.appendChild(labelSpan);
    }
  }

  const stopNote = makeStopNote(ctx, midiNote);
  const playNote = makePlayNote(ctx, key, midiNote, stopNote);

  key.addEventListener('pointerdown', playNote);
  key.addEventListener('pointerup', stopNote);
  key.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });

  // Glissando: dragging a depressed pointer across keys releases the previous key and plays the new one
  key.addEventListener('pointerover', (e) => {
    if (e.target !== key) return;
    const pid = e.pointerId ?? 1;
    const isDragging = ((e.buttons ?? 0) & 1) === 1 || ctx.activePointers.has(pid);
    if (!isDragging || st.holdOn || e.shiftKey) return;
    const prevNote = ctx.activePointers.get(pid);
    if (prevNote !== undefined && prevNote !== midiNote && ctx.activeKeys.has(prevNote)) {
      const prevState = ctx.activeKeys.get(prevNote);
      if (prevState && prevState.stopFn && !prevState.latched && !ctx.latchedNotes.has(prevNote)) {
        prevState.stopFn({
          type: 'pointerleave',
          pointerId: pid,
          preventDefault() {},
          stopPropagation() {},
        });
      }
    }
    ctx.activePointers.set(pid, midiNote);
    playNote(e);
  });

  if (cfg.enableAftertouch) {
    key.addEventListener('pointermove', (e) => {
      if (!ctx.activeKeys.has(midiNote)) return;
      const state = ctx.activeKeys.get(midiNote);
      if (state.startPointerY == null) return;
      const deltaY = state.startPointerY - (e.clientY ?? state.startPointerY);
      const maxDelta = key.getBoundingClientRect().height * 0.8;
      const rawPressure = Math.max(0, Math.min(1, (deltaY / maxDelta) * cfg.aftertouchSensitivity * 2));
      const pressure = Math.round(rawPressure * 127) / 127;
      if (cfg.aftertouchMode === 'polyphonic') {
        if (ctx.onAftertouch) ctx.onAftertouch(state.actualNote, pressure);
      } else if (pressure !== st.channelAftertouch) {
        st.channelAftertouch = pressure;
        if (ctx.onAftertouch) ctx.onAftertouch(-1, pressure);
      }
    });
  }

  if (cfg.enableTouch) {
    key.addEventListener('touchstart', playNote, { passive: false });
    key.addEventListener('touchend', stopNote, { passive: false });
    key.addEventListener('touchcancel', stopNote, { passive: false });
  }
  return key;
}
