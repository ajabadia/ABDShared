import { announce } from './keyboardAccessibility.js';

export function updateRetrigVisuals(ctx) {
  const { container, state: st } = ctx;
  const led = container.querySelector('.kbd-retrig-led');
  const btn = container.querySelector('.kbd-retrig-btn');
  if (led) st.retrigOn ? led.classList.add('on') : led.classList.remove('on');
  if (btn) {
    st.retrigOn ? btn.classList.add('active') : btn.classList.remove('active');
    btn.setAttribute('aria-pressed', String(st.retrigOn));
  }
}

function scheduleRetrigGateOff(ctx) {
  const { state: st } = ctx;
  if (st.retrigGateOffTimeoutId) {
    clearTimeout(st.retrigGateOffTimeoutId);
    st.retrigGateOffTimeoutId = null;
  }
  const gateOnMs = Math.max(20, Math.round(st.retrigIntervalMs * st.retrigGateRatio));
  st.retrigGateOffTimeoutId = setTimeout(() => {
    st.retrigGateOffTimeoutId = null;
    if (st.destroyed || !st.retrigOn || ctx.activeKeys.size === 0) return;
    st.retrigGateOffState = true;
    for (const [, entry] of ctx.activeKeys) {
      entry.retrigMuted = true;
      if (entry.element) entry.element.classList.add('kbd-retrig-gate-off');
      ctx.onNoteOff(entry.actualNote);
    }
  }, gateOnMs);
}

export function stopRetrigLoop(ctx) {
  const { state: st } = ctx;
  if (st.retrigTimerId) {
    clearInterval(st.retrigTimerId);
    st.retrigTimerId = null;
  }
  if (st.retrigGateOffTimeoutId) {
    clearTimeout(st.retrigGateOffTimeoutId);
    st.retrigGateOffTimeoutId = null;
  }
  if (st.retrigGateOffState) {
    st.retrigGateOffState = false;
    for (const [, entry] of ctx.activeKeys) {
      entry.retrigMuted = false;
      if (entry.element) {
        entry.element.classList.remove('kbd-retrig-gate-off');
        entry.element.classList.add('active');
      }
      ctx.onNoteOn(entry.actualNote, entry.velocity);
    }
  } else {
    for (const [, entry] of ctx.activeKeys) {
      entry.retrigMuted = false;
      if (entry.element) entry.element.classList.remove('kbd-retrig-gate-off');
    }
  }
}

function startRetrigLoop(ctx) {
  const { state: st } = ctx;
  stopRetrigLoop(ctx);
  if (!st.retrigOn || st.destroyed) return;
  scheduleRetrigGateOff(ctx);
  st.retrigTimerId = setInterval(() => {
    if (st.destroyed || !st.retrigOn) {
      stopRetrigLoop(ctx);
      return;
    }
    if (ctx.activeKeys.size === 0) {
      st.retrigGateOffState = false;
      scheduleRetrigGateOff(ctx);
      return;
    }
    for (const [, entry] of ctx.activeKeys) {
      if (!st.retrigGateOffState && !entry.retrigMuted) {
        ctx.onNoteOff(entry.actualNote);
      }
      entry.retrigMuted = false;
      if (entry.element) {
        entry.element.classList.remove('kbd-retrig-gate-off');
        entry.element.classList.add('active');
      }
      ctx.onNoteOn(entry.actualNote, entry.velocity);
      if (ctx.onVelocityChange) ctx.onVelocityChange(entry.actualNote, entry.velocity);
    }
    st.retrigGateOffState = false;
    scheduleRetrigGateOff(ctx);
  }, st.retrigIntervalMs);
}

export function setRetrig(ctx, on) {
  const { cfg, state: st } = ctx;
  const val = !!on;
  if (val === st.retrigOn) return;
  st.retrigOn = val;
  if (st.retrigOn) {
    startRetrigLoop(ctx);
  } else {
    stopRetrigLoop(ctx);
  }
  updateRetrigVisuals(ctx);
  if (cfg.enableAccessibility) announce(ctx, `Retrigger ${st.retrigOn ? 'on' : 'off'}`);
  if (ctx.onRetrigChange) ctx.onRetrigChange(st.retrigOn);
}

export function toggleRetrig(ctx) { setRetrig(ctx, !ctx.state.retrigOn); }

export function setRetrigInterval(ctx, ms) {
  const { cfg, state: st } = ctx;
  const clamped = Math.max(100, Math.min(5000, Number(ms) || 800));
  st.retrigIntervalMs = clamped;
  cfg.retrigIntervalMs = clamped;
  if (st.retrigOn) startRetrigLoop(ctx);
}

export function setQwertyLabels(ctx, show) {
  const { cfg, container, state: st } = ctx;
  st.showQwertyLabels = !!show;
  cfg.showQwertyLabels = st.showQwertyLabels;
  const hide = !st.showQwertyLabels || !cfg.enableQwerty;
  container.classList.toggle('kbd-hide-qwerty-labels', hide);
  if (st.keysWrapper) st.keysWrapper.classList.toggle('kbd-hide-qwerty-labels', hide);
}

export function toggleQwertyLabels(ctx) { setQwertyLabels(ctx, !ctx.state.showQwertyLabels); }
