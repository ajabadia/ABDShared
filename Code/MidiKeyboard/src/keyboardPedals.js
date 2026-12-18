import { announce } from './keyboardAccessibility.js';
import { fullyReleaseNote } from './keyboardCore.js';

export function updateSustainVisuals(ctx) {
  const { container, state: st } = ctx;
  const led = container.querySelector('.kbd-sustain-led');
  const btn = container.querySelector('.kbd-sustain-btn');
  if (led) st.sustainOn ? led.classList.add('on') : led.classList.remove('on');
  if (btn) st.sustainOn ? btn.classList.add('active') : btn.classList.remove('active');
}

export function setSustain(ctx, on) {
  const { cfg, state: st } = ctx;
  const val = !!on;
  if (val === st.sustainOn) return;
  st.sustainOn = val;

  if (!st.sustainOn) {
    // Release all sustained notes that are no longer physically held, latched, or sostenuto-captured
    for (const [baseNote, entry] of Array.from(ctx.activeKeys.entries())) {
      if (!entry.physicallyHeld && !entry.latched && !ctx.latchedNotes.has(baseNote) && !(st.sostenutoOn && ctx.sostenutoCaptured.has(baseNote))) {
        fullyReleaseNote(ctx, baseNote, true);
      } else {
        entry.sustained = false;
        if (entry.element) entry.element.classList.remove('kbd-sustained');
      }
    }
  }

  updateSustainVisuals(ctx);
  if (cfg.enableAccessibility) announce(ctx, `Sustain ${st.sustainOn ? 'on' : 'off'}`);
  if (ctx.onSustainChange) ctx.onSustainChange(st.sustainOn);
}

export function toggleSustain(ctx) { setSustain(ctx, !ctx.state.sustainOn); }

export function updateSostenutoVisuals(ctx) {
  const { container, state: st } = ctx;
  const led = container.querySelector('.kbd-sostenuto-led');
  const btn = container.querySelector('.kbd-sostenuto-btn');
  if (led) st.sostenutoOn ? led.classList.add('on') : led.classList.remove('on');
  if (btn) st.sostenutoOn ? btn.classList.add('active') : btn.classList.remove('active');
}

export function setSostenuto(ctx, on) {
  const { cfg, state: st } = ctx;
  const val = !!on;
  if (val === st.sostenutoOn) return;
  st.sostenutoOn = val;
  if (st.sostenutoOn) {
    ctx.sostenutoCaptured.clear();
    for (const [baseNote] of ctx.activeKeys) ctx.sostenutoCaptured.add(baseNote);
  } else {
    const captured = Array.from(ctx.sostenutoCaptured);
    ctx.sostenutoCaptured.clear();
    for (const baseNote of captured) {
      const entry = ctx.activeKeys.get(baseNote);
      if (entry && !entry.physicallyHeld && !entry.latched && !ctx.latchedNotes.has(baseNote) && !st.sustainOn) {
        fullyReleaseNote(ctx, baseNote, true);
      }
    }
  }
  updateSostenutoVisuals(ctx);
  if (cfg.enableAccessibility) announce(ctx, `Sostenuto ${st.sostenutoOn ? 'on' : 'off'}`);
  if (ctx.onSostenutoChange) ctx.onSostenutoChange(st.sostenutoOn);
}

export function toggleSostenuto(ctx) { setSostenuto(ctx, !ctx.state.sostenutoOn); }

export function updateSoftPedalVisuals(ctx) {
  const { container, state: st } = ctx;
  const led = container.querySelector('.kbd-soft-led');
  const btn = container.querySelector('.kbd-soft-btn');
  if (led) st.softPedalOn ? led.classList.add('on') : led.classList.remove('on');
  if (btn) st.softPedalOn ? btn.classList.add('active') : btn.classList.remove('active');
}

export function setSoftPedal(ctx, on) {
  const { cfg, state: st } = ctx;
  const val = !!on;
  if (val === st.softPedalOn) return;
  st.softPedalOn = val;
  updateSoftPedalVisuals(ctx);
  if (cfg.enableAccessibility) announce(ctx, `Soft pedal ${st.softPedalOn ? 'on' : 'off'}`);
  if (ctx.onSoftPedalChange) ctx.onSoftPedalChange(st.softPedalOn);
}

export function toggleSoftPedal(ctx) { setSoftPedal(ctx, !ctx.state.softPedalOn); }
