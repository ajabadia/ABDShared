import { createWheel } from '@abdsynths/shared/components/wheel.js';
import { releaseKey } from './keyboardHighlights.js';

export function setupWheel(ctx, elementId, isPitch) {
  const { state: st } = ctx;
  const wheel = createWheel(elementId, {
    type: isPitch ? 'pitch' : 'mod',
    onChange: (val) => {
      if (st.suppressWheelCallbacks) return; // host-driven move, not user input
      if (isPitch) ctx.onPitchBend(val / 8192.0);
      else ctx.onModWheel(val / 127.0);
    },
  });
  if (wheel) st.wheels.push(wheel);
  return wheel;
}

/** Reflect an external pitch bend (-1..+1) on the pitch wheel without
 *  echoing the move back through onPitchBend. Wheel slider range is
 *  signed (-8192..+8191) with 0 = center. */
export function setPitchBend(ctx, normalized) {
  const st = ctx.state;
  if (!st.pitchWheel) return;
  const v = Math.max(-1, Math.min(1, Number(normalized) || 0));
  st.suppressWheelCallbacks = true;
  st.pitchWheel.setValue(Math.round(v > 0 ? v * 8191 : v * 8192), false);
  st.suppressWheelCallbacks = false;
}

/** Reflect an external mod wheel value (0..1) on the mod wheel without
 *  echoing the move back through onModWheel. */
export function setModWheel(ctx, normalized) {
  const st = ctx.state;
  if (!st.modWheel) return;
  const v = Math.max(0, Math.min(1, Number(normalized) || 0));
  st.suppressWheelCallbacks = true;
  st.modWheel.setValue(Math.round(v * 127.0), false);
  st.suppressWheelCallbacks = false;
}

/** Clear key highlights for notes the host says are no longer sounding
 *  (does NOT fire onNoteOff — the sound side already happened). Unknown
 *  notes are ignored, so it is safe to call with any note list. */
export function notesOffVisual(ctx, midiNotes) {
  if (!Array.isArray(midiNotes)) return;
  for (const n of midiNotes) releaseKey(ctx, Number(n));
}

export function updatePressureDisplay(ctx) {
  const { cfg, state: st } = ctx;
  st.pressureRafId = null;
  let at = 0, mw = 0, pb = 0;
  if (cfg.getPressureState) {
    const state = cfg.getPressureState();
    at = Math.max(0, Math.min(1, state.aftertouch || 0));
    mw = Math.max(0, Math.min(1, state.modWheel || 0));
    pb = Math.max(-1, Math.min(1, state.pitchBend || 0));
  } else if (cfg.enableAftertouch) {
    at = st.channelAftertouch;
  }
  if (Math.abs(at - st.prevAT) < 0.01 && Math.abs(mw - st.prevMW) < 0.01 && Math.abs(pb - st.prevPB) < 0.01) {
    st.pressureRafId = requestAnimationFrame(() => updatePressureDisplay(ctx));
    return;
  }
  st.prevAT = at; st.prevMW = mw; st.prevPB = pb;
  const combined = Math.max(at, mw);
  const pbPx = Math.round(pb * 6);
  for (const [, { element }] of ctx.activeKeys) {
    if (!element) continue;
    if (combined > 0.01) {
      element.style.setProperty('--kbd-pressure', combined.toFixed(3));
      element.style.setProperty('--kbd-mw-pressure', mw > 0.01 ? mw.toFixed(3) : '0');
      element.classList.add('kbd-pressured');
    } else {
      element.style.removeProperty('--kbd-pressure');
      element.style.removeProperty('--kbd-mw-pressure');
      element.classList.remove('kbd-pressured');
    }
    if (cfg.enablePitchBendDisplace && Math.abs(pb) > 0.01) {
      element.style.setProperty('--kbd-pb-offset', pbPx + 'px');
      element.classList.add('kbd-pitch-bent');
    } else {
      element.style.removeProperty('--kbd-pb-offset');
      element.classList.remove('kbd-pitch-bent');
    }
  }
  st.pressureRafId = requestAnimationFrame(() => updatePressureDisplay(ctx));
}
