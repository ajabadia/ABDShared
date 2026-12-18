import { announce } from './keyboardAccessibility.js';
import { applyPlayableNotesVisuals } from './keyboardScale.js';

export function updateOctaveLEDs(ctx) {
  const { state: st } = ctx;
  const ledUp = document.getElementById(ctx.ledUpId);
  const ledDown = document.getElementById(ctx.ledDownId);
  if (!ledUp || !ledDown) return;
  const octVal = st.octaveShift / 12;
  ledUp.className = 'kbd-octave-led';
  ledDown.className = 'kbd-octave-led';
  if (octVal === 1) ledUp.classList.add('blink');
  else if (octVal >= 2) ledUp.classList.add('on');
  else if (octVal === -1) ledDown.classList.add('blink');
  else if (octVal <= -2) ledDown.classList.add('on');
}

export function shiftOctave(ctx, delta) {
  const { cfg, state: st } = ctx;
  const maxSemitones = cfg.maxOctaveShift * 12;
  st.octaveShift = Math.max(-maxSemitones, Math.min(maxSemitones, st.octaveShift + delta * 12));
  updateOctaveLEDs(ctx);
  applyPlayableNotesVisuals(ctx);
  const oct = st.octaveShift / 12;
  if (cfg.enableAccessibility) announce(ctx, `Octave shift ${oct > 0 ? '+' : ''}${oct}`);
  if (ctx.onOctaveChange) ctx.onOctaveChange(oct);
}
