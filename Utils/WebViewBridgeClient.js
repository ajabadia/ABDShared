/**
 * @file WebViewBridgeClient.js
 * @brief Cliente dual-host unificado (CHOC / WebView2 / WASM) con tracker de gestos.
 */

import { createGestureTracker } from '../Components/paramGesture.js';

export function detectHostKind(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return 'wasm';
  if (win.__ABD_BRIDGE__?.isNative) return 'choc';
  if (typeof win.chrome?.webview?.postMessage === 'function') return 'webview2';
  return 'wasm';
}

export function createWebViewBridgeClient(options = {}) {
  const win = options.win !== undefined ? options.win : (typeof window !== 'undefined' ? window : null);
  const doc = options.doc !== undefined ? options.doc : (typeof document !== 'undefined' ? document : null);
  const wasmBridge = options.wasmBridge ?? null;
  const hostKind = options.hostKind || detectHostKind(win);
  const isNative = hostKind !== 'wasm';
  const listeners = new Set();
  const unsubscribes = [];

  const emitIncoming = (payload) => {
    if (!payload) return;
    for (const cb of listeners) cb(payload);
  };

  if (hostKind === 'choc' && win?.__ABD_BRIDGE__?.on) {
    // The native shim registers one listener per event name: on(name, fn). A
    // single broadcast listener never fired, so host state and parameter changes
    // stopped at the bridge and never reached the controls.
    for (const eventName of ['onParamChanged', 'onParameterChanged', 'onStateRestored', 'onTelemetry']) {
      const unsub = win.__ABD_BRIDGE__.on(eventName, (payload) => emitIncoming({ type: eventName, payload }));
      if (typeof unsub === 'function') unsubscribes.push(unsub);
    }
  } else if (hostKind === 'webview2' && win?.chrome?.webview?.addEventListener) {
    const fn = (ev) => emitIncoming(ev?.data ?? ev);
    win.chrome.webview.addEventListener('message', fn);
    unsubscribes.push(() => win.chrome.webview.removeEventListener?.('message', fn));
  } else if (wasmBridge && typeof wasmBridge.onMessage === 'function') {
    const unsub = wasmBridge.onMessage((msg) => emitIncoming(msg));
    if (typeof unsub === 'function') unsubscribes.push(unsub);
  }

  const send = (msg) => {
    if (!msg) return;
    if (hostKind === 'choc' && win?.__ABD_BRIDGE__) {
      if (typeof win.__ABD_BRIDGE__.post === 'function') {
        win.__ABD_BRIDGE__.post(msg);
      } else if (msg.type === 'PARAM_SET' && typeof win.__ABD_BRIDGE__.setParameter === 'function') {
        win.__ABD_BRIDGE__.setParameter(String(msg.key ?? msg.index), Number(msg.value ?? 0));
      } else if (typeof win.__ABD_BRIDGE__.call === 'function' && msg.type) {
        void win.__ABD_BRIDGE__.call(msg.type, msg);
      }
      return;
    }
    if (hostKind === 'webview2' && typeof win?.chrome?.webview?.postMessage === 'function') {
      win.chrome.webview.postMessage(msg);
      return;
    }
    wasmBridge?.post?.(msg);
  };

  const call = async (method, args = {}) => {
    if (hostKind === 'choc' && typeof win?.__ABD_BRIDGE__?.call === 'function') {
      return win.__ABD_BRIDGE__.call(method, args);
    }
    send({ type: method, ...args });
    return null;
  };

  const gestureTarget = {
    beginGesture: (id) => {
      if (hostKind === 'choc' && typeof win?.__ABD_BRIDGE__?.beginGesture === 'function') {
        win.__ABD_BRIDGE__.beginGesture(String(id));
        return;
      }
      send({ type: 'PARAM_GESTURE_BEGIN', index: id, key: String(id) });
    },
    endGesture: (id) => {
      if (hostKind === 'choc' && typeof win?.__ABD_BRIDGE__?.endGesture === 'function') {
        win.__ABD_BRIDGE__.endGesture(String(id));
        return;
      }
      send({ type: 'PARAM_GESTURE_END', index: id, key: String(id) });
    },
  };

  const gestureTracker = createGestureTracker(gestureTarget, {
    attachSafetyNet: options.guardOrphanGestures !== false,
    doc,
    win,
  });

  const setParameter = (keyOrIndex, value) => {
    if (hostKind === 'choc' && typeof win?.__ABD_BRIDGE__?.setParameter === 'function') {
      win.__ABD_BRIDGE__.setParameter(String(keyOrIndex), Number(value));
      return;
    }
    send({
      type: 'PARAM_SET',
      ...(typeof keyOrIndex === 'number' ? { index: keyOrIndex } : { key: String(keyOrIndex) }),
      value: Number(value),
    });
  };

  const onMessage = (cb) => {
    if (typeof cb !== 'function') return () => {};
    listeners.add(cb);
    return () => listeners.delete(cb);
  };

  const dispose = () => {
    gestureTracker.destroy();
    for (const unsub of unsubscribes) {
      try { unsub(); } catch { /* ignore */ }
    }
    unsubscribes.length = 0;
    listeners.clear();
  };

  return {
    hostKind,
    isNative,
    send,
    call,
    setParameter,
    beginGesture: gestureTracker.beginGesture,
    endGesture: gestureTracker.endGesture,
    endAllGestures: gestureTracker.endAllGestures,
    getOpenGestureCount: gestureTracker.getOpenCount,
    onMessage,
    dispose,
  };
}
