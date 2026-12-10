/**
 * @file HoldRepeat.js
 * @brief Auto-repetición al mantener pulsado (botones +/-, bancos, octavas) para puntero y teclado.
 */

/**
 * Conecta repetición continua sobre un botón mientras se mantiene pulsado.
 */
export function attachHoldRepeat(el, callback, options = {}) {
  if (!el || typeof callback !== 'function') return () => {};

  const initialDelayMs = Math.max(40, Number(options.initialDelayMs ?? 380));
  const repeatIntervalMs = Math.max(16, Number(options.repeatIntervalMs ?? 65));
  const minIntervalMs = Math.max(12, Math.min(repeatIntervalMs, Number(options.minIntervalMs ?? 24)));
  const accelerate = options.accelerate !== false;
  const onStart = typeof options.onStart === 'function' ? options.onStart : null;
  const onStop = typeof options.onStop === 'function' ? options.onStop : null;

  let delayTimer = null;
  let repeatTimer = null;
  let active = false;
  let currentInterval = repeatIntervalMs;

  const stop = () => {
    if (delayTimer !== null) {
      clearTimeout(delayTimer);
      delayTimer = null;
    }
    if (repeatTimer !== null) {
      clearTimeout(repeatTimer);
      repeatTimer = null;
    }
    if (active) {
      active = false;
      onStop?.();
    }
  };

  const scheduleNextTick = (ev) => {
    repeatTimer = setTimeout(() => {
      if (!active) return;
      callback(ev);
      if (accelerate) {
        currentInterval = Math.max(minIntervalMs, Math.round(currentInterval * 0.88));
      }
      scheduleNextTick(ev);
    }, currentInterval);
  };

  const start = (ev) => {
    if (active || el.disabled) return;
    active = true;
    currentInterval = repeatIntervalMs;
    onStart?.(ev);
    callback(ev);
    delayTimer = setTimeout(() => {
      delayTimer = null;
      if (active) scheduleNextTick(ev);
    }, initialDelayMs);
  };

  const onPointerDown = (ev) => {
    if (ev.button !== undefined && ev.button !== 0) return;
    start(ev);
  };

  const onKeyDown = (ev) => {
    if (ev.repeat) return;
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault?.();
      start(ev);
    }
  };

  const onKeyUp = (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') stop();
  };

  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
  el.addEventListener('pointerleave', stop);
  el.addEventListener('keydown', onKeyDown);
  el.addEventListener('keyup', onKeyUp);
  el.addEventListener('blur', stop);

  return () => {
    stop();
    el.removeEventListener('pointerdown', onPointerDown);
    el.removeEventListener('pointerup', stop);
    el.removeEventListener('pointercancel', stop);
    el.removeEventListener('pointerleave', stop);
    el.removeEventListener('keydown', onKeyDown);
    el.removeEventListener('keyup', onKeyUp);
    el.removeEventListener('blur', stop);
  };
}
