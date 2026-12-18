import { SCALE_INTERVALS, isInScale, snapToScale, applyVelocityCurve, midiToName } from './utils.js';
import { announce, updateKeyAriaPressed } from './keyboardAccessibility.js';
import { fullyReleaseNote } from './keyboardCore.js';
import { isNotePlayable } from './keyboardScale.js';

export function makePlayNote(ctx, key, midiNote, stopNote) {
  const { cfg, state: st } = ctx;
  return (e) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    const newPid = e && e.pointerId != null ? e.pointerId : null;
    const isLatchGesture = st.holdOn || Boolean(e && (e.shiftKey || e.button === 2));
    const actualNote = Math.max(0, Math.min(127, midiNote + st.octaveShift));

    if (ctx.activeKeys.has(midiNote)) {
      const existing = ctx.activeKeys.get(midiNote);
      if ((existing.latched || ctx.latchedNotes.has(midiNote)) && isLatchGesture) {
        // Clicking an already-latched key in Hold/Shift mode unlatches and stops it
        ctx.suppressedPointerUp.add(newPid ?? 1);
        fullyReleaseNote(ctx, midiNote, true);
        return;
      }
      if (!existing.physicallyHeld && existing.sustained) {
        if (isLatchGesture) {
          existing.latched = true;
          ctx.latchedNotes.add(midiNote);
          existing.sustained = false;
          existing.physicallyHeld = true;
          existing.pointerId = newPid;
          key.classList.remove('kbd-sustained');
          key.classList.add('active', 'kbd-latched');
          return;
        }
        // Re-strike a sustained note: release previous voice before re-triggering
        fullyReleaseNote(ctx, midiNote, true);
      } else {
        // Multi-touch: different pointer on same key — transfer ownership
        if (newPid != null && existing.pointerId !== newPid) {
          existing.pointerId = newPid;
        }
        if (isLatchGesture) {
          existing.latched = true;
          ctx.latchedNotes.add(midiNote);
          key.classList.add('kbd-latched');
        }
        return;
      }
    }

    if (ctx.liveTranspose.interceptNoteOn(actualNote)) return;
    if (!isNotePlayable(ctx, actualNote)) return;

    // Scale filter: check if note is in scale
    let noteToPlay = actualNote;
    if (st.scaleEnabled) {
      const intervals = SCALE_INTERVALS[st.scaleType] || SCALE_INTERVALS.major;
      if (!isInScale(actualNote, st.scaleRoot, intervals)) {
        if (st.scaleSnapMode === 'block') return;
        if (st.scaleSnapMode === 'snap') noteToPlay = snapToScale(actualNote, st.scaleRoot, intervals);
      }
    }

    let velocity = cfg.fixedVelocity;
    if (cfg.velocitySource === 'yPosition' && e && e.clientY != null) {
      const rect = key.getBoundingClientRect();
      if (rect.height > 0) {
        const relY = (e.clientY - rect.top) / rect.height;
        const raw = Math.max(0.15, Math.min(1.0, 0.15 + relY * 0.85));
        velocity = Math.max(0.01, Math.min(1.0, applyVelocityCurve(raw, cfg.velocityCurve)));
      }
    }

    // Soft pedal attenuates velocity
    if (st.softPedalOn) velocity *= cfg.softPedalFactor;

    if (e && (e.type === 'pointerdown' || e.type === 'pointerover') && !isLatchGesture) {
      ctx.activePointers.set(newPid ?? 1, midiNote);
    }

    if (isLatchGesture) {
      ctx.latchedNotes.add(midiNote);
    }

    ctx.activeKeys.set(midiNote, {
      actualNote: noteToPlay,
      element: key,
      velocity,
      startPointerY: e ? (e.clientY ?? null) : null,
      pointerId: newPid,
      physicallyHeld: true,
      sustained: false,
      latched: isLatchGesture,
      retrigMuted: false,
      source: 'pointer',
      stopFn: stopNote,
    });
    key.classList.add('active');
    if (isLatchGesture) key.classList.add('kbd-latched');
    key.style.setProperty('--kbd-velocity', velocity.toFixed(3));

    if (cfg.enableAccessibility) {
      updateKeyAriaPressed(ctx, midiNote, true);
      announce(ctx, `${midiToName(noteToPlay)} on, velocity ${Math.round(velocity * 100)}%`);
    }

    const color = (cfg.getLedColor) ? cfg.getLedColor() : (cfg.ledColor || 'var(--color-accent)');
    key.style.setProperty('--kbd-led-color', color);

    ctx.onNoteOn(noteToPlay, velocity);
    if (ctx.onVelocityChange) ctx.onVelocityChange(noteToPlay, velocity);
  };
}
