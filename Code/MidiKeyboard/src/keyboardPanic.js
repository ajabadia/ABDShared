import { announce } from './keyboardAccessibility.js';
import { cleanupKeyVisuals, panicFlash } from './keyboardCore.js';
import { setHold } from './keyboardHold.js';
import { setSostenuto, setSoftPedal, setSustain } from './keyboardPedals.js';
import { setRetrig, stopRetrigLoop } from './keyboardRetrig.js';

export function panic(ctx) {
  const { cfg, state: st } = ctx;
  ctx.activePointers.clear();
  ctx.suppressedPointerUp.clear();
  if (st.retrigOn) setRetrig(ctx, false);
  else stopRetrigLoop(ctx);
  ctx.latchedNotes.clear();
  if (st.holdOn) setHold(ctx, false);
  if (st.sustainOn) setSustain(ctx, false);
  if (st.sostenutoOn) setSostenuto(ctx, false);
  if (st.softPedalOn) setSoftPedal(ctx, false);
  if (st.channelAftertouch > 0) {
    st.channelAftertouch = 0;
    if (ctx.onAftertouch) ctx.onAftertouch(-1, 0);
  }
  for (const [, { actualNote, element }] of ctx.activeKeys) {
    cleanupKeyVisuals(ctx, element, true);
    ctx.onNoteOff(actualNote);
  }
  ctx.activeKeys.clear();
  ctx.qwertyActive.clear();
  if (cfg.enableAccessibility) announce(ctx, 'Panic: All notes off');
  panicFlash(ctx);
  if (ctx.onPanic) ctx.onPanic();
}
