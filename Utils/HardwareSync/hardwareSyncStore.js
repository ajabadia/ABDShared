/**
 * @file hardwareSyncStore.js
 * @brief FSM de 6 estados de enlace hardware y supresión de eco RX con TTL de 300 ms.
 */

export const SYNC_CONNECTION_STATES = Object.freeze([
  'disconnected',
  'connecting',
  'connected',
  'syncing',
  'degraded',
  'error',
]);

export function createHardwareSyncStore(options = {}) {
  const echoTtlMs = Math.max(0, Number(options.echoTtlMs ?? 300));
  const now = typeof options.now === 'function' ? options.now : () => Date.now();
  const valueEpsilon = Math.max(0, Number(options.valueEpsilon ?? 1e-4));

  let state = 'disconnected';
  let lastDetail = '';
  const pendingTx = new Map();
  const listeners = new Set();

  const setConnectionState = (next, detail = '') => {
    if (!SYNC_CONNECTION_STATES.includes(next)) {
      throw new Error(`Invalid HardwareSync connection state: ${next}`);
    }
    const prev = state;
    state = next;
    lastDetail = String(detail ?? '');
    if (prev !== next || lastDetail) {
      for (const cb of listeners) cb({ state, prev, detail: lastDetail, ts: now() });
    }
    return state;
  };

  const markLocalWrite = (paramId, value) => {
    if (!paramId) return;
    pendingTx.set(String(paramId), { value: Number(value), at: now() });
  };

  const shouldSuppressEcho = (paramId, incomingValue) => {
    if (!paramId) return false;
    const key = String(paramId);
    const entry = pendingTx.get(key);
    if (!entry) return false;
    const elapsed = now() - entry.at;
    if (elapsed > echoTtlMs) {
      pendingTx.delete(key);
      return false;
    }
    return Math.abs(entry.value - Number(incomingValue)) <= valueEpsilon;
  };

  const clearEchoCache = () => {
    pendingTx.clear();
  };

  const onStateChange = (cb) => {
    if (typeof cb !== 'function') return () => {};
    listeners.add(cb);
    return () => listeners.delete(cb);
  };

  return {
    getConnectionState: () => state,
    getLastDetail: () => lastDetail,
    setConnectionState,
    markLocalWrite,
    shouldSuppressEcho,
    clearEchoCache,
    onStateChange,
  };
}
