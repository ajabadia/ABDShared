import { SCALE_INTERVALS, isInScale, snapToScale } from './utils.js';
import { announce, updateKeyAriaPressed } from './keyboardAccessibility.js';
import { fullyReleaseNote } from './keyboardCore.js';
import { isNotePlayable } from './keyboardScale.js';

export function updateHoldVisuals(ctx) {
  const { container, state: st } = ctx;
  const led = container.querySelector('.kbd-hold-led');
  const btn = container.querySelector('.kbd-hold-btn');
  if (led) st.holdOn ? led.classList.add('on') : led.classList.remove('on');
  if (btn) {
    st.holdOn ? btn.classList.add('active') : btn.classList.remove('active');
    btn.setAttribute('aria-pressed', String(st.holdOn));
  }
}

export function setHold(ctx, on) {
  const { cfg, state: st } = ctx;
  const val = !!on;
  if (val === st.holdOn) return;
  st.holdOn = val;

  if (st.holdOn) {
    // Latch any currently active notes
    for (const [baseNote, entry] of ctx.activeKeys) {
      entry.latched = true;
      ctx.latchedNotes.add(baseNote);
      if (entry.element) entry.element.classList.add('kbd-latched');
    }
  } else {
    // Unlatch all notes and release those not physically held or sustained
    ctx.latchedNotes.clear();
    for (const [baseNote, entry] of Array.from(ctx.activeKeys.entries())) {
      entry.latched = false;
      if (entry.element) entry.element.classList.remove('kbd-latched');
      if (!entry.physicallyHeld) {
        if (st.sustainOn) {
          entry.sustained = true;
          if (entry.element) entry.element.classList.add('kbd-sustained');
        } else if (!(st.sostenutoOn && ctx.sostenutoCaptured.has(baseNote))) {
          fullyReleaseNote(ctx, baseNote, true);
        }
      }
    }
  }

  updateHoldVisuals(ctx);
  if (cfg.enableAccessibility) announce(ctx, `Hold ${st.holdOn ? 'on' : 'off'}`);
  if (ctx.onHoldChange) ctx.onHoldChange(st.holdOn);
}

export function toggleHold(ctx) { setHold(ctx, !ctx.state.holdOn); }

export function latchNote(ctx, midiNote, velocity = ctx.cfg.fixedVelocity) {
  const { cfg, state: st } = ctx;
  const baseNote = Number(midiNote);
  if (Number.isNaN(baseNote)) return;
  let noteToPlay = Math.max(0, Math.min(127, baseNote + st.octaveShift));
  if (ctx.liveTranspose.interceptNoteOn(noteToPlay)) return;
  if (!isNotePlayable(ctx, noteToPlay)) return;
  if (st.scaleEnabled) {
    const intervals = SCALE_INTERVALS[st.scaleType] || SCALE_INTERVALS.major;
    if (!isInScale(noteToPlay, st.scaleRoot, intervals)) {
      if (st.scaleSnapMode === 'block') return;
      if (st.scaleSnapMode === 'snap') noteToPlay = snapToScale(noteToPlay, st.scaleRoot, intervals);
    }
  }
  const vel = Math.max(0.05, Math.min(1.0, Number(velocity) || cfg.fixedVelocity));
  const keyEl = (st.keysWrapper || ctx.container).querySelector(`[data-note="${baseNote}"]`);
  ctx.latchedNotes.add(baseNote);

  if (ctx.activeKeys.has(baseNote)) {
    const entry = ctx.activeKeys.get(baseNote);
    entry.latched = true;
    entry.sustained = false;
    if (entry.element) {
      entry.element.classList.add('active', 'kbd-latched');
      entry.element.classList.remove('kbd-sustained');
    }
    return;
  }

  if (keyEl) {
    keyEl.classList.add('active', 'kbd-latched');
    keyEl.style.setProperty('--kbd-velocity', vel.toFixed(3));
    const color = (cfg.getLedColor) ? cfg.getLedColor() : (cfg.ledColor || 'var(--color-accent)');
    keyEl.style.setProperty('--kbd-led-color', color);
  }
  ctx.activeKeys.set(baseNote, {
    actualNote: noteToPlay,
    element: keyEl || null,
    velocity: vel,
    physicallyHeld: false,
    sustained: false,
    latched: true,
    retrigMuted: false,
    source: 'latch',
  });
  ctx.onNoteOn(noteToPlay, vel);
  if (ctx.onVelocityChange) ctx.onVelocityChange(noteToPlay, vel);
  if (cfg.enableAccessibility) updateKeyAriaPressed(ctx, baseNote, true);
}

export function unlatchNote(ctx, midiNote) {
  const { state: st } = ctx;
  const baseNote = Number(midiNote);
  if (!ctx.latchedNotes.has(baseNote) && !(ctx.activeKeys.has(baseNote) && ctx.activeKeys.get(baseNote).latched)) return;
  ctx.latchedNotes.delete(baseNote);
  const entry = ctx.activeKeys.get(baseNote);
  if (!entry) return;
  entry.latched = false;
  if (entry.element) entry.element.classList.remove('kbd-latched');
  if (!entry.physicallyHeld) {
    if (st.sustainOn) {
      entry.sustained = true;
      if (entry.element) entry.element.classList.add('kbd-sustained');
    } else if (!(st.sostenutoOn && ctx.sostenutoCaptured.has(baseNote))) {
      fullyReleaseNote(ctx, baseNote, true);
    }
  }
}

export function getLatchedNotes(ctx) {
  const { state: st } = ctx;
  const notes = [];
  for (const baseNote of ctx.latchedNotes) {
    const entry = ctx.activeKeys.get(baseNote);
    notes.push(entry ? entry.actualNote : Math.max(0, Math.min(127, baseNote + st.octaveShift)));
  }
  return notes.sort((a, b) => a - b);
}
