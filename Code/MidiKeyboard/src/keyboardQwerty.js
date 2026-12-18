import { QWERTY_MAP, SCALE_INTERVALS, isInScale, snapToScale, midiToName } from './utils.js';
import { announce, updateKeyAriaPressed } from './keyboardAccessibility.js';
import { fullyReleaseNote } from './keyboardCore.js';
import { isNotePlayable } from './keyboardScale.js';
import { shiftOctave } from './keyboardOctave.js';
import { toggleSostenuto, toggleSoftPedal, toggleSustain } from './keyboardPedals.js';
import { toggleHold } from './keyboardHold.js';
import { toggleRetrig } from './keyboardRetrig.js';
import { panic } from './keyboardPanic.js';

export function handleKeydown(ctx, e) {
  const { cfg, state: st } = ctx;
  if (st.destroyed) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

  // Ctrl+Q → Panic
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'q') {
    e.preventDefault(); panic(ctx); return;
  }
  // Ctrl+Shift+Space → Toggle Sostenuto
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === ' ') {
    e.preventDefault(); toggleSostenuto(ctx); return;
  }
  // Ctrl+Alt+Space → Toggle Soft Pedal
  if ((e.ctrlKey || e.metaKey) && e.altKey && e.key === ' ') {
    e.preventDefault(); toggleSoftPedal(ctx); return;
  }
  // Ctrl+Space → Toggle Sustain
  if ((e.ctrlKey || e.metaKey) && e.key === ' ') {
    e.preventDefault(); toggleSustain(ctx); return;
  }
  // Ctrl+H → Toggle Hold / Latch
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'h' && cfg.enableHold) {
    e.preventDefault(); toggleHold(ctx); return;
  }
  // Alt+R → Toggle Retrig
  if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'r' && cfg.enableRetrig) {
    e.preventDefault(); toggleRetrig(ctx); return;
  }

  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.key === 'ArrowUp') { e.preventDefault(); shiftOctave(ctx, 1); return; }
  if (e.key === 'ArrowDown') { e.preventDefault(); shiftOctave(ctx, -1); return; }
  if (!cfg.enableQwerty) return;

  const key = e.key.toLowerCase();
  if (QWERTY_MAP[key] !== undefined && !ctx.qwertyActive.has(key)) {
    const midiNote = cfg.startNote + QWERTY_MAP[key];

    // Scale filter & playable notes guard: check if note is enabled/in scale
    let noteToPlay = Math.max(0, Math.min(127, midiNote + st.octaveShift));
    if (ctx.liveTranspose.interceptNoteOn(noteToPlay)) return;
    if (!isNotePlayable(ctx, noteToPlay)) return;
    ctx.qwertyActive.add(key);
    if (st.scaleEnabled) {
      const intervals = SCALE_INTERVALS[st.scaleType] || SCALE_INTERVALS.major;
      if (!isInScale(noteToPlay, st.scaleRoot, intervals)) {
        if (st.scaleSnapMode === 'block') return;
        if (st.scaleSnapMode === 'snap') noteToPlay = snapToScale(noteToPlay, st.scaleRoot, intervals);
      }
    }

    const shouldLatch = st.holdOn || e.shiftKey;

    // Toggle off if already latched and pressed again in Hold/Shift mode
    if (shouldLatch && ctx.latchedNotes.has(midiNote)) {
      ctx.latchedNotes.delete(midiNote);
      fullyReleaseNote(ctx, midiNote, true);
      return;
    }

    // If note was sustained (not physically held), re-strike it cleanly
    if (ctx.activeKeys.has(midiNote)) {
      const existing = ctx.activeKeys.get(midiNote);
      if (!existing.physicallyHeld) {
        fullyReleaseNote(ctx, midiNote, true);
      }
    }

    if (!ctx.activeKeys.has(midiNote)) {
      let velocity = cfg.fixedVelocity;
      if (st.softPedalOn) velocity *= cfg.softPedalFactor;

      const keyEl = (st.keysWrapper || ctx.container).querySelector(`[data-note="${midiNote}"]`);
      if (keyEl) {
        keyEl.classList.add('active');
        keyEl.classList.remove('kbd-sustained', 'kbd-retrig-gate-off');
        if (shouldLatch) keyEl.classList.add('kbd-latched');
        keyEl.style.setProperty('--kbd-velocity', velocity.toFixed(3));
        const color = (cfg.getLedColor) ? cfg.getLedColor() : (cfg.ledColor || 'var(--color-accent)');
        keyEl.style.setProperty('--kbd-led-color', color);
      }
      if (shouldLatch) ctx.latchedNotes.add(midiNote);
      ctx.activeKeys.set(midiNote, {
        actualNote: noteToPlay,
        element: keyEl || null,
        velocity,
        physicallyHeld: true,
        sustained: false,
        source: 'qwerty',
      });
      ctx.onNoteOn(noteToPlay, velocity);
      if (ctx.onVelocityChange) ctx.onVelocityChange(noteToPlay, velocity);
      if (cfg.enableAccessibility) {
        updateKeyAriaPressed(ctx, midiNote, true);
        announce(ctx, `${midiToName(noteToPlay)} on, velocity ${Math.round(velocity * 100)}%`);
      }
    }
  }
}

export function handleKeyup(ctx, e) {
  const { cfg, state: st } = ctx;
  if (st.destroyed) return;
  if (!cfg.enableQwerty) return;
  const key = e.key.toLowerCase();
  if (QWERTY_MAP[key] !== undefined && ctx.qwertyActive.has(key)) {
    ctx.qwertyActive.delete(key);
    const midiNote = cfg.startNote + QWERTY_MAP[key];
    if (ctx.activeKeys.has(midiNote)) {
      const entry = ctx.activeKeys.get(midiNote);
      entry.physicallyHeld = false;
      if (st.holdOn || ctx.latchedNotes.has(midiNote)) {
        ctx.latchedNotes.add(midiNote);
        if (entry.element) entry.element.classList.add('kbd-latched');
        return;
      }
      if (st.sostenutoOn && ctx.sostenutoCaptured.has(midiNote)) return;
      if (st.sustainOn) {
        entry.sustained = true;
        if (entry.element) entry.element.classList.add('kbd-sustained');
        return;
      }
      fullyReleaseNote(ctx, midiNote, true);
    }
  }
}
