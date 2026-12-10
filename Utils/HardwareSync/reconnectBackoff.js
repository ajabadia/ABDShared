/**
 * @file reconnectBackoff.js
 * @brief Mecanismo de reconexión MIDI con backoff exponencial (5 s .. 120 s).
 */

export function createReconnectBackoff(options = {}) {
  const baseDelayMs = Math.max(100, Number(options.baseDelayMs ?? 5000));
  const maxDelayMs = Math.max(baseDelayMs, Number(options.maxDelayMs ?? 120000));
  const pollIntervalMs = Math.max(50, Number(options.pollIntervalMs ?? 5000));
  const isConnected = typeof options.isConnected === 'function' ? options.isConnected : () => false;
  const attemptReconnect = typeof options.attemptReconnect === 'function' ? options.attemptReconnect : async () => false;
  const now = typeof options.now === 'function' ? options.now : () => Date.now();
  const setIntervalFn = typeof options.setIntervalFn === 'function' ? options.setIntervalFn : (fn, ms) => setInterval(fn, ms);
  const clearIntervalFn = typeof options.clearIntervalFn === 'function' ? options.clearIntervalFn : (t) => clearInterval(t);

  let timer = null;
  let attempts = 0;
  let lastAttemptAt = Number.NEGATIVE_INFINITY;

  const getNextDelayMs = () => Math.min(baseDelayMs * Math.pow(2, attempts), maxDelayMs);

  const reset = () => {
    attempts = 0;
    lastAttemptAt = Number.NEGATIVE_INFINITY;
  };

  const tick = async () => {
    if (isConnected()) {
      reset();
      return false;
    }
    const ts = now();
    const delay = getNextDelayMs();
    if (Number.isFinite(lastAttemptAt) && (ts - lastAttemptAt) < delay) {
      return false;
    }
    attempts += 1;
    lastAttemptAt = ts;
    options.onAttempt?.({ attempt: attempts, nextDelayMs: delay });
    try {
      const ok = await attemptReconnect(attempts);
      if (ok || isConnected()) {
        reset();
        return true;
      }
    } catch (err) {
      options.onError?.(err, attempts);
    }
    return false;
  };

  const start = () => {
    if (timer !== null) return;
    timer = setIntervalFn(() => { void tick(); }, pollIntervalMs);
  };

  const stop = () => {
    if (timer === null) return;
    clearIntervalFn(timer);
    timer = null;
  };

  return {
    start,
    stop,
    reset,
    tick,
    getAttempts: () => attempts,
    getNextDelayMs,
    isRunning: () => timer !== null,
  };
}
